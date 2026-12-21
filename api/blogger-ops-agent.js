module.exports=async function(req,res){
 const [{get,put,head},{createBlobLedger},{makeOperations},{readPrivateQueue},{linkedClient},{makeAgentHTTP}]=await Promise.all([
  import('@vercel/blob'),import('../lib/blogger-bridge/blob-ledger.mjs'),import('../lib/blogger-bridge/operations.mjs'),import('../lib/blogger-bridge/queue.mjs'),import('../lib/blogger-linked-client.mjs'),import('../lib/blogger-bridge/execution-http.mjs')
 ]);
 const readQueue=id=>readPrivateQueue(id,(path,opts)=>get(path,{...opts,useCache:false}));
 const ledger=await createBlobLedger({get,put,head});
 const operations=makeOperations({readQueue,ledger,connect:({posting})=>linkedClient({get,posting})});
 return makeAgentHTTP({operations})(req,res)
};
