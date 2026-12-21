import {createHmac,timingSafeEqual} from 'node:crypto';
import {prepare,approve,verifyApproval,verifyPlan,digest,checkQueue,scheduleTime,must} from './core.mjs';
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
 return {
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
  async execute({queueId}){
   // No arbitrary plan/digest/date accepted here: load the signed operator record.
   must(env.BLOGGER_BRIDGE_CONNECTED==='YES'&&env.BLOGGER_BRIDGE_LIVE==='YES','publishing disabled');
   const record=await ledger.withLock(queueId,()=>ledger.loadApproval(queueId));
   must(record&&exact(record.signature,sign({plan:record.plan,approval:record.approval})),'no valid authenticated approval');
   const {plan,approval}=record;must(plan.queueId===queueId,'approval queue mismatch');
   verifyApproval(plan,approval,{now:clock()});await unchanged(plan);
   const client=await connect({posting:true});
   const entry=await ledger.withLock(queueId,()=>ledger.load(queueId));
   if(!entry)await draft({plan,approval,ledger,client,now:clock()});
   else must(entry.state==='DRAFT_CONFIRMED','already attempted; inspect status, never retry uncertain writes');
   await unchanged(plan);
   return reserve({plan,approval,ledger,client,now:clock()});
  },
  async verify({queueId}){
   const record=await ledger.withLock(queueId,()=>ledger.loadApproval(queueId));
   must(record&&exact(record.signature,sign({plan:record.plan,approval:record.approval})),'no valid approval');
   return verify({plan:record.plan,ledger,client:await connect({posting:false})});
  },
  status:()=>ledger.status()
 }
}
