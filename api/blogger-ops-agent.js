module.exports=async function(req,res){
 const [{get,put,head,issueSignedToken,presignUrl},{createBlobLedger},{makeOperations},{readPrivateQueue},{linkedClient},{makeAgentHTTP}]=await Promise.all([
  import('@vercel/blob'),import('../lib/blogger-bridge/blob-ledger.mjs'),import('../lib/blogger-bridge/operations.mjs'),import('../lib/blogger-bridge/queue.mjs'),import('../lib/blogger-linked-client.mjs'),import('../lib/blogger-bridge/execution-http.mjs')
 ]);
 const readQueue=id=>readPrivateQueue(id,(path,opts)=>get(path,{...opts,useCache:false}));
 const readOrigin=async path=>{
  if(typeof issueSignedToken!=='function'||typeof presignUrl!=='function')throw Error('ledger origin read SDK unavailable');
  const validUntil=Date.now()+60_000,token=await issueSignedToken({pathname:path,operations:['get'],validUntil});
  const {presignedUrl}=await presignUrl(token,{operation:'get',pathname:path,access:'private',validUntil,useCache:false});
  const r=await fetch(presignedUrl,{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(15000),headers:{'Accept-Encoding':'identity'}});
  return {statusCode:r.status,blob:{etag:r.headers.get('etag')},stream:r.body};
 };
 const ledger=await createBlobLedger({get,put,head,readOrigin});
 const operations=makeOperations({readQueue,ledger,connect:({posting})=>linkedClient({get,posting})});
 return makeAgentHTTP({operations})(req,res)
};
