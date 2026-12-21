// BLOG FACTORY's package is CommonJS. Keep the OAuth ESM module behind native
// dynamic import; Vercel's CJS loader cannot require an .mjs module.
module.exports = async function bloggerOAuthCallback(req,res) {
  const [{get,put},{makeHandler,TOKEN_PATH}] = await Promise.all([
    import('@vercel/blob'), import('../lib/blogger-oauth.mjs')
  ]);
  // Separate private path, outside the existing queue and asset endpoints.
  const storage={
    async exists(){const r=await get(TOKEN_PATH,{access:'private'});if(!r)return false;if(r.statusCode===200)return true;if(r.statusCode===404)return false;throw Error('token store status unknown');},
    async writeOnce(record){await put(TOKEN_PATH,JSON.stringify(record),{access:'private',addRandomSuffix:false,allowOverwrite:false,contentType:'application/json'});}
  };
  return makeHandler({storage})(req,res);
};
