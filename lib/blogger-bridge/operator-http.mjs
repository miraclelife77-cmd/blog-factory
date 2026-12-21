import {randomBytes,timingSafeEqual} from 'node:crypto';
const ORIGIN='https://blog-factory-omega.vercel.app';
const ROUTE='/api/blogger-operator';
function exact(a,b){if(typeof a!=='string'||typeof b!=='string')return false;const x=Buffer.from(a),y=Buffer.from(b);return x.length===y.length&&timingSafeEqual(x,y)}
const shell=nonce=>String.raw`<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>BLOG FACTORY · Blogger 승인</title><style>
*{box-sizing:border-box}body{font:16px/1.55 system-ui;color:#1b2924;background:#f4f6f4;margin:0}main{max-width:950px;margin:auto;padding:24px}header{display:flex;justify-content:space-between;align-items:center;gap:12px}h1{font-size:27px;margin:12px 0}h2{font-size:20px}a{color:#165e44}section{background:#fff;border:1px solid #dde5df;border-radius:12px;margin:16px 0;padding:20px}label{display:block;margin:12px 0 4px;font-weight:600}input:not([type=checkbox]),textarea,select{width:100%;border:1px solid #b8c9bf;border-radius:7px;padding:11px;font:inherit;background:white;color:#14231a}textarea{min-height:110px;resize:vertical}button{background:#16634a;color:white;border:0;border-radius:7px;padding:12px 16px;font:inherit;font-weight:600;cursor:pointer;margin:8px 5px 0 0}button.secondary{background:#e5eee8;color:#19432e}button:disabled{opacity:.5;cursor:default}small,.muted{color:#51665a}.notice{border-left:4px solid #b87923;padding:12px;background:#fff5df}.grid{display:grid;grid-template-columns:1fr 1fr;gap:16px}pre{white-space:pre-wrap;overflow-wrap:anywhere;background:#f4f6f4;padding:12px;border-radius:6px;font:inherit}#message{white-space:pre-wrap;color:#9a3c16;min-height:1.5em}[hidden]{display:none!important}@media(max-width:650px){.grid{grid-template-columns:1fr}main{padding:12px}header{display:block}}
</style></head><body><main><header><div><small>BLOG FACTORY / Blogger</small><h1>원고 검토 및 승인</h1></div><a href="/">기존 BLOG FACTORY</a></header>
<p class="notice">검토 모드 · 원고와 예약 시각의 승인 기록만 저장합니다. 실제 Blogger 게시·예약은 비활성화되어 있습니다.</p>
<section><h2>관리자 확인</h2><form id="login"><label for="key">운영자 키</label><input required type="password" id="key" autocomplete="off" minlength="32"><button>대기열 불러오기</button><button type="button" class="secondary" id="logout">화면 초기화</button></form><p id="status" class="muted"></p><button id="probe" class="secondary" hidden>격리 저장소 검증</button><p id="probeResult" class="muted"></p></section>
<p id="message" role="status" aria-live="polite"></p>
<section id="editor" hidden><h2>1. 원고 선택 및 Blogger 편집</h2><label for="queue">게시 대기열</label><select id="queue"></select><button class="secondary" id="load">선택 원고 보기</button><pre id="original"></pre>
<form id="reviewForm"><label for="title">Blogger 제목</label><input id="title" maxlength="250" required><label for="body">Blogger용 본문 (네이버 원문과 다르게 편집)</label><textarea id="body" maxlength="30000" rows="12" required></textarea><div class="grid"><div><label for="labels">라벨 (쉼표로 구분, 최대 10개)</label><input id="labels" required placeholder="예: 산업용 펌프, 유지보수"></div><div><label for="schedule">예약 시각 (한국 시간)</label><input id="schedule" type="datetime-local" required></div></div>
<label for="sources">검증한 출처 (한 줄에 제목 | HTTPS URL)</label><textarea id="sources" required></textarea><label for="reason">텍스트 전용 게시 사유</label><input required id="reason" maxlength="500" placeholder="공개 이미지 권리 미확인 등"><label><input type="checkbox" id="fact" required> 출처와 사실관계를 검토했습니다.</label><label><input type="checkbox" id="privacy" required> 민감정보 및 부적절한 내용이 없음을 확인했습니다.</label><button>승인 전 미리보기</button></form></section>
<section id="preview" hidden><h2>2. 최종 검토</h2><p id="summary"></p><h3 id="previewTitle"></h3><pre id="previewBody"></pre><p id="previewLabels"></p><p id="previewMedia"></p><p class="muted">위 HTML 원고와 예약 시각을 원본 그대로 승인 기록에 포함합니다. 공개 전 별도의 운영 활성화가 필요합니다.</p><label><input type="checkbox" id="confirm"> 이 내용과 예약 시각을 승인합니다.</label><button id="approve">승인 기록 저장</button><button class="secondary" id="cancel">다시 검토</button></section>
<section id="result" hidden><h2>승인 기록 결과</h2><pre id="receipt"></pre></section>
<script nonce="${nonce}">
'use strict';
const el=id=>document.getElementById(id);let key='',item=null,signed=null,busy=false;
const msg=t=>{el('message').textContent=t};
function resetReview(){signed=null;el('preview').hidden=true;el('confirm').checked=false;el('result').hidden=true;}
function run(fn){return async e=>{e?.preventDefault();if(busy)return;busy=true;document.querySelectorAll('button').forEach(b=>b.disabled=true);msg('처리 중…');try{await fn();msg('');}catch{msg('요청을 처리하지 못했습니다. 인증키, 필수 입력, 출처 URL, 예약 시각 및 중복 여부를 확인해 주세요. 불확실한 요청은 반복하지 마세요.');}finally{busy=false;document.querySelectorAll('button').forEach(b=>b.disabled=false);}}}
async function call(action,data={}){const r=await fetch(location.pathname,{method:'POST',credentials:'omit',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,key,...data})});if(!r.ok)throw Error('request failed');return await r.json()}
el('login').addEventListener('submit',run(async()=>{key=el('key').value;el('key').value='';const d=await call('list');el('queue').replaceChildren();for(const q of d.items){const opt=document.createElement('option');opt.value=q.id;opt.textContent=q.title+' ('+q.id+')';el('queue').append(opt)}el('status').textContent='대기열 '+d.items.length+'건 · 승인 '+d.status.approvalCount+'건'+(d.status.locked?' · 운영 잠김':'');el('editor').hidden=false;el('probe').hidden=false;item=null;resetReview();}));
el('probe').addEventListener('click',run(async()=>{const d=await call('probe',{confirmed:true});el('probeResult').textContent=d.staleWriteBlocked&&d.consistentRead&&d.duplicateBlocked?'격리 저장소 확인 완료: 중복 생성 및 오래된 ETag 차단, 최신 읽기 확인.':'검증 결과 확인 필요';}));
el('logout').addEventListener('click',()=>location.reload());
el('queue').addEventListener('change',()=>{item=null;el('original').textContent='';resetReview()});
el('load').addEventListener('click',run(async()=>{resetReview();item=(await call('item',{queueId:el('queue').value})).item;el('original').textContent=item.title+'\n\n'+item.content;el('title').value='';el('body').value='';el('labels').value='';el('schedule').value='';el('reason').value='';el('fact').checked=false;el('privacy').checked=false;el('sources').value=item.sources.filter(s=>s.title&&s.url).map(s=>s.title.replace(/\|/g,' ')+' | '+s.url).join('\n');}));
el('reviewForm').addEventListener('input',resetReview);
el('reviewForm').addEventListener('submit',run(async()=>{resetReview();if(!item||item.id!==el('queue').value)throw Error('select item first');const sources=el('sources').value.split('\n').filter(x=>x.trim()).map(line=>{const parts=line.split('|');if(parts.length!==2)throw Error('source');return {title:parts[0].trim(),url:parts[1].trim(),verified:true}});const variant={queueId:item.id,title:el('title').value,body:el('body').value,labels:el('labels').value.split(',').map(x=>x.trim()).filter(Boolean),sources,editorialReview:{factsVerified:el('fact').checked,sensitiveClaimsCleared:el('privacy').checked},media:{mode:'text-only',reason:el('reason').value}};signed=await call('review',{queueId:item.id,variant,scheduledKst:el('schedule').value+'+09:00'});el('summary').textContent='대상: '+signed.plan.blogUrl+' · 예약: '+signed.review.scheduledKst+' · 15분 이내 승인';el('previewTitle').textContent=signed.plan.title;el('previewBody').textContent=signed.plan.content;el('previewLabels').textContent='라벨: '+signed.plan.labels.join(', ');el('previewMedia').textContent='텍스트 전용: '+signed.plan.media.reason;el('preview').hidden=false;el('preview').scrollIntoView({behavior:'smooth'});}));
el('cancel').addEventListener('click',resetReview);
el('approve').addEventListener('click',run(async()=>{if(!signed||!el('confirm').checked)throw Error('approval required');const d=await call('approve',{...signed,confirmed:true});resetReview();el('receipt').textContent='승인 기록 저장 완료\n원고 ID: '+d.queueId+'\n예약(UTC): '+d.scheduledUtc+'\n실제 Blogger에는 아직 게시하지 않았습니다.';el('result').hidden=false;}));
</script></main></body></html>`;

export function makeOperatorHTTP({env=process.env,operations,listQueue,readQueue,probe}){
 return async(req,res)=>{
 const nonce=randomBytes(18).toString('base64');
 res.setHeader('Cache-Control','no-store');res.setHeader('Referrer-Policy','same-origin');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('X-Robots-Tag','noindex, nofollow');res.setHeader('Content-Security-Policy',`default-src 'none'; script-src 'nonce-${nonce}'; style-src 'unsafe-inline'; connect-src 'self'; form-action 'none'; frame-ancestors 'none'; base-uri 'none'`);
 const reply=(status,payload)=>res.status(status).json(payload);
 if(req.headers.host!==new URL(ORIGIN).host)return reply(403,{error:'origin not permitted'});
 if(req.method==='GET'){res.setHeader('Content-Type','text/html; charset=utf-8');return res.status(200).send(shell(nonce))}
 if(req.method!=='POST')return reply(405,{error:'method not permitted'});
 if(req.headers.origin!==ORIGIN||!String(req.headers['content-type']||'').startsWith('application/json'))return reply(403,{error:'origin not permitted'});
 if(env.BLOGGER_OPERATOR_UI!=='YES'||env.BLOGGER_BRIDGE_LIVE==='YES'||!env.BLOGGER_OPERATOR_KEY||env.BLOGGER_OPERATOR_KEY.length<32||!env.BLOGGER_APPROVAL_SIGNING_KEY||env.BLOGGER_APPROVAL_SIGNING_KEY.length<32||env.BLOGGER_OPERATOR_KEY===env.BLOGGER_APPROVAL_SIGNING_KEY)return reply(503,{error:'review interface not enabled'});
 let b=req.body;try{if(typeof b==='string')b=JSON.parse(b);if(!b||typeof b!=='object'||Buffer.byteLength(JSON.stringify(b))>200000)return reply(400,{error:'invalid body'})}catch{return reply(400,{error:'invalid body'})}
 if(!exact(b.key,env.BLOGGER_OPERATOR_KEY))return reply(403,{error:'authentication failed'});
 try{
  if(b.action==='probe'&&b.confirmed===true&&typeof probe==='function')return reply(200,await probe());
  if(b.action==='list')return reply(200,{items:await listQueue(),status:await operations.status()});
  if(b.action==='item'){const q=await readQueue(b.queueId);return reply(200,{item:{id:q.id,title:q.title,content:q.content,sources:q.sources}})}
  if(b.action==='review')return reply(200,await operations.review({key:b.key,queueId:b.queueId,variant:b.variant,scheduledKst:b.scheduledKst}));
  if(b.action==='approve')return reply(200,await operations.approveReview({key:b.key,plan:b.plan,review:b.review,signature:b.signature,confirmed:b.confirmed}));
  return reply(400,{error:'unknown or disabled action'});
 }catch{return reply(409,{error:'request could not be verified; do not retry uncertain approval automatically'})}
 }
}
