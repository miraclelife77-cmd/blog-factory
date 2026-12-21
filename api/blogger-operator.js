module.exports=async function(req,res){
 const [{get,put,head,issueSignedToken,presignUrl,list,del,BlobPreconditionFailedError},{createBlobLedger},{makeOperations},{readPrivateQueue},{makeOperatorHTTP},{probeStorage},{linkedClient},{probeProtectedQueue}]=await Promise.all([
  import('@vercel/blob'),import('../lib/blogger-bridge/blob-ledger.mjs'),import('../lib/blogger-bridge/operations.mjs'),import('../lib/blogger-bridge/queue.mjs'),import('../lib/blogger-bridge/operator-http.mjs'),import('../lib/blogger-bridge/storage-probe.mjs'),import('../lib/blogger-linked-client.mjs'),import('../lib/blogger-bridge/execution-http.mjs')
 ]);
 const readQueue=id=>readPrivateQueue(id,(path,opts)=>get(path,{...opts,useCache:false}));
 let originToken=null,originPath=null,originUntil=0;
 const readOrigin=async path=>{
  if(typeof issueSignedToken!=='function'||typeof presignUrl!=='function')throw Error('ledger origin read SDK unavailable');
  if(!originToken||originPath!==path||originUntil<Date.now()+15_000){originUntil=Date.now()+120_000;originToken=await issueSignedToken({pathname:path,operations:['get'],validUntil:originUntil});originPath=path;}
  const {presignedUrl}=await presignUrl(originToken,{operation:'get',pathname:path,access:'private',validUntil:Math.min(originUntil,Date.now()+60_000),useCache:false});
  const r=await fetch(presignedUrl,{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(15000),headers:{'Accept-Encoding':'identity'}});
  return {statusCode:r.status,blob:{etag:r.headers.get('etag')},stream:r.body};
 };
 const ledger=await createBlobLedger({get,put,head,readOrigin});
 const listQueue=async()=>{
  const {blobs}=await list({prefix:'queue/',limit:50});
  const paths=blobs.filter(x=>/^queue\/[a-zA-Z0-9_-]{1,80}\.json$/.test(x.pathname)).sort((a,b)=>new Date(b.uploadedAt)-new Date(a.uploadedAt)).slice(0,20);
  const items=await Promise.allSettled(paths.map(async b=>{const q=await readQueue(b.pathname.slice(6,-5));return {id:q.id,title:q.title}}));
  return items.filter(x=>x.status==='fulfilled').map(x=>x.value)
 };
 // Writes remain disabled unless the exact one-time test approval is explicitly enabled.
 const operations=makeOperations({readQueue,ledger,connect:({posting})=>linkedClient({get,posting})});
 return makeOperatorHTTP({operations,listQueue,readQueue,queueProbe:key=>probeProtectedQueue(key),probe:()=>probeStorage({get,put,del,isPrecondition:e=>e instanceof BlobPreconditionFailedError})})(req,res);
};
