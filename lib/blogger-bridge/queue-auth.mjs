import {timingSafeEqual} from 'node:crypto';
export const QUEUE_ORIGINS=new Set(['https://miraclelife77-cmd.github.io','https://blog-factory-omega.vercel.app']);
const matches=(a,b)=>{if(typeof a!=='string'||typeof b!=='string'||b.length<32)return false;const x=Buffer.from(a),y=Buffer.from(b);return x.length===y.length&&timingSafeEqual(x,y)};
export const validId=s=>typeof s==='string'&&/^[a-zA-Z0-9_-]{1,80}$/.test(s);
export const validAsset=s=>typeof s==='string'&&/^queue-assets\/[a-zA-Z0-9_-]{1,80}\/(?:00-thumbnail|0[1-3]-body)\.(?:png|jpg|webp)$/.test(s);
export function allowedImageMime(s){return ['image/png','image/jpeg','image/webp'].includes(s)}
export function queueAccess(req,env){
 if(req.headers.origin&&!QUEUE_ORIGINS.has(req.headers.origin))return 403;
 if(req.method==='OPTIONS')return 204;
 if(env.BLOG_FACTORY_QUEUE_AUTH!=='YES')return 0;
 if(typeof env.BLOGGER_OPERATOR_KEY!=='string'||env.BLOGGER_OPERATOR_KEY.length<32)return 503;
 const key=req.headers['x-blog-factory-queue-key'];
 return matches(key,env.BLOGGER_OPERATOR_KEY)?0:401;
}
export function safeQueueHeaders(req,res){
 const origin=req.headers.origin;
 if(QUEUE_ORIGINS.has(origin))res.setHeader('Access-Control-Allow-Origin',origin);
 res.setHeader('Vary','Origin');
 res.setHeader('Access-Control-Allow-Methods','GET, POST, OPTIONS');
 res.setHeader('Access-Control-Allow-Headers','Content-Type, X-Blog-Factory-Queue-Key');
 res.setHeader('Cache-Control','no-store');
 res.setHeader('X-Content-Type-Options','nosniff');
 res.setHeader('X-Robots-Tag','noindex, nofollow');
}
