import {get,put} from '@vercel/blob';
import {makeHandler,TOKEN_PATH} from '../lib/blogger-oauth.mjs';
// Separate private path: existing BLOG FACTORY queue can access only queue/ or queue-assets/.
const storage={
 async exists(){const r=await get(TOKEN_PATH,{access:'private'});if(!r)return false;if(r.statusCode===200)return true;if(r.statusCode===404)return false;throw Error('token store status unknown');},
 async writeOnce(record){await put(TOKEN_PATH,JSON.stringify(record),{access:'private',addRandomSuffix:false,allowOverwrite:false,contentType:'application/json'});}
};
export default makeHandler({storage});
