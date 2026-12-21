import {randomBytes,timingSafeEqual} from 'node:crypto';
import {dispatchApproved} from './execution-http.mjs';
const ORIGIN='https://blog-factory-omega.vercel.app';
const ROUTE='/api/blogger-operator';
function exact(a,b){if(typeof a!=='string'||typeof b!=='string')return false;const x=Buffer.from(a),y=Buffer.from(b);return x.length===y.length&&timingSafeEqual(x,y)}
const shell=nonce=>String.raw`<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>BLOG FACTORY · Blogger 승인</title><style>
*{box-sizing:border-box}body{font:16px/1.55 system-ui;color:#1b2924;background:#f4f6f4;margin:0}main{max-width:950px;margin:auto;padding:24px}header{display:flex;justify-content:space-between;align-items:center;gap:12px}h1{font-size:27px;margin:12px 0}h2{font-size:20px}a{color:#165e44}section{background:#fff;border:1px solid #dde5df;border-radius:12px;margin:16px 0;padding:20px}label{display:block;margin:12px 0 4px;font-weight:600}input:not([type=checkbox]),textarea,select{width:100%;border:1px solid #b8c9bf;border-radius:7px;padding:11px;font:inherit;background:white;color:#14231a}textarea{min-height:110px;resize:vertical}button{background:#16634a;color:white;border:0;border-radius:7px;padding:12px 16px;font:inherit;font-weight:600;cursor:pointer;margin:8px 5px 0 0}button.secondary{background:#e5eee8;color:#19432e}button:disabled{opacity:.5;cursor:default}small,.muted{color:#51665a}.notice{border-left:4px solid #b87923;padding:12px;background:#fff5df}.grid{display:grid;grid-template-columns:1fr 1fr;gap:16px}pre{white-space:pre-wrap;overflow-wrap:anywhere;background:#f4f6f4;padding:12px;border-radius:6px;font:inherit}#message{white-space:pre-wrap;color:#9a3c16;min-height:1.5em}[hidden]{display:none!important}@media(max-width:650px){.grid{grid-template-columns:1fr}main{padding:12px}header{display:block}}
</style></head><body><main><header><div><small>BLOG FACTORY / Blogger</small><h1>원고 검토 및 승인</h1></div><a href="/">기존 BLOG FACTORY</a></header>
<p class="notice">원고와 예약 시각은 따로 승인합니다. 실제 Blogger 초안·예약 실행은 별도 활성화된 단일 테스트 원고만 가능합니다.</p>
<section><h2>관리자 확인</h2><form id="login"><label for="key">운영자 키</label><input required type="password" id="key" autocomplete="off" minlength="32"><button>대기열 불러오기</button><button type="button" class="secondary" id="logout">화면 초기화</button></form><p id="status" class="muted"></p><button id="probe" class="secondary" hidden>격리 저장소 검증</button><p id="probeResult" class="muted"></p><button id="queueProbe" class="secondary" hidden>대기열 접근 보안 검증</button><p id="queueProbeResult" class="muted"></p></section>
<p id="message" role="status" aria-live="polite"></p>
<section id="editor" hidden><h2>1. 원고 선택 및 Blogger 편집</h2><label for="queue">게시 대기열</label><select id="queue"></select><button class="secondary" id="load">선택 원고 보기</button><pre id="original"></pre>
<form id="reviewForm"><label for="title">Blogger 제목</label><input id="title" maxlength="250" required><label for="body">Blogger용 본문 (네이버 원문과 다르게 편집)</label><textarea id="body" maxlength="30000" rows="12" required></textarea><div class="grid"><div><label for="labels">라벨 (쉼표로 구분, 최대 10개)</label><input id="labels" required placeholder="예: 산업용 펌프, 유지보수"></div><div><label for="schedule">예약 시각 (한국 시간)</label><input id="schedule" type="datetime-local" required></div></div>
<label for="sources">검증한 출처 (한 줄에 제목 | HTTPS URL)</label><textarea id="sources" required></textarea><label for="mediaMode">이미지 사용 방식</label><select id="mediaMode"><option value="text-only">텍스트 전용</option><option value="approved-public">공개 승인 이미지 1~4장</option></select><div id="textMedia"><label for="reason">텍스트 전용 게시 사유</label><input required id="reason" maxlength="500" placeholder="공개 이미지 권리 미확인 등"></div><div id="publicMedia" hidden><label for="mediaRows">공개 이미지 (한 줄에 안정적인 HTTPS URL | 이미지 설명(alt) | 생성/출처 유형 | 사용권 근거)</label><textarea id="mediaRows" maxlength="8000" placeholder="https://... | 펌프 설치 구조 예시 | 직접 제작 AI 일러스트 | 공개 사용 승인"></textarea><label><input type="checkbox" id="mediaRights"> 각 이미지는 공개용으로 승인되었으며 출처·사용권을 확인했습니다.</label><p class="muted">비공개 대기열 이미지, 임시 서명 URL과 인증 정보가 포함된 URL은 사용할 수 없습니다. 첫 이미지는 대표 이미지, 나머지는 본문에 배치합니다.</p></div><label><input type="checkbox" id="fact" required> 출처와 사실관계를 검토했습니다.</label><label><input type="checkbox" id="privacy" required> 민감정보 및 부적절한 내용이 없음을 확인했습니다.</label><button>승인 전 미리보기</button></form></section>
<section id="preview" hidden><h2>2. 최종 검토</h2><p id="summary"></p><h3 id="previewTitle"></h3><pre id="previewBody"></pre><p id="previewLabels"></p><p id="previewMedia"></p><p class="muted">위 HTML 원고와 예약 시각을 원본 그대로 승인 기록에 포함합니다. 공개 전 별도의 운영 활성화가 필요합니다.</p><label><input type="checkbox" id="confirm"> 이 내용과 예약 시각을 승인합니다.</label><button id="approve">승인 기록 저장</button><button class="secondary" id="cancel">다시 검토</button></section>
<section id="jobs" hidden><h2>3. 승인된 원고 실행 및 결과</h2><p id="liveStatus" class="muted"></p><button class="secondary" id="refreshJobs">기록 새로고침</button><div id="jobList"></div></section><section id="result" hidden><h2>승인 기록 결과</h2><pre id="receipt"></pre></section>
<script nonce="${nonce}">
'use strict';
const el=id=>document.getElementById(id);let key='',item=null,signed=null,busy=false;
const msg=t=>{el('message').textContent=t};
function resetReview(){signed=null;el('preview').hidden=true;el('confirm').checked=false;el('result').hidden=true;}
function run(fn){return async e=>{e?.preventDefault();if(busy)return;busy=true;document.querySelectorAll('button').forEach(b=>b.disabled=true);msg('처리 중…');try{await fn();msg('');}catch{msg('요청을 처리하지 못했습니다. 인증키, 필수 입력, 출처 URL, 예약 시각 및 중복 여부를 확인해 주세요. 불확실한 요청은 반복하지 마세요.');}finally{busy=false;document.querySelectorAll('button').forEach(b=>b.disabled=false);}}}
async function call(action,data={}){const r=await fetch(location.pathname,{method:'POST',credentials:'omit',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,key,...data})});if(!r.ok)throw Error('request failed');return await r.json()}
el('login').addEventListener('submit',run(async()=>{key=el('key').value;el('key').value='';const d=await call('list');el('queue').replaceChildren();for(const q of d.items){const opt=document.createElement('option');opt.value=q.id;opt.textContent=q.title+' ('+q.id+')';el('queue').append(opt)}el('status').textContent='대기열 '+d.items.length+'건 · 승인 '+d.status.approvalCount+'건'+(d.status.locked?' · 운영 잠김':'');el('editor').hidden=false;el('probe').hidden=false;el('queueProbe').hidden=false;item=null;resetReview();renderJobs(d.status,d.execution);}));
el('probe').addEventListener('click',run(async()=>{const d=await call('probe',{confirmed:true});el('probeResult').textContent=d.staleWriteBlocked&&d.consistentRead&&d.duplicateBlocked?'격리 저장소 확인 완료: 중복 생성 및 오래된 ETag 차단, 최신 읽기 확인.':'검증 결과 확인 필요';}));
el('queueProbe').addEventListener('click',run(async()=>{const d=await call('queue-probe');el('queueProbeResult').textContent='익명 접근 거부 · 인증 조회 '+d.items+'건 · '+(d.imageVerified?'이미지 조회 성공':'검증 가능한 이미지 없음');}));
function addJobButton(card,label,action,job){
 const button=document.createElement('button');button.textContent=label;
 button.addEventListener('click',run(async()=>{
 const b={queueId:job.queueId,approvalDigest:job.approvalDigest,confirmed:true};
 if(action!=='verify'&&!window.confirm(label+' — '+job.title+' / '+job.scheduledKst+' / 정확히 이 원고만 실행하시겠습니까?'))return;
 const result=await call(action,b);el('receipt').textContent=JSON.stringify(result,null,2);el('result').hidden=false;await refreshJobs();
 }));card.append(button);
}
function renderJobs(status,execution){
 el('jobs').hidden=false;el('liveStatus').textContent=(execution?.enabled?'단일 원고 실제 실행 활성화':'실제 실행 잠김')+(status.locked?' · 기록 잠금 상태: 추가 실행 금지':'');
 const list=el('jobList');list.replaceChildren();
 for(const job of status.approvedJobs||[]){
 const card=document.createElement('section'),heading=document.createElement('h3'),info=document.createElement('pre');
 heading.textContent=job.title;info.textContent='원고 ID: '+job.queueId+'\n예약: '+job.scheduledKst+'\n승인 식별값: '+job.approvalDigest+'\n상태: '+job.state;card.append(heading,info);
 const selected=execution?.enabled&&execution.queueId===job.queueId&&execution.approvalDigest===job.approvalDigest&&!status.locked;
 if(selected&&job.state==='APPROVED')addJobButton(card,'Blogger 초안 생성','draft',job);
 if(selected&&job.state==='DRAFT_CONFIRMED')addJobButton(card,'Blogger 예약 실행','reserve',job);
 if(!status.locked&&job.state!=='APPROVED')addJobButton(card,'Blogger 결과 조회','verify',job);
 list.append(card);
 }
}
async function refreshJobs(){const d=await call('status');renderJobs(d.status,d.execution)}
el('refreshJobs').addEventListener('click',run(refreshJobs));
el('logout').addEventListener('click',()=>location.reload());
el('queue').addEventListener('change',()=>{item=null;el('original').textContent='';resetReview()});
el('load').addEventListener('click',run(async()=>{resetReview();item=(await call('item',{queueId:el('queue').value})).item;el('original').textContent=item.title+'\n\n'+item.content;el('title').value='';el('body').value='';el('labels').value='';el('schedule').value='';el('reason').value='';el('mediaMode').value='text-only';el('mediaRows').value='';el('mediaRights').checked=false;syncMedia();el('fact').checked=false;el('privacy').checked=false;el('sources').value=item.sources.filter(s=>s.title&&s.url).map(s=>s.title.replace(/\|/g,' ')+' | '+s.url).join('\n');}));
function syncMedia(){const isPublic=el('mediaMode').value==='approved-public';el('textMedia').hidden=isPublic;el('reason').required=!isPublic;el('publicMedia').hidden=!isPublic;el('mediaRows').required=isPublic;el('mediaRights').required=isPublic;}
el('mediaMode').addEventListener('change',syncMedia);
el('reviewForm').addEventListener('input',resetReview);
el('reviewForm').addEventListener('submit',run(async()=>{resetReview();if(!item||item.id!==el('queue').value)throw Error('select item first');const sources=el('sources').value.split('\n').filter(x=>x.trim()).map(line=>{const parts=line.split('|');if(parts.length!==2)throw Error('source');return {title:parts[0].trim(),url:parts[1].trim(),verified:true}});const mode=el('mediaMode').value;let media={mode:'text-only',reason:el('reason').value};if(mode==='approved-public'){const images=el('mediaRows').value.split('\n').filter(x=>x.trim()).map(line=>{const p=line.split('|').map(x=>x.trim());if(p.length!==4||p.some(x=>!x))throw Error('media metadata');return {url:p[0],alt:p[1],sourceType:p[2],rightsEvidence:p[3],publicApproved:el('mediaRights').checked}});media={mode,images}};const variant={queueId:item.id,title:el('title').value,body:el('body').value,labels:el('labels').value.split(',').map(x=>x.trim()).filter(Boolean),sources,editorialReview:{factsVerified:el('fact').checked,sensitiveClaimsCleared:el('privacy').checked},media};signed=await call('review',{queueId:item.id,variant,scheduledKst:el('schedule').value+'+09:00'});el('summary').textContent='대상: '+signed.plan.blogUrl+' · 예약: '+signed.review.scheduledKst+' · 15분 이내 승인';el('previewTitle').textContent=signed.plan.title;el('previewBody').textContent=signed.plan.content;el('previewLabels').textContent='라벨: '+signed.plan.labels.join(', ');el('previewMedia').textContent=signed.plan.media.mode==='text-only'?'텍스트 전용: '+signed.plan.media.reason:'공개 승인 이미지 '+signed.plan.media.images.length+'장\n'+signed.plan.media.images.map(i=>[i.alt,i.sourceType,i.rightsEvidence,i.url].join(' · ')).join('\n');el('preview').hidden=false;el('preview').scrollIntoView({behavior:'smooth'});}));
el('cancel').addEventListener('click',resetReview);
el('approve').addEventListener('click',run(async()=>{if(!signed||!el('confirm').checked)throw Error('approval required');const d=await call('approve',{...signed,confirmed:true});resetReview();el('receipt').textContent='승인 기록 저장 완료\n원고 ID: '+d.queueId+'\n승인 식별값: '+d.approvalDigest+'\n예약(UTC): '+d.scheduledUtc+'\n실제 Blogger에는 아직 게시하지 않았습니다.';el('result').hidden=false;await refreshJobs();}));
</script></main></body></html>`;

export function makeOperatorHTTP({env=process.env,operations,listQueue,readQueue,probe,queueProbe}){
 return async(req,res)=>{
 const nonce=randomBytes(18).toString('base64');
 res.setHeader('Cache-Control','no-store');res.setHeader('Referrer-Policy','same-origin');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('X-Robots-Tag','noindex, nofollow');res.setHeader('Content-Security-Policy',`default-src 'none'; script-src 'nonce-${nonce}'; style-src 'unsafe-inline'; connect-src 'self'; form-action 'none'; frame-ancestors 'none'; base-uri 'none'`);
 const reply=(status,payload)=>res.status(status).json(payload);
 if(req.headers.host!==new URL(ORIGIN).host)return reply(403,{error:'origin not permitted'});
 if(req.method==='GET'){res.setHeader('Content-Type','text/html; charset=utf-8');return res.status(200).send(shell(nonce))}
 if(req.method!=='POST')return reply(405,{error:'method not permitted'});
 if(req.headers.origin!==ORIGIN||!String(req.headers['content-type']||'').startsWith('application/json'))return reply(403,{error:'origin not permitted'});
 if(env.BLOGGER_OPERATOR_UI!=='YES'||!env.BLOGGER_OPERATOR_KEY||env.BLOGGER_OPERATOR_KEY.length<32||!env.BLOGGER_APPROVAL_SIGNING_KEY||env.BLOGGER_APPROVAL_SIGNING_KEY.length<32||env.BLOGGER_OPERATOR_KEY===env.BLOGGER_APPROVAL_SIGNING_KEY)return reply(503,{error:'review interface not enabled'});
 let b=req.body;try{if(typeof b==='string')b=JSON.parse(b);if(!b||typeof b!=='object'||Buffer.byteLength(JSON.stringify(b))>200000)return reply(400,{error:'invalid body'})}catch{return reply(400,{error:'invalid body'})}
 if(!exact(b.key,env.BLOGGER_OPERATOR_KEY))return reply(403,{error:'authentication failed'});
 try{
  if(b.action==='probe'&&b.confirmed===true&&typeof probe==='function')return reply(200,await probe());
  const execution={enabled:env.BLOGGER_BRIDGE_CONNECTED==='YES'&&env.BLOGGER_BRIDGE_LIVE==='YES'&&env.BLOG_FACTORY_QUEUE_AUTH==='YES'&&!!env.BLOGGER_TEST_QUEUE_ID&&!!env.BLOGGER_TEST_APPROVAL_DIGEST,queueId:env.BLOGGER_TEST_QUEUE_ID||null,approvalDigest:env.BLOGGER_TEST_APPROVAL_DIGEST||null};
  if(b.action==='queue-probe'&&typeof queueProbe==='function')return reply(200,await queueProbe(b.key));
  if(b.action==='list')return reply(200,{items:await listQueue(),status:await operations.status(),execution});
  if(b.action==='status'){
   const status=await operations.status();
   // Read-only test diagnostic, only for the one configured approved record before creation.
   const job=status.approvedJobs?.find(j=>j.queueId===execution.queueId&&j.approvalDigest===execution.approvalDigest&&['APPROVED','DRAFT_CONFIRMED'].includes(j.state));
   let preflight=null;
   if(!execution.enabled&&job&&!status.locked&&typeof operations.lockDiagnostic==='function'){
    preflight=await operations.lockDiagnostic({queueId:job.queueId,approvalDigest:job.approvalDigest});
    console.info('BLOGGER_LOCK_DIAGNOSTIC',JSON.stringify(preflight));
   }else if(execution.enabled&&job&&!status.locked&&typeof operations.preflight==='function'){
    preflight=await operations.preflight({queueId:job.queueId,approvalDigest:job.approvalDigest,reservation:job.state==='DRAFT_CONFIRMED'});
    console.info('BLOGGER_PREFLIGHT',JSON.stringify(preflight)); // safe enum/status only, no keys or content
   }
   return reply(200,{status,execution,preflight});
  }
  if(['draft','reserve','verify'].includes(b.action))return reply(200,await dispatchApproved({operations,env},b.action,b));
  if(b.action==='item'){const q=await readQueue(b.queueId);return reply(200,{item:{id:q.id,title:q.title,content:q.content,sources:q.sources}})}
  if(b.action==='review')return reply(200,await operations.review({key:b.key,queueId:b.queueId,variant:b.variant,scheduledKst:b.scheduledKst}));
  if(b.action==='approve')return reply(200,await operations.approveReview({key:b.key,plan:b.plan,review:b.review,signature:b.signature,confirmed:b.confirmed}));
  return reply(400,{error:'unknown or disabled action'});
 }catch(e){if(['draft','reserve','verify'].includes(b.action)){const message=String(e?.message||'');const reason=e?.ledgerReason||(/remote post content differs|expected DRAFT|remote post identity/.test(message)?'DRAFT_MISMATCH':/queue changed/.test(message)?'QUEUE_CHANGED':/reservation result uncertain/i.test(message)?'RESERVATION_UNCERTAIN':/draft result uncertain/i.test(message)?'DRAFT_UNCERTAIN':/ledger busy/i.test(message)?'LEDGER_BUSY':/metadata etag mismatch/.test(message)?'METADATA_MISMATCH':'STOPPED');console.info('BLOGGER_EXECUTION_STOP',JSON.stringify({action:b.action,stage:e?.ledgerStage||'execution',reason}));}return reply(409,{error:'request could not be verified; do not retry uncertain approval automatically'})}
 }
}
