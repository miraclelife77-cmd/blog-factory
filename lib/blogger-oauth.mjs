import {randomBytes,createHash,createHmac,timingSafeEqual,createCipheriv,createDecipheriv} from 'node:crypto';
export const ORIGIN='https://blog-factory-omega.vercel.app';
export const CALLBACK=ORIGIN+'/api/blogger-oauth-callback';
export const BLOG_ID='5602151363863549174';
export const SCOPE='https://www.googleapis.com/auth/blogger';
export const TOKEN_PATH='blogger-auth-v02/token.sealed.json';
const COOKIE='__Host-bf_blogger_state';
const must=(c,m)=>{if(!c)throw Error(m)};
const b64=b=>Buffer.from(b).toString('base64url');
const same=(a,b)=>{const x=Buffer.from(String(a)),y=Buffer.from(String(b));return x.length===y.length&&timingSafeEqual(x,y)};
const enc=(s)=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const keyOf=v=>{must(typeof v==='string'&&/^[a-f0-9]{64}$/i.test(v),'encryption key missing');return Buffer.from(v,'hex')};
export function seal(obj,key,context){const iv=randomBytes(12);const c=createCipheriv('aes-256-gcm',keyOf(key),iv);c.setAAD(Buffer.from(context));const data=Buffer.concat([c.update(JSON.stringify(obj)),c.final()]);return b64(Buffer.concat([iv,c.getAuthTag(),data]));}
export function unseal(value,key,context){must(typeof value==='string'&&value.length<=16000,'invalid sealed data');const data=Buffer.from(value,'base64url');must(data.length>=29,'invalid sealed data');const d=createDecipheriv('aes-256-gcm',keyOf(key),data.subarray(0,12));d.setAAD(Buffer.from(context));d.setAuthTag(data.subarray(12,28));return JSON.parse(Buffer.concat([d.update(data.subarray(28)),d.final()]).toString('utf8'));}
function config(env){must(env.BLOGGER_CONNECT_ENABLED==='YES','disabled');must(typeof env.BLOGGER_CONNECT_ADMIN_KEY==='string'&&env.BLOGGER_CONNECT_ADMIN_KEY.length>=32,'operator key missing');keyOf(env.BLOGGER_TOKEN_ENCRYPTION_KEY);must(env.GOOGLE_BLOGGER_CLIENT_ID&&env.GOOGLE_BLOGGER_CLIENT_SECRET,'client credentials missing');return {clientId:env.GOOGLE_BLOGGER_CLIENT_ID,clientSecret:env.GOOGLE_BLOGGER_CLIENT_SECRET,adminKey:env.BLOGGER_CONNECT_ADMIN_KEY,key:env.BLOGGER_TOKEN_ENCRYPTION_KEY};}
function head(res){res.setHeader('Cache-Control','no-store');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Content-Security-Policy',"default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'");res.setHeader('Content-Type','text/html; charset=utf-8');}
function html(res,status,title,body){return res.status(status).send('<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>'+enc(title)+'</title><style>body{font:16px system-ui,sans-serif;max-width:640px;margin:8vh auto;padding:24px;line-height:1.65}input,button{padding:12px;margin:8px 0;font:inherit;max-width:100%}button{background:#174a8b;color:white;border:0;border-radius:5px}label{display:block}</style><h1>'+enc(title)+'</h1>'+body+'</html>');}
const cookieValue=req=>String(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(COOKIE+'='))?.slice(COOKIE.length+1);
const setCookie=(res,value,maxAge)=>res.setHeader('Set-Cookie',COOKIE+'='+value+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age='+maxAge);
const query=req=>req.query||{};
function field(req,name){if(req.body&&typeof req.body==='object'&&!Array.isArray(req.body))return req.body[name];if(typeof req.body==='string')return new URLSearchParams(req.body).get(name);return null;}
export function authorization(cfg,now=Date.now()){
 const state=b64(randomBytes(32)),verifier=b64(randomBytes(48)),challenge=b64(createHash('sha256').update(verifier).digest());
 const cookie=seal({state,verifier,expires:now+10*60*1000},cfg.key,'blogger-oauth-state-v2');
 const url=new URL('https://accounts.google.com/o/oauth2/v2/auth');
 url.search=new URLSearchParams({client_id:cfg.clientId,redirect_uri:CALLBACK,response_type:'code',scope:SCOPE,access_type:'offline',prompt:'consent',state,code_challenge:challenge,code_challenge_method:'S256'}).toString();
 return {url:url.href,cookie,state,challenge};
}
export function verifyState(cfg,cookie,state,now=Date.now()){const value=unseal(cookie,cfg.key,'blogger-oauth-state-v2');must(typeof state==='string'&&same(value.state,state)&&value.expires>=now,'state mismatch or expired');return value.verifier;}
export async function exchangeAndValidate(cfg,{code,verifier,fetchImpl=fetch}){
 must(typeof code==='string'&&code.length>0&&code.length<3000,'invalid authorization code');
 const response=await fetchImpl('https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({client_id:cfg.clientId,client_secret:cfg.clientSecret,code,code_verifier:verifier,redirect_uri:CALLBACK,grant_type:'authorization_code'}),redirect:'error',signal:AbortSignal.timeout(15000)});
 must(response.ok,'token exchange failed');const tok=await response.json();
 must(typeof tok.access_token==='string'&&tok.access_token&&typeof tok.refresh_token==='string'&&tok.refresh_token,'missing offline credential');
 must(typeof tok.scope==='string'&&tok.scope.split(/\s+/).length===1&&tok.scope===SCOPE,'unexpected OAuth scope');
 const auth={Authorization:'Bearer '+tok.access_token};
 const root='https://www.googleapis.com/blogger/v3/blogs/'+BLOG_ID;
 const br=await fetchImpl(root,{headers:auth,redirect:'error',signal:AbortSignal.timeout(15000)});must(br.ok,'blog lookup failed');
 const blog=await br.json();must(String(blog.id)===BLOG_ID&&new URL(blog.url).hostname==='neo-life-lab.blogspot.com','wrong target blog');
 const posts=await fetchImpl(root+'/posts?view=ADMIN&maxResults=1&fetchBodies=false',{headers:auth,redirect:'error',signal:AbortSignal.timeout(15000)});must(posts.ok,'admin view failed');
 return {refreshToken:tok.refresh_token,blogId:BLOG_ID,scopes:[SCOPE],createdAt:new Date().toISOString()};
}
export function makeHandler({env=process.env,storage,fetchImpl=fetch,clock=Date.now}){
 return async(req,res)=>{
  head(res);
  let cfg;try{cfg=config(env)}catch{return html(res,503,'연결 준비 중','<p>관리자 보안 설정이 완료될 때까지 연결 기능이 잠겨 있습니다.</p>');}
  // The callback is permitted ONLY on the verified production origin. No preview use.
  if(req.headers.host!==new URL(ORIGIN).host)return html(res,403,'연결 거부','<p>등록한 운영 도메인에서만 사용할 수 있습니다.</p>');
  if(req.method==='GET'&&!query(req).code&&!query(req).state&&!query(req).error){
    // Same-origin form POST must send its actual Origin; no-referrer would serialize it as null.
    // Cross-origin referrers remain suppressed; callbacks with OAuth codes keep no-referrer.
    res.setHeader('Referrer-Policy','same-origin');
    return html(res,200,'Blogger 계정 연결','<p>네오 라이프랩 전용 인증 설정입니다. 이 단계에서는 글 작성·발행·예약을 실행하지 않습니다.</p><form method="post" action="/api/blogger-oauth-callback"><label for="key">일회성 설정 관리자 키</label><input type="password" id="key" name="setup_key" autocomplete="off" required><button type="submit">Google 계정 연결</button></form>');
  }
  if(req.method==='POST'){
   if(req.headers.origin!==ORIGIN||!same(field(req,'setup_key')||'',cfg.adminKey))return html(res,403,'연결 거부','<p>관리자 인증에 실패했습니다.</p>');
   try{if(await storage.exists())return html(res,409,'이미 연결됨','<p>기존 자격증명을 자동 덮어쓰지 않습니다. 별도 복구 절차가 필요합니다.</p>');const a=authorization(cfg,clock());setCookie(res,a.cookie,600);return html(res,200,'Google 인증으로 이동','<p>관리자 확인이 완료되었습니다. Google에서 Blogger 관리 권한을 직접 확인합니다. 이 단계에서는 게시하지 않습니다.</p><p><a rel="noreferrer" href="'+enc(a.url)+'">Google 계정 인증 계속</a></p>');}catch{return html(res,503,'연결 보류','<p>저장소 확인 실패. 자동 재시도하지 않습니다.</p>');}
  }
  if(req.method!=='GET')return html(res,405,'허용하지 않는 요청','');
  try{
   const cookie=cookieValue(req);
   setCookie(res,'',0);
   if(query(req).error)throw Error('Google consent not completed');
   const verifier=verifyState(cfg,cookie,query(req).state,clock());
   must(!(await storage.exists()),'existing credential; no overwrite');
   const token=await exchangeAndValidate(cfg,{code:query(req).code,verifier,fetchImpl});
   const ciphertext=seal(token,cfg.key,'blogger-offline-token-v2:'+BLOG_ID);
   await storage.writeOnce({schema:'blogger-token/v2',blogId:BLOG_ID,ciphertext});
   return html(res,200,'Blogger 연결 확인 완료','<p>지정한 블로그의 읽기 권한과 관리자 조회가 확인되었으며, 오프라인 자격증명이 암호화 저장되었습니다. 게시 및 예약은 실행하지 않았습니다.</p>');
  }catch{return html(res,400,'연결 확인 실패','<p>OAuth 또는 저장소 검증에 실패했습니다. 자동 재시도·게시 없이 중단합니다. 기존 연결 상태를 확인하세요.</p>');}
 };
}
export function readSealedToken(record,key){must(record?.schema==='blogger-token/v2'&&record.blogId===BLOG_ID,'unexpected token record');const t=unseal(record.ciphertext,key,'blogger-offline-token-v2:'+BLOG_ID);must(t.blogId===BLOG_ID&&Array.isArray(t.scopes)&&t.scopes.length===1&&t.scopes[0]===SCOPE&&typeof t.refreshToken==='string'&&t.refreshToken,'invalid token');return t.refreshToken;}
