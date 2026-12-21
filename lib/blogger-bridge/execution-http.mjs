import {timingSafeEqual} from 'node:crypto';
import {verifyDotStatus,verifyDotOperations} from './dot-oidc.mjs';
import {validId,validAsset,allowedImageMime} from './queue-auth.mjs';
const ORIGIN='https://blog-factory-omega.vercel.app';
function exact(a,b){if(typeof a!=='string'||typeof b!=='string'||b.length<32)return false;const x=Buffer.from(a),y=Buffer.from(b);return x.length===y.length&&timingSafeEqual(x,y)}
const allowed=new Set(['status','draft','reserve','verify']);
const outputEntry=({queueId,postId,state,scheduledUtc})=>({queueId,postId:postId||null,state,scheduledUtc:scheduledUtc||null});
export function dispatchApproved({operations,env=process.env},action,b){
 if(action==='status')return operations.status();
 if(!validId(b.queueId))throw Error('invalid queue id');
 if(action==='verify')return operations.verify({queueId:b.queueId});
 if(!/^[0-9a-f]{64}$/.test(b.approvalDigest||'')||b.confirmed!==true)throw Error('exact approval confirmation required');
 if(action==='draft')return operations.createApprovedDraft({queueId:b.queueId,approvalDigest:b.approvalDigest}).then(outputEntry);
 if(action==='reserve')return operations.reserveApprovedDraft({queueId:b.queueId,approvalDigest:b.approvalDigest}).then(outputEntry);
 throw Error('unsupported');
}
// Later dot/service integration: strictly separate from operator credentials.
export function makeAgentHTTP({env=process.env,operations,oidcVerify=verifyDotStatus,opsVerify=verifyDotOperations}){
 return async(req,res)=>{
  res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('X-Robots-Tag','noindex, nofollow');
  const reply=(c,data)=>res.status(c).json(data);
  if(req.headers.host!==new URL(ORIGIN).host||req.headers.origin||req.method!=='POST'||!String(req.headers['content-type']||'').startsWith('application/json'))return reply(403,{error:'request denied'});
  // Isolated OIDC status probe: no approval details or publication authority.
  let probe;try{probe=typeof req.body==='string'?JSON.parse(req.body):req.body}catch{}
  if(probe?.action==='oidc-status'){
   if(Object.keys(probe).length!==1||!await oidcVerify(req.headers.authorization))return reply(403,{error:'authentication failed'});
   try{await operations.status();return reply(200,{ok:true,scope:'status-only'})}catch{return reply(409,{error:'status unavailable'})}
  }
  // Private operations workflow: no approvals may be created or changed here.
  if(['oidc-ops-status','oidc-ops-verify','oidc-ops-reserve'].includes(probe?.action)){
   if(!await opsVerify(req.headers.authorization))return reply(403,{error:'authentication failed'});
   try{
    if(probe.action==='oidc-ops-status'){
     if(Object.keys(probe).length!==1)return reply(400,{error:'invalid request'});
     const status=await operations.status();
     return reply(200,{ok:true,scope:'private-operations',locked:status.locked===true,live:env.BLOGGER_DOT_LIVE==='YES'&&env.BLOGGER_BRIDGE_LIVE==='YES'&&env.BLOGGER_BRIDGE_CONNECTED==='YES'&&env.BLOG_FACTORY_QUEUE_AUTH==='YES'&&Number.isFinite(Date.parse(env.BLOGGER_DOT_APPROVAL_AFTER||''))&&Date.parse(env.BLOGGER_DOT_APPROVAL_AFTER)<=Date.now(),jobs:(status.approvedJobs||[]).map(({queueId,approvalDigest,scheduledKst,state})=>({queueId,approvalDigest,scheduledKst,state}))});
    }
    if(!validId(probe.queueId))return reply(400,{error:'invalid queue id'});
    if(probe.action==='oidc-ops-verify'){
     if(Object.keys(probe).length!==2)return reply(400,{error:'invalid request'});
     return reply(200,await operations.verify({queueId:probe.queueId}));
    }
    if(Object.keys(probe).length!==3||!/^([0-9a-f]{64})$/.test(probe.approvalDigest||''))return reply(400,{error:'invalid approval digest'});
    if(env.BLOGGER_DOT_LIVE!=='YES'||env.BLOGGER_BRIDGE_LIVE!=='YES')return reply(503,{error:'dot publishing disabled'});
    return reply(200,outputEntry(await operations.executeDotApproved({queueId:probe.queueId,approvalDigest:probe.approvalDigest})));
   }catch{return reply(409,{error:'operation stopped; inspect ledger before any retry'})}
  }
  if(env.BLOGGER_AGENT_ENABLED!=='YES'||!env.BLOGGER_AGENT_KEY||env.BLOGGER_AGENT_KEY===env.BLOGGER_OPERATOR_KEY||env.BLOGGER_AGENT_KEY===env.BLOGGER_APPROVAL_SIGNING_KEY)return reply(503,{error:'agent disabled'});
  if(!exact(req.headers.authorization,'Bearer '+env.BLOGGER_AGENT_KEY)||env.BLOGGER_AGENT_KEY.length<32)return reply(403,{error:'authentication failed'});
  let b;try{b=typeof req.body==='string'?JSON.parse(req.body):req.body;if(!b||Buffer.byteLength(JSON.stringify(b))>4096||!allowed.has(b.action))return reply(400,{error:'unsupported action'})}catch{return reply(400,{error:'invalid request'})}
  try{return reply(200,await dispatchApproved({operations,env},b.action,b))}catch{return reply(409,{error:'execution stopped; check status before any retry'})}
 }
}
export async function probeProtectedQueue(key,fetchImpl=fetch){
 const url=ORIGIN+'/api/queue',opts={redirect:'error',cache:'no-store',signal:AbortSignal.timeout(15000)};
 const noAuth=await fetchImpl(url,opts);
 if(noAuth.status!==401||(await noAuth.json()).code!=='QUEUE_AUTH_REQUIRED')throw Error('anonymous challenge not verified');
 const headers={'X-Blog-Factory-Queue-Key':key};
 const auth=await fetchImpl(url,{...opts,headers,signal:AbortSignal.timeout(15000)});
 if(!auth.ok)throw Error('queue authentication failed');
 const data=await auth.json();
 if(!Array.isArray(data.items))throw Error('queue response invalid');
 const paths=data.items.flatMap(q=>Array.isArray(q.images)?q.images.map(x=>x.pathname):[]).filter(validAsset);
 let image=null;
 if(paths.length){
  const r=await fetchImpl(url+'?asset='+encodeURIComponent(paths[0]),{...opts,headers,signal:AbortSignal.timeout(15000)});
  if(!r.ok||!allowedImageMime(r.headers.get('content-type')))throw Error('authenticated image read failed');
  const bytes=await r.arrayBuffer();if(!bytes.byteLength)throw Error('empty image');image=true;
 }
 return {anonymousBlocked:true,authenticatedRead:true,items:data.items.length,imageVerified:image}
}
