import {createPublicKey,verify} from 'node:crypto';
const ISSUER='https://token.actions.githubusercontent.com';
const expected=Object.freeze({
 iss:ISSUER,
 aud:'https://blog-factory-omega.vercel.app/dot-status',
 repository:'miraclelife77-cmd/blog-factory',
 repository_id:'1406564098',
 repository_owner_id:'296376926',
 actor_id:'296376926',
 ref:'refs/heads/main',
 event_name:'workflow_dispatch',
 workflow_ref:'miraclelife77-cmd/blog-factory/.github/workflows/dot-status.yml@refs/heads/main',
 runner_environment:'github-hosted'
});
const privateExpected=Object.freeze({...expected,
 aud:'https://blog-factory-omega.vercel.app/dot-operations',
 repository:'miraclelife77-cmd/blog-factory-operations',
 repository_id:'1505717031',
 repository_visibility:'private',
 event_name:'issues',
 workflow_ref:'miraclelife77-cmd/blog-factory-operations/.github/workflows/dot-operations.yml@refs/heads/main'
});
let cache=null;
async function keys(fetchImpl,now){
 if(cache&&cache.until>now)return cache.keys;
 const res=await fetchImpl(ISSUER+'/.well-known/jwks',{redirect:'error',signal:AbortSignal.timeout(5000),headers:{Accept:'application/json'}});
 if(!res.ok)throw Error('OIDC keys unavailable');
 const body=await res.json();
 if(!Array.isArray(body.keys)||body.keys.length>50)throw Error('OIDC keys invalid');
 cache={keys:body.keys,until:now+60_000};
 return cache.keys;
}
function parse(part){
 if(!/^[A-Za-z0-9_-]+$/.test(part))throw Error('JWT encoding');
 return JSON.parse(Buffer.from(part,'base64url').toString('utf8'));
}
// Authentication limited to a single owner-dispatched, main-branch workflow.
// Does not confer any write/approval/publish authority.
async function verifyIdentity(auth,claims,{fetchImpl=fetch,clock=Date.now}={}){
 try{
  if(typeof auth!=='string'||auth.length>16000||!auth.startsWith('Bearer '))return false;
  const p=auth.slice(7).split('.');
  if(p.length!==3||!/^[A-Za-z0-9_-]+$/.test(p[2]))return false;
  const h=parse(p[0]),c=parse(p[1]);
  if(h.alg!=='RS256'||typeof h.kid!=='string'||h.kid.length>256||h.crit!==undefined)return false;
  for(const [k,v] of Object.entries(claims))if(c[k]!==v)return false;
  const now=clock(),sec=Math.floor(now/1000);
  if(!Number.isSafeInteger(c.exp)||!Number.isSafeInteger(c.iat)||!Number.isSafeInteger(c.nbf)||c.exp<=sec||c.nbf>sec+10||c.iat>sec+10||c.iat<sec-600||c.exp-c.iat>600||c.exp<=c.iat)return false;
  const candidates=await keys(fetchImpl,now);
  const key=candidates.find(k=>k.kid===h.kid&&k.kty==='RSA'&&(!k.alg||k.alg==='RS256')&&(!k.use||k.use==='sig'));
  if(!key)return false;
  return verify('RSA-SHA256',Buffer.from(p[0]+'.'+p[1]),createPublicKey({key,format:'jwk'}),Buffer.from(p[2],'base64url'));
 }catch{return false}
}

export const verifyDotStatus=(auth,opts)=>verifyIdentity(auth,expected,opts);
export const verifyDotOperations=(auth,opts)=>verifyIdentity(auth,privateExpected,opts);
