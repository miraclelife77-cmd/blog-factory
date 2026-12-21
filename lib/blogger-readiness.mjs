import {timingSafeEqual} from 'node:crypto';
import {ORIGIN} from './blogger-oauth.mjs';
const exact=(a,b)=>{if(typeof a!=='string'||typeof b!=='string')return false;const x=Buffer.from(a),y=Buffer.from(b);return x.length===y.length&&timingSafeEqual(x,y)};
const formKey=req=>typeof req.body==='string'?new URLSearchParams(req.body).get('operator_key'):req.body?.operator_key;
function headers(res){res.setHeader('Cache-Control','no-store');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('X-Robots-Tag','noindex, nofollow');res.setHeader('Content-Security-Policy',"default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'");res.setHeader('Content-Type','text/html; charset=utf-8')}
function page(res,code,title,body){return res.status(code).send('<!doctype html><html lang="ko"><meta charset="UTF-8"><meta name="viewport" content="width=device-width"><title>'+title+'</title><style>body{font:16px system-ui,sans-serif;max-width:620px;margin:8vh auto;padding:22px;line-height:1.7}button,input{font:inherit;padding:.75em;max-width:100%}button{color:white;background:#12351f;border:0;border-radius:6px}label{display:block}</style><h1>'+title+'</h1>'+body+'</html>')}
export function makeReadinessHandler({env=process.env,connect}){
 return async(req,res)=>{
  headers(res);
  if(req.headers.host!==new URL(ORIGIN).host)return page(res,403,'접근 거부','<p>운영 도메인에서만 확인할 수 있습니다.</p>');
  if(env.BLOGGER_BRIDGE_CONNECTED!=='YES'||env.BLOGGER_CONNECT_ENABLED!=='NO'||typeof env.BLOGGER_CONNECT_ADMIN_KEY!=='string'||env.BLOGGER_CONNECT_ADMIN_KEY.length<32)return page(res,503,'검증 비활성','<p>연동 검증이 활성화되지 않았습니다.</p>');
  if(req.method==='GET'){res.setHeader('Referrer-Policy','same-origin');return page(res,200,'Blogger 읽기 전용 검증','<p>기존에 저장된 인증정보로 로그인 갱신 및 접근 확인을 실행합니다. 게시, 예약, 수정, 삭제는 실행하지 않습니다.</p><form method="post" action="/api/blogger-readiness"><label>관리자 확인 키<input name="operator_key" type="password" autocomplete="off" required></label><button type="submit">읽기 전용 검증 실행</button></form>')}
  if(req.method!=='POST')return page(res,405,'요청 거부','');
  if(req.headers.origin!==ORIGIN||!exact(formKey(req),env.BLOGGER_CONNECT_ADMIN_KEY))return page(res,403,'인증 거부','<p>관리자 확인에 실패했습니다.</p>');
  try{await connect();return page(res,200,'Blogger 재인증 성공','<p>저장된 갱신 토큰으로 로그인하고 지정 블로그 조회가 확인되었습니다. 신규 게시, 예약, 수정 및 삭제는 하지 않았습니다.</p>')}catch{return page(res,503,'Blogger 재인증 실패','<p>저장된 인증정보 또는 API 상태 확인이 필요합니다. 자동 재시도하거나 인증정보를 변경하지 않았습니다.</p>')}
 };
}
