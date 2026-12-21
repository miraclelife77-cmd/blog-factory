import {createHmac,timingSafeEqual} from 'node:crypto';
import {prepare,approve,verifyApproval,verifyPlan,digest,checkQueue,scheduleTime,must,verifyRemote} from './core.mjs';
import {draft,reserve,verify} from './runner.mjs';

function exact(a,b){if(typeof a!=='string'||typeof b!=='string')return false;const x=Buffer.from(a),y=Buffer.from(b);return x.length===y.length&&timingSafeEqual(x,y)}
// Server-only service. The key must be available only to the operator, never dot.
// Transport and operator key enrollment are deliberately not exposed by this module.
export function makeOperations({env=process.env,readQueue,ledger,connect,clock=Date.now}){
 function operator(key){
  must(typeof env.BLOGGER_OPERATOR_KEY==='string'&&env.BLOGGER_OPERATOR_KEY.length>=32&&exact(key,env.BLOGGER_OPERATOR_KEY),'operator authentication failed')
 }
 function sign(value){
  must(typeof env.BLOGGER_APPROVAL_SIGNING_KEY==='string'&&env.BLOGGER_APPROVAL_SIGNING_KEY.length>=32&&env.BLOGGER_APPROVAL_SIGNING_KEY!==env.BLOGGER_OPERATOR_KEY,'approval signing not configured');
  return createHmac('sha256',env.BLOGGER_APPROVAL_SIGNING_KEY).update(digest(value)).digest('hex')
 }
 async function unchanged(plan){must(digest(checkQueue(await readQueue(plan.queueId)))===plan.queueDigest,'queue changed; new review required')}
 async function approvedRecord(queueId,approvalDigest){
  const record=(await ledger.snapshot(queueId)).approval;
  must(record&&exact(record.signature,sign({plan:record.plan,approval:record.approval})),'no valid authenticated approval');
  must(record.plan.queueId===queueId,'approval queue mismatch');
  if(approvalDigest!==undefined)must(exact(record.approval.approvalDigest,approvalDigest),'approval digest mismatch');
  return record;
 }
 async function writeAuthorized(queueId,approvalDigest,diagnose=()=>{}){
  diagnose('test-gate');
  must(env.BLOGGER_BRIDGE_CONNECTED==='YES'&&env.BLOGGER_BRIDGE_LIVE==='YES'&&env.BLOG_FACTORY_QUEUE_AUTH==='YES','publishing disabled');
  // First live test is restricted to an explicitly configured queue ID and exact approval.
  must(env.BLOGGER_TEST_QUEUE_ID===queueId&&typeof env.BLOGGER_TEST_APPROVAL_DIGEST==='string'&&exact(env.BLOGGER_TEST_APPROVAL_DIGEST,approvalDigest),'test target not authorized');
  diagnose('signed-record');const record=await approvedRecord(queueId,approvalDigest);
  diagnose('approval-integrity');verifyApproval(record.plan,record.approval,{now:clock()});
  diagnose('queue-integrity');await unchanged(record.plan);
  return record;
 }
 return {
  async lockDiagnostic({queueId,approvalDigest}){
   try{await ledger.withLock(queueId,()=>ledger.loadApproval(queueId));await approvedRecord(queueId,approvalDigest);return {ok:true,stage:'SIGNED_RECORD'}}catch(e){return {ok:false,stage:e?.ledgerStage||'SIGNED_RECORD',reason:e?.ledgerReason||'APPROVAL_OR_STORAGE_FAILURE'}}
  },
  async preflight({queueId,approvalDigest,reservation=false}){
   let stage='approved-record';
   try{
    const {plan}=await writeAuthorized(queueId,approvalDigest,s=>{stage=s});
    stage='oauth-and-blog';const client=await connect({posting:false});
    if(reservation){stage='draft-check';const {entry}=await ledger.snapshot(queueId);must(entry?.state==='DRAFT_CONFIRMED'&&entry.planDigest===plan.planDigest&&entry.approvalDigest===approvalDigest,'draft record mismatch');verifyRemote(plan,await client.get(entry.postId),'DRAFT');return {ok:true,stage:'reservation-ready'}}
    stage='title-check';const collision=await client.findTitleCollision(plan.title);
    return {ok:!collision,stage:collision?'title-collision':'ready'};
   }catch(e){
    const message=String(e?.message||'');
    const http=message.match(/(?:OAuth failed|Blogger GET HTTP)\s*\(?(\d{3})/);
    const reason=http?'HTTP_'+http[1]:
       /queue changed/.test(message)?'QUEUE_CHANGED':
       /draft record mismatch|remote post content differs|remote post identity|expected DRAFT/.test(message)?'DRAFT_MISMATCH':
       /approval digest mismatch|no valid authenticated approval|approval queue mismatch|review again|approval record changed|approval not for selected plan|approval scope invalid/.test(message)?'APPROVAL_MISMATCH':
       /expired|at least 5 minutes/.test(message)?'EXPIRED':
       /ledger busy|interrupted|lock required/.test(message)?'LEDGER_LOCK':
       /destination mismatch/.test(message)?'BLOG_DESTINATION':
       /publishing disabled|test target not authorized/.test(message)?'TEST_GATE':
       /OAuth not connected|credentials missing/.test(message)?'OAUTH_CONFIGURATION':
       /timeout|aborted/i.test(message)?'TIMEOUT':
       /approval signing not configured/.test(message)?'SIGNING_CONFIGURATION':
       /queue item not available|queue item missing|queue id mismatch|not an existing pending queue item|full queue item required/.test(message)?'QUEUE_UNAVAILABLE':
       /ledger read failed|ledger write not verified|ledger invalid/.test(message)?'LEDGER_STORAGE':
       /precondition|etag/i.test(message)?'STORAGE_CONFLICT':
       /schedule must be ISO|invalid schedule date|invalid calendar date|schedule changed/.test(message)?'SCHEDULE_INVALID':'UNCLASSIFIED';
    return {ok:false,stage:e?.ledgerStage||stage,reason:e?.ledgerReason||reason};
   }
  },
  async createApprovedDraft({queueId,approvalDigest}){
   const {plan,approval}=await writeAuthorized(queueId,approvalDigest);
   return draft({plan,approval,ledger,client:await connect({posting:true}),now:clock()});
  },
  async reserveApprovedDraft({queueId,approvalDigest}){
   const {plan,approval}=await writeAuthorized(queueId,approvalDigest);
   return reserve({plan,approval,ledger,client:await connect({posting:true}),now:clock()});
  },
  async review({key,queueId,variant,scheduledKst}){
   operator(key);const now=clock(),plan=prepare(await readQueue(queueId),variant);
   const review={planDigest:plan.planDigest,queueId,scheduledKst,scheduledUtc:scheduleTime(scheduledKst,now),expires:now+15*60_000};
   return {plan,review,signature:sign(review)}
  },
  async approveReview({key,plan,review,signature,confirmed}){
   operator(key);must(confirmed===true,'explicit operator approval required');verifyPlan(plan);
   must(exact(signature,sign(review))&&review.queueId===plan.queueId&&review.planDigest===plan.planDigest&&review.expires>=clock(),'review changed or expired');
   await unchanged(plan);
   const approval=approve(plan,{digestInput:review.planDigest,scheduledKst:review.scheduledKst,confirmedBy:'authenticated-operator-key',now:clock()});
   must(approval.scheduledUtc===review.scheduledUtc,'review date changed');
   const record={plan,approval,signature:sign({plan,approval})};
   await ledger.withLock(plan.queueId,()=>ledger.saveApproval(record));
   return {queueId:plan.queueId,approvalDigest:approval.approvalDigest,scheduledUtc:approval.scheduledUtc}
  },
  async execute({queueId,approvalDigest}){
   const {plan,approval}=await writeAuthorized(queueId,approvalDigest);
   const client=await connect({posting:true});
   const entry=await ledger.withLock(queueId,()=>ledger.load(queueId));
   if(!entry)await draft({plan,approval,ledger,client,now:clock()});
   else must(entry.state==='DRAFT_CONFIRMED','already attempted; inspect status, never retry uncertain writes');
   await unchanged(plan);
   return reserve({plan,approval,ledger,client,now:clock()});
  },
  // Independently gated private workflow; only a newly operator-signed, unchanged plan can run.
  async executeDotApproved({queueId,approvalDigest}){
   must(env.BLOGGER_DOT_LIVE==='YES'&&env.BLOGGER_BRIDGE_LIVE==='YES'&&env.BLOGGER_BRIDGE_CONNECTED==='YES'&&env.BLOG_FACTORY_QUEUE_AUTH==='YES','dot publishing disabled');
   const cutoff=Date.parse(env.BLOGGER_DOT_APPROVAL_AFTER||'');
   must(Number.isFinite(cutoff)&&cutoff<=clock(),'dot approval cutoff not configured');
   const {plan,approval}=await approvedRecord(queueId,approvalDigest);
   must(Date.parse(approval.approvedAt)>=cutoff,'approval predates dot activation');
   verifyApproval(plan,approval,{now:clock()});await unchanged(plan);
   const client=await connect({posting:true});
   const entry=await ledger.withLock(queueId,()=>ledger.load(queueId));
   // Never resume or retry any previous write, including an uncertain reservation.
   must(!entry,'already attempted; inspect status before any retry');
   await draft({plan,approval,ledger,client,now:clock()});
   await unchanged(plan);
   return reserve({plan,approval,ledger,client,now:clock()});
  },
  async verify({queueId}){
   const record=await approvedRecord(queueId);const {entry}=await ledger.snapshot(queueId);
   must(entry?.postId&&entry.planDigest===record.plan.planDigest,'missing matched remote ID');
   const client=await connect({posting:false}),p=await client.get(entry.postId),status=String(p.status||'').toUpperCase();must(['DRAFT','SCHEDULED','LIVE'].includes(status),'unknown remote state');verifyRemote(record.plan,p,status);
   return {queueId,postId:entry.postId,recordedState:entry.state,observedStatus:status,actualPublished:p.published||null,url:status==='LIVE'?p.url||null:null};
  },
  status:()=>ledger.status()
 }
}
