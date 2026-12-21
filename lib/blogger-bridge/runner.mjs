import {postPayload,verifyApproval,verifyPlan,verifyRemote,must,BLOG_ID} from './core.mjs';
// ledger implementation must offer atomic, exclusive withLock and durable save before a remote write.
export async function draft({plan,approval,ledger,client,now=Date.now()}){
 verifyApproval(plan,approval,{now});return ledger.withLock(plan.queueId,async()=>{
 let entry=await ledger.load(plan.queueId);must(!entry,'queue id already attempted; reconcile manually (never retry insert)');must(!(await ledger.findDuplicate(plan)),'matching title or content already exists in ledger');await client.checkBlog();must(!(await client.findTitleCollision(plan.title)),'Blogger title duplicate; review manually');
 entry={queueId:plan.queueId,planDigest:plan.planDigest,titleKey:plan.titleKey,originalTitleKey:plan.originalTitleKey,bodyKey:plan.bodyKey,approvalDigest:approval.approvalDigest,blogId:BLOG_ID,state:'DRAFT_IN_FLIGHT',at:new Date(now).toISOString()};await ledger.save(entry);
 try{const created=await client.draft(postPayload(plan));must(/^\d+$/.test(String(created?.id||'')),'missing draft ID');entry.postId=String(created.id);await ledger.save(entry);const remote=await client.get(entry.postId);verifyRemote(plan,remote,'DRAFT');entry.state='DRAFT_CONFIRMED';await ledger.save(entry);return entry}catch(e){entry.state='DRAFT_REVIEW_REQUIRED';await ledger.save(entry);throw new Error('Draft result uncertain; review Blogger and ledger; no retry.');}
 });
}
export async function reserve({plan,approval,ledger,client,now=Date.now()}){
 verifyApproval(plan,approval,{now});return ledger.withLock(plan.queueId,async()=>{
 const e=await ledger.load(plan.queueId);must(e&&e.state==='DRAFT_CONFIRMED'&&e.planDigest===plan.planDigest&&e.approvalDigest===approval.approvalDigest,'no matching confirmed draft or already attempted');
 await client.checkBlog();verifyRemote(plan,await client.get(e.postId),'DRAFT');verifyApproval(plan,approval,{now:Math.max(now,Date.now())});e.state='SCHEDULE_IN_FLIGHT';e.scheduledUtc=approval.scheduledUtc;await ledger.save(e);
 try{await client.reserve(e.postId,approval.scheduledUtc);const p=await client.get(e.postId);verifyRemote(plan,p,'SCHEDULED');must(new Date(p.published).toISOString()===approval.scheduledUtc,'scheduled date not verified');e.state='SCHEDULE_CONFIRMED';await ledger.save(e);return e}catch(err){e.state='SCHEDULE_REVIEW_REQUIRED';await ledger.save(e);throw new Error('Reservation result uncertain; inspect Blogger; never auto-retry.');}
 });
}
export async function verify({plan,ledger,client}){verifyPlan(plan);return ledger.withLock(plan.queueId,async()=>{const e=await ledger.load(plan.queueId);must(e?.postId&&e.planDigest===plan.planDigest,'missing matched remote ID');await client.checkBlog();const p=await client.get(e.postId);const status=String(p.status||'').toUpperCase();must(['DRAFT','SCHEDULED','LIVE'].includes(status),'unknown remote state');verifyRemote(plan,p,status);return {queueId:e.queueId,postId:e.postId,recordedState:e.state,observedStatus:status,actualPublished:p.published||null,url:status==='LIVE'?p.url||null:null};});}
