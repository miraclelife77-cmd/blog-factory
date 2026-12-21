import test from 'node:test';
import assert from 'node:assert/strict';
import {createBlobLedger} from '../lib/blogger-bridge/blob-ledger.mjs';
import {makeOperations} from '../lib/blogger-bridge/operations.mjs';
import {BLOG_ID,prepare} from '../lib/blogger-bridge/core.mjs';
function blob(){
 let data=null,n=0,fail=false;
 return {
  failNext(){fail=true},
  async get(path,opts){assert.equal(opts.useCache,false);return data?{statusCode:200,blob:{etag:String(n)},stream:new Response(data).body}:null},
  async put(path,value,opts){
   assert.equal(opts.access,'private');
   if(fail){fail=false;throw Error('uncertain storage write')}
   if(data!==null&&(!opts.allowOverwrite||opts.ifMatch!==String(n)))throw Error('CAS conflict');
   data=value;return {etag:String(++n)}
  }
 }
}
const original={id:'queue-a',title:'Original',content:'Original content.',status:'게시 대기',sources:[],images:[]};
const variant={queueId:original.id,title:'Adapted title',body:'Adapted body for the Blogger audience.',labels:['test'],sources:[{title:'Reference',url:'https://example.org/source',verified:true}],editorialReview:{factsVerified:true,sensitiveClaimsCleared:true},media:{mode:'text-only',reason:'Test without media'}};
const key='o'.repeat(40),env={BLOGGER_OPERATOR_KEY:key,BLOGGER_APPROVAL_SIGNING_KEY:'s'.repeat(40),BLOGGER_BRIDGE_CONNECTED:'YES',BLOGGER_BRIDGE_LIVE:'YES'};
const scheduledKst=new Date(Date.now()+9*3600000+3600000).toISOString().slice(0,19)+'+09:00';
async function fixture({live=true,uncertain=false}={}){
 const storage=blob(),ledger=await createBlobLedger(storage);
 let q=structuredClone(original),post,drafts=0,reserves=0;
 const client={checkBlog:async()=>{},findTitleCollision:async()=>false,
  draft:async payload=>{drafts++;post={...payload,id:'123',blog:{id:BLOG_ID},status:'DRAFT'};if(uncertain)throw Error('network');return post},
  get:async()=>post,
  reserve:async(id,when)=>{reserves++;post={...post,status:'SCHEDULED',published:when}}
 };
 const cfg={...env,BLOGGER_BRIDGE_LIVE:live?'YES':'NO',BLOG_FACTORY_QUEUE_AUTH:'YES',BLOGGER_TEST_QUEUE_ID:original.id,BLOGGER_TEST_APPROVAL_DIGEST:'fake'};
 const ops=makeOperations({env:cfg,readQueue:async()=>structuredClone(q),ledger,connect:async()=>client});
 return {ops,cfg,ledger,storage,execute:()=>ops.execute({queueId:original.id,approvalDigest:cfg.BLOGGER_TEST_APPROVAL_DIGEST}),stats:()=>({drafts,reserves}),changeQueue:()=>{q.content+=' changed'},review:()=>ops.review({key,queueId:original.id,variant,scheduledKst})};
}
async function approved(f){const r=await f.review();const a=await f.ops.approveReview({key,...r,confirmed:true});f.cfg.BLOGGER_TEST_APPROVAL_DIGEST=a.approvalDigest;return a}
test('approval, verified scheduled state, no duplicate repeat',async()=>{
 const f=await fixture();await approved(f);
 assert.equal((await f.execute()).state,'SCHEDULE_CONFIRMED');
 assert.equal((await f.ops.verify({queueId:original.id})).observedStatus,'SCHEDULED');
 await assert.rejects(f.execute(),/already attempted/);
 assert.deepEqual(f.stats(),{drafts:1,reserves:1});
 assert.equal((await f.ops.status()).approvalCount,1);
});
test('operator required; explicit approval, exact date and content',async()=>{
 const f=await fixture(),r=await f.review();
 await assert.rejects(f.ops.approveReview({key:'wrong',...r,confirmed:true}),/authentication/);
 await assert.rejects(f.ops.approveReview({key,...r,confirmed:false}),/explicit/);
 await assert.rejects(f.ops.approveReview({key,...r,review:{...r.review,scheduledKst:'2030-01-01T00:00+09:00'},confirmed:true}),/changed/);
 await assert.rejects(f.ops.approveReview({key,...r,plan:{...r.plan,title:'changed'},confirmed:true}),/changed/);
 await assert.rejects(f.execute(),/no valid/);
 assert.deepEqual(f.stats(),{drafts:0,reserves:0});
});
test('live switch off blocks remote writes',async()=>{
 const f=await fixture({live:false});await approved(f);
 await assert.rejects(f.execute(),/publishing disabled/);
 assert.deepEqual(f.stats(),{drafts:0,reserves:0});
});
test('changed queue blocks execution',async()=>{
 const f=await fixture();await approved(f);f.changeQueue();
 await assert.rejects(f.execute(),/queue changed/);
 assert.deepEqual(f.stats(),{drafts:0,reserves:0});
});
test('uncertain remote write never retried',async()=>{
 const f=await fixture({uncertain:true});await approved(f);
 await assert.rejects(f.execute(),/uncertain/);
 await assert.rejects(f.execute(),/already attempted/);
 assert.deepEqual(f.stats(),{drafts:1,reserves:0});
 assert.equal((await f.ops.status()).entries[0].state,'DRAFT_REVIEW_REQUIRED');
});
test('global lock excludes another server and queue id',async()=>{
 const b=blob(),a=await createBlobLedger(b),z=await createBlobLedger(b);
 await a.withLock('a',async()=>{await assert.rejects(z.withLock('b',async()=>assert.fail()),/busy/);});
 await z.withLock('b',async()=>{assert.equal(await z.load('b'),null)});
});
test('uncertain persistence leaves lock closed',async()=>{
 const b=blob(),a=await createBlobLedger(b),z=await createBlobLedger(b);
 await assert.rejects(a.withLock('a',async()=>{b.failNext();await a.save({queueId:'a',state:'DRAFT_IN_FLIGHT'})}),/uncertain/);
 assert.equal((await z.status()).locked,true);
 await assert.rejects(z.withLock('a',async()=>assert.fail()),/busy/);
});
test('concurrent execution is exclusive',async()=>{
 const f=await fixture();await approved(f);
 const outcomes=await Promise.allSettled([f.execute(),f.execute()]);
 assert.equal(outcomes.filter(o=>o.status==='fulfilled').length,1);
 assert.deepEqual(f.stats(),{drafts:1,reserves:1});
});
test('cross-queue duplicate title and body detected',async()=>{
 const b=blob(),a=await createBlobLedger(b);
 await a.withLock('a',()=>a.save({queueId:'a',state:'DRAFT_IN_FLIGHT',titleKey:'first',originalTitleKey:'original',bodyKey:'body'}));
 await a.withLock('b',async()=>{
  assert.ok(await a.findDuplicate({titleKey:'original',originalTitleKey:'other',bodyKey:'different'}));
  assert.ok(await a.findDuplicate({titleKey:'different',originalTitleKey:'other',bodyKey:'body'}));
 });
});

test('one-off live target and approval digest both required',async()=>{
 const f=await fixture(),a=await approved(f);
 await assert.rejects(f.ops.createApprovedDraft({queueId:'another',approvalDigest:a.approvalDigest}),/target not authorized/);
 await assert.rejects(f.ops.createApprovedDraft({queueId:original.id,approvalDigest:'other'}),/target not authorized/);
 f.cfg.BLOG_FACTORY_QUEUE_AUTH='NO';
 await assert.rejects(f.ops.createApprovedDraft({queueId:original.id,approvalDigest:a.approvalDigest}),/publishing disabled/);
 assert.deepEqual(f.stats(),{drafts:0,reserves:0});
});
test('split draft and reserve verified, no duplicate',async()=>{
 const f=await fixture(),a=await approved(f),request={queueId:original.id,approvalDigest:a.approvalDigest};
 assert.equal((await f.ops.createApprovedDraft(request)).state,'DRAFT_CONFIRMED');
 assert.equal((await f.ops.reserveApprovedDraft(request)).state,'SCHEDULE_CONFIRMED');
 assert.deepEqual(f.stats(),{drafts:1,reserves:1});
 await assert.rejects(f.ops.reserveApprovedDraft(request),/no matching confirmed/);
});

test('stale SDK body is never used; independently read origin must match metadata',async()=>{
 const b=blob(),seed=await createBlobLedger(b);await seed.withLock('a',async()=>{});
 const current=await b.get('x',{useCache:false}),etag=current.blob.etag,raw=await new Response(current.stream).text();
 let used=0;const stale={get:async()=>({statusCode:200,blob:{etag:'stale'},stream:new Response('not current').body}),put:b.put,head:async()=>({etag}),readOrigin:async()=>{used++;return {statusCode:200,blob:{etag},stream:new Response(raw).body}}};
 const ledger=await createBlobLedger(stale);await ledger.withLock('a',async()=>{});assert.equal(used,1);
 const mismatch=await createBlobLedger({...stale,head:async()=>({etag:'unknown'})});await assert.rejects(mismatch.withLock('a',async()=>assert.fail()),e=>e.ledgerReason==='METADATA_MISMATCH');
});

test('draft preflight and remote verify use a snapshot and do not publish',async()=>{
 const f=await fixture(),a=await approved(f);
 await f.ops.createApprovedDraft({queueId:original.id,approvalDigest:a.approvalDigest});
 assert.deepEqual(await f.ops.preflight({queueId:original.id,approvalDigest:a.approvalDigest,reservation:true}),{ok:true,stage:'reservation-ready'});
 assert.equal((await f.ops.verify({queueId:original.id})).observedStatus,'DRAFT');
 assert.deepEqual(f.stats(),{drafts:1,reserves:0});
});

test('transient verified read can retry without retrying mutations',async()=>{
 const b=blob(),a=await createBlobLedger(b);await a.withLock('a',async()=>{});
 let reads=0,writes=0;const ledger=await createBlobLedger({get:async(...args)=>{if(++reads===1)throw Error('transient read');return b.get(...args)},put:async(...args)=>{writes++;return b.put(...args)}});
 await ledger.withLock('a',async()=>{});assert.equal(reads,2);assert.equal(writes,2);
});

test('one, two, three or four approved public images render without private links',()=>{
 for(let n=1;n<=4;n++){const images=Array.from({length:n},(_,i)=>({url:'https://example.org/photo-'+i+'.webp',alt:'설명 '+i,sourceType:'original',rightsEvidence:'reviewed',publicApproved:true}));const plan=prepare(original,{...variant,media:{mode:'approved-public',images}});assert.equal(plan.media.images.length,n);assert.equal((plan.content.match(/<img /g)||[]).length,n);}
 assert.throws(()=>prepare(original,{...variant,media:{mode:'approved-public',images:[{url:'https://blog-factory-omega.vercel.app/api/queue',alt:'image',sourceType:'original',rightsEvidence:'reviewed',publicApproved:true}]}}),/private/);
 assert.throws(()=>prepare(original,{...variant,media:{mode:'approved-public',images:[{url:'https://example.org/photo.webp',alt:'image',sourceType:'original',rightsEvidence:'none',publicApproved:false}]}}),/not public-approved/);
});

test('dot execution is independently gated, rejects old or changed approval and duplicate',async()=>{
 const f=await fixture(),a=await approved(f),request={queueId:original.id,approvalDigest:a.approvalDigest};
 await assert.rejects(f.ops.executeDotApproved(request),/disabled/);
 f.cfg.BLOGGER_DOT_LIVE='YES';
 await assert.rejects(f.ops.executeDotApproved(request),/cutoff/);
 f.cfg.BLOGGER_DOT_APPROVAL_AFTER=new Date(Date.now()+60000).toISOString();
 await assert.rejects(f.ops.executeDotApproved(request),/cutoff/);
 f.cfg.BLOGGER_DOT_APPROVAL_AFTER=new Date(Date.now()-60000).toISOString();
 await assert.rejects(f.ops.executeDotApproved({...request,approvalDigest:'incorrect'}),/digest mismatch/);
 assert.deepEqual(f.stats(),{drafts:0,reserves:0});
 assert.equal((await f.ops.executeDotApproved(request)).state,'SCHEDULE_CONFIRMED');
 await assert.rejects(f.ops.executeDotApproved(request),/already attempted/);
 assert.deepEqual(f.stats(),{drafts:1,reserves:1});
 const g=await fixture(),b=await approved(g);g.cfg.BLOGGER_DOT_LIVE='YES';g.cfg.BLOGGER_DOT_APPROVAL_AFTER=new Date(Date.now()-60000).toISOString();g.changeQueue();
 await assert.rejects(g.ops.executeDotApproved({queueId:original.id,approvalDigest:b.approvalDigest}),/queue changed/);
 assert.deepEqual(g.stats(),{drafts:0,reserves:0});
});
