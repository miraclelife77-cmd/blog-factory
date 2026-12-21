module.exports=async function(req,res){
 const [{get,put,list,del,BlobPreconditionFailedError},{createBlobLedger},{makeOperations},{readPrivateQueue},{makeOperatorHTTP},{probeStorage}]=await Promise.all([
  import('@vercel/blob'),import('../lib/blogger-bridge/blob-ledger.mjs'),import('../lib/blogger-bridge/operations.mjs'),import('../lib/blogger-bridge/queue.mjs'),import('../lib/blogger-bridge/operator-http.mjs'),import('../lib/blogger-bridge/storage-probe.mjs')
 ]);
 const readQueue=id=>readPrivateQueue(id,(path,opts)=>get(path,{...opts,useCache:false}));
 const ledger=await createBlobLedger({get,put});
 const listQueue=async()=>{
  const {blobs}=await list({prefix:'queue/',limit:50});
  const paths=blobs.filter(x=>/^queue\/[a-zA-Z0-9_-]{1,80}\.json$/.test(x.pathname)).sort((a,b)=>new Date(b.uploadedAt)-new Date(a.uploadedAt)).slice(0,20);
  const items=await Promise.allSettled(paths.map(async b=>{const q=await readQueue(b.pathname.slice(6,-5));return {id:q.id,title:q.title}}));
  return items.filter(x=>x.status==='fulfilled').map(x=>x.value)
 };
 // This route cannot connect to Google. It only prepares and records approvals.
 const operations=makeOperations({readQueue,ledger,connect:async()=>{throw Error('remote operations disabled in review interface')}});
 return makeOperatorHTTP({operations,listQueue,readQueue,probe:()=>probeStorage({get,put,del,isPrecondition:e=>e instanceof BlobPreconditionFailedError})})(req,res);
};
