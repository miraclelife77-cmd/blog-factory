import {randomUUID} from 'node:crypto';
import {must} from './core.mjs';

// Dedicated private object. Every write requires the previous ETag.
// One global lock, not per queue: different IDs can contain duplicate content.
// A crash leaves the lock closed. Never expire or automatically steal it.
export const LEDGER_PATH='blogger-ops-v03/ledger.json';
const options={access:'private',contentType:'application/json',addRandomSuffix:false};
const fresh=()=>({version:1,lock:null,entries:[],approvals:[],events:[]});
const clone=x=>structuredClone(x);
const states={
 DRAFT_IN_FLIGHT:['DRAFT_IN_FLIGHT','DRAFT_CONFIRMED','DRAFT_REVIEW_REQUIRED'],
 DRAFT_CONFIRMED:['SCHEDULE_IN_FLIGHT'],
 SCHEDULE_IN_FLIGHT:['SCHEDULE_CONFIRMED','SCHEDULE_REVIEW_REQUIRED']
};
export async function createBlobLedger({get,put,head,readOrigin,path=LEDGER_PATH}){
 let active=null;
 // Only report fixed stage labels. Never log storage paths, ETags or payloads.
 const lockError=(stage,e)=>{const err=new Error('ledger '+stage+' failed');err.ledgerStage=stage;err.ledgerReason=/metadata etag mismatch/.test(String(e?.message||''))?'METADATA_MISMATCH':e?.name==='BlobPreconditionFailedError'?'PRECONDITION_FAILED':/precondition|etag/i.test(String(e?.message||''))?'ETAG_ERROR':/ledger busy/.test(String(e?.message||''))?'BUSY':'STORAGE_FAILURE';return err};
 // ETag opaque identity: only remove the surrounding HTTP quotes from strong tags.
 function strongTag(v){if(typeof v!=='string'||!v||/^W\//i.test(v))return null;return /^"[^"]+"$/.test(v)?v.slice(1,-1):/^[^"\s]+$/.test(v)?v:null}
 function same(a,b){return strongTag(a)!==null&&strongTag(a)===strongTag(b)}
 async function readOnce(verifyHead=false){
  let r=await get(path,{access:'private',useCache:false});
  if(r===null)return null;
  must(r?.statusCode===200&&r.blob?.etag&&r.stream,'ledger read failed');
  let etag=r.blob.etag;
  if(head&&verifyHead){
   const m=await head(path);
   must(typeof m?.etag==='string'&&strongTag(m.etag),'ledger metadata etag missing');
   if(!same(m.etag,etag)){
    // Discard the stale body. A separately signed origin GET must match metadata.
    try{await r.stream.cancel()}catch{}
    must(typeof readOrigin==='function','ledger metadata etag mismatch');
    r=await readOrigin(path);
    must(r?.statusCode===200&&r.stream&&same(m.etag,r.blob?.etag),'ledger metadata etag mismatch');
    const after=await head(path);must(same(m.etag,after?.etag),'ledger metadata etag mismatch');
   }
   etag=m.etag;
  }
  const data=JSON.parse(await new Response(r.stream).text());
  must(data.version===1&&Array.isArray(data.entries)&&Array.isArray(data.approvals)&&Array.isArray(data.events)&&
    (data.lock===null||typeof data.lock?.id==='string'),'ledger invalid');
  return {data,etag};
 }
 // Only reads may retry. Never retry a lock acquisition, journal save, or Google write.
 async function read(verifyHead=false){let last;for(let i=0;i<3;i++){try{return await readOnce(verifyHead)}catch(e){last=e;if(i<2)await new Promise(r=>setTimeout(r,200*(i+1)))}}throw last;}
 async function write(data,etag){
  must(Buffer.byteLength(JSON.stringify(data))<=5_000_000,'ledger capacity reached; administrator review needed');
  const r=await put(path,JSON.stringify(data),{...options,allowOverwrite:!!etag,...(etag?{ifMatch:etag}:{})});
  must(typeof r?.etag==='string'&&r.etag,'ledger write not verified');return r.etag;
 }
 function held(){must(active&&!active.failed,'exclusive ledger lock required');return active}
 async function change(fn){
  const a=held(), next=clone(a.data);fn(next);
  try{a.etag=await write(next,a.etag);a.data=next}catch(e){a.failed=true;throw e}
 }
 return {
  async withLock(queueId,fn){
   must(!active,'ledger busy');must(/^[a-zA-Z0-9_-]{1,80}$/.test(queueId),'invalid queue id');
   // Guard same instance during asynchronous acquisition, too.
   active={failed:true};
   try{
    let r;try{r=await read(true);if(!r){await write(fresh(),null);r=await read(true)}}catch(e){throw lockError('READ',e)}
    must(r&&!r.data.lock,'ledger busy or interrupted; manual reconciliation required');
    const data=clone(r.data);data.lock={id:randomUUID(),queueId,at:new Date().toISOString()};
    let etag;try{etag=await write(data,r.etag)}catch(e){throw lockError('ACQUIRE',e)}active={data,etag,failed:false};
    try{return await fn()}finally{
     if(!active.failed){try{await change(d=>{d.lock=null})}catch(e){throw lockError('RELEASE',e)}}
    }
   }finally{active=null}
  },
  async snapshot(id){const r=await read(true);if(!r)return {approval:null,entry:null};must(!r.data.lock,'ledger busy or interrupted');return {approval:clone(r.data.approvals.find(e=>e.plan.queueId===id)||null),entry:clone(r.data.entries.find(e=>e.queueId===id)||null)}},
  async load(id){return clone(held().data.entries.find(e=>e.queueId===id)||null)},
  async findDuplicate(plan){
   return clone(held().data.entries.find(e=>[e.titleKey,e.originalTitleKey].some(k=>[plan.titleKey,plan.originalTitleKey].includes(k))||e.bodyKey===plan.bodyKey)||null)
  },
  async save(entry){
   const a=held();must(entry.queueId===a.data.lock.queueId,'wrong queue lock');
   await change(d=>{
    const ix=d.entries.findIndex(e=>e.queueId===entry.queueId), prev=d.entries[ix];
    must(prev?states[prev.state]?.includes(entry.state):entry.state==='DRAFT_IN_FLIGHT','invalid state transition');
    if(prev)for(const k of ['queueId','planDigest','approvalDigest','titleKey','originalTitleKey','bodyKey','blogId'])must(prev[k]===entry[k],'entry identity changed');
    if(prev?.postId)must(prev.postId===entry.postId,'post id changed');
    if(prev?.scheduledUtc)must(prev.scheduledUtc===entry.scheduledUtc,'reservation changed');
    if(ix<0)d.entries.push(clone(entry));else d.entries[ix]=clone(entry);
    d.events.push({queueId:entry.queueId,state:entry.state,postId:entry.postId||null,at:new Date().toISOString()});
   })
  },
  async saveApproval(record){
   const a=held();must(record.plan.queueId===a.data.lock.queueId,'wrong approval lock');
   await change(d=>{
    must(!d.entries.some(e=>e.queueId===record.plan.queueId),'queue already attempted');
    must(!d.approvals.some(e=>e.plan.queueId===record.plan.queueId),'approval already exists; manual review required');
    d.approvals.push(clone(record));d.events.push({queueId:record.plan.queueId,state:'APPROVED',at:new Date().toISOString(),approvalDigest:record.approval.approvalDigest})
   })
  },
  async loadApproval(id){return clone(held().data.approvals.find(e=>e.plan.queueId===id)||null)},
  // Read-only operation; never create a ledger or expose article contents.
  async status(){let r;try{r=await read(true)}catch(e){const err=lockError('STATUS_READ',e);console.info('BLOGGER_LOCK_DIAGNOSTIC',JSON.stringify({ok:false,stage:err.ledgerStage,reason:err.ledgerReason}));throw err;}return r?{initialized:true,locked:!!r.data.lock,entries:r.data.entries.map(({queueId,state,postId,scheduledUtc})=>({queueId,state,postId:postId||null,scheduledUtc:scheduledUtc||null})),approvalCount:r.data.approvals.length,approvedJobs:r.data.approvals.map(({plan,approval})=>({queueId:plan.queueId,title:plan.title,approvalDigest:approval.approvalDigest,scheduledKst:approval.scheduledKst,scheduledUtc:approval.scheduledUtc,state:r.data.entries.find(e=>e.queueId===plan.queueId)?.state||"APPROVED"}))}:{initialized:false,locked:false,entries:[],approvalCount:0,approvedJobs:[]}}
 };
}
