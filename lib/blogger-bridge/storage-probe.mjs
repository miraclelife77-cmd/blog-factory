import {randomUUID} from 'node:crypto';
import {must} from './core.mjs';
// A new isolated object only. TTL ensures cleanup even if a failure interrupts the test.
export async function probeStorage({get,put,del,isPrecondition}){
 const path='blogger-ops-probe/'+randomUUID()+'.json',options={access:'private',contentType:'application/json',addRandomSuffix:false,ttlDays:1};
 async function read(){const r=await get(path,{access:'private',useCache:false});must(r?.statusCode===200&&r.blob?.etag,'read failed');return {value:await new Response(r.stream).text(),etag:r.blob.etag}}
 const a=await put(path,'{"version":1}',{...options,allowOverwrite:false});
 must(a.etag,'create ETag missing');
 let collision=false;try{await put(path,'{"unexpected":true}',{...options,allowOverwrite:false})}catch{collision=true}
 must(collision,'duplicate creation not blocked');
 const first=await read();must(first.value==='{"version":1}'&&first.etag===a.etag,'initial consistent read failed');
 const b=await put(path,'{"version":2}',{...options,allowOverwrite:true,ifMatch:first.etag});
 must(b.etag&&b.etag!==first.etag,'write ETag did not change');
 let rejected=false;try{await put(path,'{"unexpected":true}',{...options,allowOverwrite:true,ifMatch:first.etag})}catch(e){rejected=isPrecondition(e)}
 must(rejected,'stale ETag was not explicitly rejected');
 const last=await read();must(last.value==='{"version":2}'&&last.etag===b.etag,'latest consistent read failed');
 await del(path,{ifMatch:last.etag});
 return {created:true,duplicateBlocked:true,staleWriteBlocked:true,consistentRead:true,cleanupRequested:true}
}
