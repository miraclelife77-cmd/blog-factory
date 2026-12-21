import {readSealedToken,TOKEN_PATH} from './blogger-oauth.mjs';
import {BloggerClient} from './blogger-bridge/api.mjs';
// Server runtime only. Called by future authenticated publish executor, not exported as an HTTP route.
export async function linkedClient({get,env=process.env,fetchImpl=fetch,posting=false}={}){
 if(env.BLOGGER_BRIDGE_CONNECTED!=='YES')throw Error('integration disabled');
 if(posting&&env.BLOGGER_BRIDGE_LIVE!=='YES')throw Error('publishing disabled');
 const r=await get(TOKEN_PATH,{access:'private'});if(!r||r.statusCode!==200)throw Error('OAuth not connected');
 const refresh_token=readSealedToken(JSON.parse(await new Response(r.stream).text()),env.BLOGGER_TOKEN_ENCRYPTION_KEY);
 const c=new BloggerClient({fetchImpl,enabled:true,credentials:{client_id:env.GOOGLE_BLOGGER_CLIENT_ID,client_secret:env.GOOGLE_BLOGGER_CLIENT_SECRET,refresh_token}});
 await c.checkBlog();
 // Reader wrapper has no mutation method unless separately enabled and requested server-side.
 if(!posting)return Object.freeze({checkBlog:()=>c.checkBlog(),findTitleCollision:t=>c.findTitleCollision(t),get:id=>c.get(id)});
 return c;
}
