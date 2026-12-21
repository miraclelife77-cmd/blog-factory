const K="blogFactoryV1";const D={records:[],archive:"",views:0,settings:{blogId:"chari77",identity:"사업 · 기술 · 환경 · AI를 직접 알아보고 만들어보는 사람의 기록",length:"1200~1800자",freq:"주 1~2회"},verify:[["ESG Global Vina 베트남 법인","확인","법인 존재 확인"],["케나프 실물 거래","확인","공개 거래 흔적 확인"],["500ha 왕대나무 농장 권리","검증 중","토지 권리·좌표·계약서 추가 확인 필요"],["CO2 100t/ha/year 근거","검증 중","회사 주장과 독립 검증 구분"],["등록·발급된 탄소크레딧","미확인","등록부·프로젝트 ID·발급 내역 필요"],["NFT와 실물자산의 법적 연결","미확인","계약상 권리 확인 필요"],["배당 재원","미확인","지급 주체·재원·계약 확인 필요"]]};let db=JSON.parse(localStorage.getItem(K)||"null")||D;db.records=db.records||[];db.verify=db.verify||D.verify;db.settings=db.settings||D.settings;function persist(){localStorage.setItem(K,JSON.stringify(db))}
document.querySelectorAll(".nav button").forEach(function(b){b.onclick=function(){document.querySelectorAll(".nav button,.page").forEach(function(x){x.classList.remove("active")});b.classList.add("active");document.getElementById(b.dataset.p).classList.add("active");render()}})
const banks={"일반 / 생각과 기록":["오래된 블로그를 다시 시작하며 정한 운영 원칙","일하면서 배운 것을 기록으로 남기는 이유","여러 프로젝트를 동시에 할 때 기록이 필요한 이유","현장 경험을 콘텐츠 자산으로 바꾸는 방법"],"AI와 기술":["산업 현장에서 AI를 실제 업무에 쓰는 방법","AI 자동화가 작은 회사에 주는 실질적 이점","AI에게 질문만 하지 않고 일을 맡기는 방법","반복 업무를 AI 시스템으로 바꾸기 전에 정리할 것"],"환경과 탄소":["탄소흡수량과 탄소크레딧은 왜 다른가","탄소사업 자료에서 반드시 확인해야 할 숫자","환경사업에서 회사 주장과 확인된 사실을 구분하는 법","탄소크레딧이 만들어지기까지 필요한 검증 단계"],"왕대나무 프로젝트":["왕대나무 사업을 검증할 때 필요한 서류","500ha 농장 주장을 확인하려면 무엇이 필요한가","왕대나무 탄소흡수량을 검증할 때 확인할 자료","실물자산과 NFT의 연결을 확인할 때 볼 계약"],"사업 탐구":["사업자료를 볼 때 숫자보다 먼저 확인할 것","좋아 보이는 사업모델을 검증하는 질문","매출과 현금흐름을 구분해서 보는 이유","투자 설명자료에서 확인과 주장을 나누는 방법"],"현장 기록":["펌프 고장 전에 기록해야 할 현장 데이터","펌프 선정에서 유량과 양정만 보면 안 되는 이유","수리 이력을 쌓으면 설비관리가 쉬워지는 이유","현장에서 반복되는 고장을 데이터로 바꾸는 방법"]};function usedTopics(){return new Set(db.records.map(r=>(r.topic||"").trim()).filter(Boolean))}function suggest(){let p=document.getElementById("project").value,u=usedTopics(),pool=(banks[p]||Object.values(banks).flat()).filter(x=>!u.has(x));if(pool.length<3)pool=(banks[p]||Object.values(banks).flat()).slice();let x=pool.slice().sort(()=>Math.random()-.5).slice(0,3);document.getElementById("topics").innerHTML=x.map(v=>'<div class="topic" onclick="pick(this)">'+v+'</div>').join("")}function pick(e){document.getElementById("topic").value=e.textContent;makePrompt()}
function savePriorityTopic(){
 const e=document.getElementById("priorityTopic"),st=document.getElementById("priorityStatus"),v=(e?.value||"").trim();
 db.settings.priorityTopic=v;persist();
 if(st)st.textContent=v?"✓ 다음 자동 글은 이 주제를 최우선으로 사용합니다.":"우선 주제를 비웠습니다.";
}
function usePriorityTopic(){
 const v=(document.getElementById("priorityTopic")?.value||db.settings.priorityTopic||"").trim();
 if(!v)return;
 document.getElementById("topic").value=v;makePrompt();
 const st=document.getElementById("priorityStatus");if(st)st.textContent="현재 글 주제로 반영했습니다.";
}
function loadPriorityTopic(){
 const e=document.getElementById("priorityTopic"),st=document.getElementById("priorityStatus");if(!e)return;
 e.value=db.settings.priorityTopic||"";
 if(st&&e.value)st.textContent="저장된 우선 주제가 있습니다. 자동 운영 시 AI 추천보다 먼저 사용합니다.";
}
function makePrompt(){let t=document.getElementById("topic").value.trim();if(!t)return alert("주제를 먼저 입력해주세요.");let rules=document.getElementById("project").value==="왕대나무 프로젝트"?"\n\n[검증노트 연동]\n"+db.verify.map(v=>"- "+v[0]+" ["+v[1]+"]: "+v[2]).join("\n")+"\n규칙: 확인만 사실 단정, 검증 중은 귀속 표현, 미확인은 확인 필요사항으로 표시.":"";document.getElementById("aiPrompt").value="네이버 블로그 글을 작성해 주세요.\n\n주제: "+t+"\n콘텐츠 프로젝트: "+document.getElementById("project").value+"\n검증 수준: "+document.getElementById("level").value+"\n블로그 성격: "+db.settings.identity+"\n분량: "+db.settings.length+"\n\n요구사항:\n- 실제 경험과 실무 관점에서 이해하기 쉽게 작성\n- 과장된 홍보 문구 금지\n- 확인된 사실, 회사 측 주장, 미확인 사항을 명확히 구분\n- 최신 정보가 필요한 내용은 공개 출처로 검증\n- 내부적으로 여러 제목을 검토하되 최종 출력에는 선택된 제목 1개만 사용\n- 본문에는 제목 후보, 작성 지시, 검증노트, AI 작업과정 등 내부 제작 정보를 절대 노출하지 말 것\n- 결과물은 네이버 블로그에 그대로 붙여넣어도 되는 게시 직전 완성 원고로 작성\n- 썸네일 문구와 해시태그는 본문과 분리하여 반환\n- 네이버에서 읽기 좋은 짧은 문단\n- 투자수익 보장 또는 단정 표현 금지\n- 블로그를 살아있는 정보형 블로그로 만드는 것이 우선 목적이며 과도한 사업 홍보보다 독자에게 유용한 정보와 실제 확인 가능한 내용을 중심으로 작성\n- 공개 가능한 실물 검증: 회사·현지 법인·공장·농장·국내 연구소·제품·설비 등 실제 존재나 현장 확인이 가능한 내용은 확인 수준에 맞게 활용 가능\n- 비공개 검증: 업체 간 계약서, 계약금액, 거래조건, 수익배분, 상대방과의 세부 계약관계, NDA/MOU의 비공개 조항 등은 알고 있더라도 구체 내용·업체명·수치·문구를 본문/제목/썸네일/해시태그/출처에 노출하지 말 것\n- 비공개 계약 관련 내용은 필요한 경우에도 \"관련 협력 및 거래관계도 확인 중\" 정도의 추상적 언급만 허용\n- 공개 시점이 별도로 승인되기 전까지 비공개 자료는 사실 확인의 내부 참고용일 뿐 공개 근거로 사용하지 말 것\n- AI 작성 프롬프트는 운영 중 계속 수정될 수 있으므로 현재 공개·보안 원칙을 항상 우선 적용"+rules}
async function copyText(s){try{await navigator.clipboard.writeText(s);alert("복사했습니다.")}catch(e){alert("브라우저 복사 권한을 확인해주세요.")}}function copyArticle(){copyText(document.getElementById("title").value+"\n\n"+document.getElementById("content").value+"\n\n"+document.getElementById("tags").value)}
function savePost(pub){let title=document.getElementById("title").value.trim();if(!title)return alert("제목을 입력해주세요.");db.records.unshift({id:Date.now(),date:new Date().toLocaleDateString("ko-KR"),project:document.getElementById("project").value,topic:document.getElementById("topic").value,title:title,thumb:document.getElementById("thumb").value,tags:document.getElementById("tags").value,content:document.getElementById("content").value,url:document.getElementById("url").value,status:pub?"게시 완료":"초안"});persist();render();alert(pub?"게시 완료로 기록했습니다.":"초안을 저장했습니다.")}
function clearEditor(){["topic","aiPrompt","title","thumb","tags","content","url"].forEach(function(x){document.getElementById(x).value=""})}function esc(s){return String(s||"").replace(/[&<>"']/g,function(m){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[m]})}
function renderRecords(){let e=document.getElementById("records");e.innerHTML=db.records.length?db.records.map(function(r){return "<tr><td>"+r.date+"</td><td>"+r.project+"</td><td>"+esc(r.title)+"</td><td>"+r.status+"</td><td><button class='btn danger' onclick='delRec("+r.id+")'>삭제</button></td></tr>"}).join(""):"<tr><td colspan='5' class='muted'>아직 저장된 콘텐츠가 없습니다.</td></tr>"}function delRec(id){if(confirm("삭제할까요?")){db.records=db.records.filter(function(x){return x.id!==id});persist();render()}}
function statusClass(s){return s==="확인"?"ok":s==="검증 중"?"wait":"no"}function renderVerify(){document.getElementById("verifyRows").innerHTML=db.verify.map(function(v,i){return "<tr><td>"+esc(v[0])+"</td><td><button class='badge "+statusClass(v[1])+"' onclick='cycle("+i+")'>"+v[1]+"</button></td><td><input value='"+esc(v[2])+"' onchange='vmemo("+i+",this.value)'></td></tr>"}).join("")}function cycle(i){let a=["확인","검증 중","미확인"];db.verify[i][1]=a[(a.indexOf(db.verify[i][1])+1)%3];persist();renderVerify()}function vmemo(i,v){db.verify[i][2]=v;persist()}function addVerify(){let n=prompt("검증할 항목은?");if(n){db.verify.push([n,"미확인",""]);persist();renderVerify()}}
function saveArchive(){db.archive=document.getElementById("archiveText").value;persist()}function saveViews(){db.views=+document.getElementById("views").value||0;persist();renderMetrics()}function renderMetrics(){document.getElementById("mTotal").textContent=db.records.length;document.getElementById("mPublished").textContent=db.records.filter(function(x){return x.status==="게시 완료"}).length;document.getElementById("mViews").textContent=(db.views||0).toLocaleString()}
function saveSettings(){db.settings={blogId:document.getElementById("blogId").value,identity:document.getElementById("identity").value,length:document.getElementById("length").value,freq:document.getElementById("freq").value};persist();alert("저장했습니다.")}function loadSettings(){document.getElementById("blogId").value=db.settings.blogId;document.getElementById("identity").value=db.settings.identity;document.getElementById("length").value=db.settings.length;document.getElementById("freq").value=db.settings.freq}
function exportData(){let b=new Blob([JSON.stringify(db,null,2)],{type:"application/json"}),a=document.createElement("a");a.href=URL.createObjectURL(b);a.download="blog-factory-backup.json";a.click();URL.revokeObjectURL(a.href)}function importData(el){let f=el.files[0];if(!f)return;let r=new FileReader();r.onload=function(){try{db=JSON.parse(r.result);persist();location.reload()}catch(e){alert("올바른 백업 파일이 아닙니다.")}};r.readAsText(f)}
function render(){renderRecords();renderVerify();document.getElementById("archiveText").value=db.archive||"";document.getElementById("views").value=db.views||0;renderMetrics()}document.getElementById("project").addEventListener("change",suggest);suggest();loadSettings();render();

/* BLOG FACTORY v1.2 workflow */
let editingId=null;
function projectSafety(){
  const p=document.getElementById("project").value;
  if(p==="왕대나무 프로젝트"){
    document.getElementById("level").value="검증 중 - 출처/귀속 표현 필수";
  }
}
function editRec(id){
  const r=db.records.find(x=>x.id===id); if(!r)return;
  editingId=id;
  document.getElementById("project").value=r.project||"생각과 기록";
  document.getElementById("topic").value=r.topic||"";
  document.getElementById("title").value=r.title||"";
  document.getElementById("thumb").value=r.thumb||"";
  document.getElementById("tags").value=r.tags||"";
  document.getElementById("content").value=r.content||"";
  document.getElementById("url").value=r.url||"";
  projectSafety(); makePrompt();
  window.currentSources=x.sources||[]; imagePlan=(x.images||[]).map(v=>({...v})); renderImageCards();
 document.querySelector('[data-p="today"]').click();
}
function savePost(pub){
  const title=document.getElementById("title").value.trim();
  if(!title)return alert("제목을 입력해주세요.");
  const item={
    date:new Date().toLocaleDateString("ko-KR"),
    project:document.getElementById("project").value,
    topic:document.getElementById("topic").value,
    title,
    thumb:document.getElementById("thumb").value,
    tags:document.getElementById("tags").value,
    content:document.getElementById("content").value,
    url:document.getElementById("url").value,
    status:pub?"게시 완료":"초안"
  };
  if(editingId){
    const i=db.records.findIndex(x=>x.id===editingId);
    if(i>=0) db.records[i]={...db.records[i],...item};
  }else{
    const same=db.records.find(x=>x.title===title&&x.status!=="게시 완료");
    if(same){ Object.assign(same,item); editingId=same.id; }
    else { item.id=Date.now(); db.records.unshift(item); editingId=item.id; }
  }
  persist(); render(); suggest();
  alert(pub?"게시 완료로 기록했습니다.":"초안을 저장하고 캘린더에 등록했습니다.");
}
function clearEditor(){
  editingId=null;
  ["topic","aiPrompt","title","thumb","tags","content","url"].forEach(x=>document.getElementById(x).value="");
  projectSafety(); suggest();
}
function renderRecords(){
  const e=document.getElementById("records");
  e.innerHTML=db.records.length?db.records.map(r=>"<tr><td>"+esc(r.date)+"</td><td>"+esc(r.project)+"</td><td>"+esc(r.title)+"</td><td>"+esc(r.status)+"</td><td><button class='btn' onclick='editRec("+r.id+")'>열기</button> <button class='btn danger' onclick='delRec("+r.id+")'>삭제</button></td></tr>").join(""):"<tr><td colspan='5' class='muted'>아직 저장된 콘텐츠가 없습니다.</td></tr>";
}
document.getElementById("project").addEventListener("change",function(){projectSafety();suggest();});

/* BLOG FACTORY v1.5 AI bridge */
function aiEndpoint(){const v=(db.settings&&db.settings.aiEndpoint||"").trim();return (!v||/blog-factory-omega\\.vercel\\.app/.test(v))?"https://blog-factory-omega.vercel.app/api/generate":v}
const _saveSettings=saveSettings;
saveSettings=function(){
  db.settings={blogId:document.getElementById("blogId").value,identity:document.getElementById("identity").value,length:document.getElementById("length").value,freq:document.getElementById("freq").value,aiEndpoint:document.getElementById("aiEndpoint").value.trim()};
  persist();alert("저장했습니다.");
};
const _loadSettings=loadSettings;
loadSettings=function(){
  _loadSettings();
  const e=document.getElementById("aiEndpoint"); if(e)e.value=aiEndpoint();
};
async function generateAI(){
  const status=document.getElementById("aiStatus"),endpoint=aiEndpoint(),topic=document.getElementById("topic").value.trim();
  if(!topic){status.textContent="주제를 직접 입력하거나 위의 주제 후보를 선택해주세요.";return}
  makePrompt(); if(!endpoint){status.textContent="AI 서버 연결이 필요합니다.";return}
  try{
    status.textContent="공개 자료를 조사하고 출처를 확인하고 있습니다…";
    const researchUrl=endpoint.replace(/\/api\/generate\/?$/,"/api/research");
    const rr=await fetch(researchUrl,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({topic,project:document.getElementById("project").value})});
    const rd=await rr.json();if(!rr.ok)throw new Error(rd.error||("자료조사 HTTP "+rr.status));
    window.currentSources=Array.isArray(rd.sources)?rd.sources:[];
    const evidence=(rd.summary||"")+"\n\n확인된 공개 출처:\n"+window.currentSources.map((s,i)=>(i+1)+". "+[s.source,s.title,s.date,s.url].filter(Boolean).join(" | ")).join("\n");
    const prompt=document.getElementById("aiPrompt").value+"\n\n[공개 자료 조사 결과]\n"+evidence+"\n\n위 조사 결과에 없는 구체적 사실·수치·링크는 만들어내지 마세요. 출처는 위 목록을 우선 사용하세요.";
    status.textContent="자료조사 완료. 출처를 근거로 글을 작성하고 있습니다…";
    const res=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({prompt,project:document.getElementById("project").value,topic,verification:db.verify})});
    const data=await res.json();if(!res.ok)throw new Error(data.error||("글 생성 HTTP "+res.status));
    document.getElementById("title").value=data.title||"";
    document.getElementById("thumb").value=data.thumbnail||data.thumb||"";
    document.getElementById("tags").value=Array.isArray(data.hashtags)?data.hashtags.map(t=>{t=String(t).trim();return t?(t.startsWith("#")?t:"#"+t):""}).filter(Boolean).join(" "):"";
    document.getElementById("content").value=data.content||data.body||"";
    if(!window.currentSources.length)window.currentSources=Array.isArray(data.sources)?data.sources:[];
    preparedPackage=null;imagePlan=Array.isArray(data.images)?data.images:[];renderImageCards();
    const complete=window.currentSources.filter(s=>s.url).length;
    status.textContent="자료조사 + 게시용 원고 완료 · 출처 "+complete+"건 연결. 본문을 검토한 뒤 네이버 게시 준비를 눌러주세요.";
  }catch(e){status.textContent="자료조사/글 생성 실패: "+e.message}
}
loadSettings();loadPriorityTopic();

/* BLOG FACTORY v2 publish-ready images */
let imagePlan=[];
function imageEndpoint(){return aiEndpoint().replace(/\/api\/generate\/?$/,"/api/image")}
function renderImageCards(){
  const box=document.getElementById("imageCards"); if(!box)return;
  if(!imagePlan.length){box.innerHTML="<div class='muted'>AI 글을 생성하면 본문에 맞는 이미지 계획도 함께 만들어집니다.</div>";return}
  box.innerHTML=imagePlan.map((x,i)=>`
    <div class="card" style="margin:0">
      <b>${esc(x.role||("이미지 "+(i+1)))}</b>
      <div class="muted" style="margin:6px 0">${esc(x.caption||"")}</div>
      <div id="imgStatus${i}" class="muted"></div>
      <div id="imgBox${i}" style="margin-top:8px">${x.dataUrl?'<img src="'+esc(x.dataUrl)+'" style="width:100%;max-height:360px;object-fit:cover;border-radius:10px">':""}</div>
      <div class="actions"><button class="btn" onclick="generateImage(${i})">AI 이미지 생성</button><label class="btn" style="display:inline-block;margin:0">실제 사진으로 교체<input type="file" accept="image/*" hidden onchange="useRealPhoto(${i},this)"></label></div>
    </div>`).join("");
}
async function rebuildImagePlan(){
 const st=document.getElementById("prepareStatus"),title=document.getElementById("title").value.trim(),body=document.getElementById("content").value.trim();
 if(!body){st.textContent="현재 본문이 없습니다.";return}
 st.textContent="현재 글에서 이미지 계획 4개와 출처 후보를 복구하고 있습니다…";
 try{
  const prompt="이미 작성된 아래 네이버 블로그 원고는 문장을 다시 쓰지 말고, 동일한 제목과 본문을 그대로 반환하세요. 이 원고에 맞는 이미지 계획을 정확히 4개(썸네일 1, 본문 3) 만들고, 본문에 명시된 공개 참고자료를 sources로 구조화하세요. 출처의 날짜나 URL이 원고에 없으면 절대 추측하지 말고 빈 문자열로 두고 status를 '보완 필요'로 표시하세요.\n\n제목: "+title+"\n\n본문:\n"+body;
  const r=await fetch(aiEndpoint(),{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({prompt,project:document.getElementById("project").value,topic:title})});
  const d=await r.json();if(!r.ok)throw new Error(d.error||("HTTP "+r.status));
  imagePlan=Array.isArray(d.images)?d.images:[];
  const prior=Array.isArray(window.currentSources)?window.currentSources:[];
  window.currentSources=(Array.isArray(d.sources)?d.sources:[]).map(s=>{
    const hit=prior.find(p=>(p.url&&((p.title&&s.title&&p.title===s.title)||(p.source&&s.source&&p.source===s.source))));
    return hit?{...s,...hit,status:(hit.source&&hit.title&&hit.date&&hit.url)?"완료":(s.status||"보완 필요")}:s;
  });
  preparedPackage=null;renderImageCards();
  const missing=window.currentSources.filter(s=>s.status!=="완료"||!s.url||!s.date).length;
  st.textContent="복구 완료: 이미지 계획 "+imagePlan.length+"개 · 출처 "+window.currentSources.length+"건"+(missing?" (보완 필요 "+missing+"건)":"");
 }catch(e){st.textContent="이미지 계획 복구 실패: "+e.message}
}
async function generateImage(i){
  const x=imagePlan[i], st=document.getElementById("imgStatus"+i), box=document.getElementById("imgBox"+i);
  if(!x)return; st.textContent="이미지 생성 중…";
  try{
    const res=await fetch(imageEndpoint(),{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({prompt:x.prompt,role:isThumbnail(x,i)?"썸네일":"본문 이미지",thumbnailText:isThumbnail(x,i)?document.getElementById("thumb").value.trim():""})});
    const data=await res.json(); if(!res.ok)throw new Error(data.error||("HTTP "+res.status));
    const src="data:image/png;base64,"+data.image;
    x.dataUrl=src;
    box.innerHTML='<img src="'+src+'" style="width:100%;max-height:360px;object-fit:cover;border-radius:10px"><div class="actions"><button class="btn" onclick="downloadImage('+i+')">PNG 저장</button></div>';
    st.textContent=(isThumbnail(x,i)?"대표/썸네일 이미지":"본문 삽입 이미지")+" 생성 완료";
  }catch(e){st.textContent="이미지 생성 실패: "+e.message}
}
function useRealPhoto(i,input){
  const f=input.files&&input.files[0],x=imagePlan[i],st=document.getElementById("imgStatus"+i),box=document.getElementById("imgBox"+i); if(!f||!x)return;
  const r=new FileReader(); r.onload=()=>{x.dataUrl=r.result;x.sourceType="real";box.innerHTML='<img src="'+r.result+'" style="width:100%;max-height:360px;object-fit:cover;border-radius:10px"><div class="actions"><button class="btn" onclick="downloadImage('+i+')">PNG 저장</button></div>';st.textContent=(isThumbnail(x,i)?"대표/썸네일":"본문")+" 실제 사진 적용 완료";}; r.readAsDataURL(f);
}
async function generateAllImages(){for(let i=0;i<imagePlan.length;i++)await generateImage(i)}
function downloadImage(i){
  const x=imagePlan[i]; if(!x?.dataUrl)return;
  const a=document.createElement("a"); a.href=x.dataUrl; a.download=(i===0?"thumbnail":"blog-image-"+i)+".png"; a.click();
}
renderImageCards();

/* BLOG FACTORY v2.1 one-click Naver publish preparation */
let preparedArticle="";
let preparedPackage=null;
function isThumbnail(x,i){return i===0||/썸네일|대표/.test(String(x?.role||""))}
function bodyImagePlans(){return imagePlan.filter((x,i)=>!isThumbnail(x,i)).slice(0,3)}
function placeImageMarkers(text){
  const clean=String(text||"")
    .replace(/\n*\[이미지\s*[1-3]\s*삽입\]\n*(?:※[^\n]*\n*)?/g,"\n\n")
    .replace(/\n*※\s*[^\n]*(?:이미지|장면)[^\n]*\n*/g,"\n\n");
  const paras=clean.split(/\n\s*\n/).map(x=>x.trim()).filter(Boolean);
  const plans=bodyImagePlans(),count=plans.length;
  if(paras.length<4){let out=clean.trim();plans.forEach((x,i)=>{out+="\n\n[이미지 "+(i+1)+" 삽입]"});return out}
  const slots=[];for(let i=1;i<=count;i++)slots.push(Math.max(1,Math.min(paras.length-1,Math.round(paras.length*i/(count+1)))));
  let offset=0;slots.forEach((pos,i)=>{paras.splice(pos+offset,0,"[이미지 "+(i+1)+" 삽입]");offset++});
  return paras.join("\n\n");
}
async function prepareNaver(){
  const st=document.getElementById("prepareStatus");
  if(!document.getElementById("content").value.trim()){st.textContent="먼저 AI 글을 생성해주세요.";return}
  if(imagePlan.length<4){st.textContent="이미지 계획이 없습니다. AI 글을 새로 생성해주세요.";return}
  st.textContent="네이버 게시 패키지를 준비하고 있습니다. 이미지 4장을 생성합니다…";
  try{
    for(let i=0;i<imagePlan.length;i++) if(!imagePlan[i].dataUrl) await generateImage(i);
    const failed=imagePlan.some(x=>!x.dataUrl);
    if(failed){st.textContent="일부 이미지 생성에 실패했습니다. 해당 이미지의 AI 이미지 생성을 다시 눌러주세요.";return}
    preparedArticle=placeImageMarkers(document.getElementById("content").value);
    document.getElementById("content").value=preparedArticle;
    st.textContent="이미지 4장을 공용 저장소에 업로드하고 있습니다…";
    const packageId="prep-"+Date.now().toString(36)+"-"+Math.random().toString(36).slice(2,7);
    const uploaded=[];
    for(let i=0;i<imagePlan.length;i++){
      const x=imagePlan[i];
      const rr=await queueFetch(queueEndpoint(),{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"upload-image",packageId,index:i,dataUrl:x.dataUrl,role:x.role,caption:x.caption,sourceType:x.sourceType||"ai"})});
      const dd=await rr.json();if(!rr.ok)throw new Error(dd.error||("이미지 "+(i+1)+" 업로드 실패"));
      uploaded.push(dd.image);
    }
    preparedPackage={packageId,images:uploaded,sources:Array.isArray(window.currentSources)?window.currentSources.map(v=>({...v})):[]};
    document.getElementById("publishPack").style.display="block";
    renderRichArticle();
    st.textContent="준비 완료: 이미지 4장 공용 저장 + 출처 연결 + 본문 위치 지정이 완료되었습니다.";
  }catch(e){st.textContent="게시 준비 실패: "+e.message}
}

function richArticleHtml(){
 const title=esc(document.getElementById("title").value.trim());
 const tags=esc(document.getElementById("tags").value.trim());
 const body=placeImageMarkers(document.getElementById("content").value);
 const images=imagePlan.slice(0,4);
 const publishedImages=Array.isArray(preparedPackage?.images)?preparedPackage.images:[];
 let count=0;
 const imageHtml=i=>{
   const x=images[i];if(!x?.dataUrl)return "";
   const uploaded=publishedImages[i];
   const imageSrc=(uploaded&&typeof uploaded.url==="string"&&/^https:\/\//.test(uploaded.url))?uploaded.url:x.dataUrl;
   return '<figure style="margin:22px 0;text-align:center"><img src="'+esc(imageSrc)+'" style="max-width:100%;height:auto" alt="'+esc(x.caption||"블로그 이미지")+'"></figure>';
 };
 const lines=body.split(/(\[이미지\s*[1-3]\s*삽입\])/g);
 let html='<article><h1>'+title+'</h1>'+imageHtml(0);
 for(const line of lines){
   const match=line.match(/^\[이미지\s*([1-3])\s*삽입\]$/);
   if(match){html+=imageHtml(Number(match[1]));count++;continue}
   if(line.trim())html+='<p style="white-space:pre-wrap">'+esc(line.trim())+'</p>';
 }
 if(tags)html+='<p>'+tags+'</p>';
 return html+'</article>';
}
function renderRichArticle(){
 const e=document.getElementById("richArticlePreview");
 if(e)e.innerHTML=richArticleHtml();
}
function selectRichArticle(){
 renderRichArticle();
 const e=document.getElementById("richArticlePreview");if(!e)return;
 const range=document.createRange();range.selectNodeContents(e);
 const sel=window.getSelection();sel.removeAllRanges();sel.addRange(range);
 document.getElementById("richCopyStatus").textContent="전체 선택했습니다. Ctrl+C로 복사한 후 네이버 글쓰기에서 Ctrl+V를 시험해 주세요.";
}
async function compressedRichImage(src){
 if(!src.startsWith("data:image/"))return src;
 const im=new Image();im.src=src;
 await new Promise((resolve,reject)=>{im.onload=resolve;im.onerror=()=>reject(new Error("이미지 로드 실패"))});
 const canvas=document.createElement("canvas"),scale=Math.min(1,1000/Math.max(im.naturalWidth,im.naturalHeight));
 canvas.width=Math.max(1,Math.round(im.naturalWidth*scale));canvas.height=Math.max(1,Math.round(im.naturalHeight*scale));
 const ctx=canvas.getContext("2d");ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(im,0,0,canvas.width,canvas.height);
 return canvas.toDataURL("image/jpeg",0.68);
}
async function copyRichArticle(){
 renderRichArticle();
 const e=document.getElementById("richArticlePreview"),st=document.getElementById("richCopyStatus");if(!e)return;
 try{
   const copyNode=e.cloneNode(true);
   for(const img of copyNode.querySelectorAll("img"))img.src=await compressedRichImage(img.getAttribute("src")||"");
   const html=copyNode.innerHTML,plain=e.innerText;
   const bytes=new TextEncoder().encode(html).length;
   if(bytes>4*1024*1024){
     st.textContent="이미지 포함 데이터가 "+(bytes/1048576).toFixed(1)+"MB로 네이버의 5MB 제한에 근접하거나 초과합니다. 압축 후에도 제한을 초과했습니다. 이미지 개별 삽입 또는 전용 확장 프로그램이 필요합니다.";
     return;
   }
   if(!navigator.clipboard?.write||!window.ClipboardItem)throw new Error("브라우저 HTML 클립보드 기능 미지원");
   await navigator.clipboard.write([new ClipboardItem({"text/html":new Blob([html],{type:"text/html"}),"text/plain":new Blob([plain],{type:"text/plain"})})]);
   st.textContent="복사용 이미지를 압축하여 "+(bytes/1048576).toFixed(2)+"MB의 HTML을 복사했습니다. 네이버에서 이미지 4장 유지 여부를 확인해 주세요.";
 }catch(err){selectRichArticle();st.textContent="자동 복사가 제한되어 전체 선택했습니다. Ctrl+C 후 네이버에 붙여넣어 주세요. ("+err.message+")";}
}

async function copyPreparedArticle(){
  preparedArticle=placeImageMarkers(document.getElementById("content").value);
  const title=document.getElementById("title").value.trim();
  const tags=document.getElementById("tags").value.trim();
  await copyText(title+"\n\n"+preparedArticle+(tags?"\n\n"+tags:""));
}
function dataUrlToBlob(dataUrl){
  const [head,data]=dataUrl.split(","), mime=(head.match(/data:(.*?);/)||[])[1]||"image/png";
  const bin=atob(data); const arr=new Uint8Array(bin.length); for(let i=0;i<bin.length;i++)arr[i]=bin.charCodeAt(i);
  return new Blob([arr],{type:mime});
}
async function downloadAllImages(){
  const ready=imagePlan.filter(x=>x.dataUrl);
  if(ready.length!==imagePlan.length)return alert("이미지 4장을 먼저 생성해주세요.");
  /* Browsers commonly block multiple programmatic downloads after the first click.
     Package all four generated images into one ZIP so one user gesture downloads everything. */
  try{
    const files=ready.map((x,i)=>({
      name:i===0?"00-thumbnail.png":("0"+i+"-body-image-"+i+".png"),
      bytes:dataUrlToBytes(x.dataUrl)
    }));
    const zip=makeStoreZip(files);
    const url=URL.createObjectURL(zip);
    const a=document.createElement("a"); a.href=url; a.download="naver-blog-images.zip";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),3000);
  }catch(e){alert("이미지 일괄저장 실패: "+e.message)}
}
function dataUrlToBytes(dataUrl){
  const data=dataUrl.split(",")[1],bin=atob(data),out=new Uint8Array(bin.length);
  for(let i=0;i<bin.length;i++)out[i]=bin.charCodeAt(i); return out;
}
function crc32(bytes){
  let c=0xffffffff;
  for(const b of bytes){c^=b;for(let k=0;k<8;k++)c=(c>>>1)^((c&1)?0xedb88320:0)}
  return (c^0xffffffff)>>>0;
}
function u16(n){return [n&255,(n>>>8)&255]}
function u32(n){return [n&255,(n>>>8)&255,(n>>>16)&255,(n>>>24)&255]}
function makeStoreZip(files){
  const enc=new TextEncoder(),locals=[],centrals=[]; let offset=0;
  for(const f of files){
    const name=enc.encode(f.name),data=f.bytes,crc=crc32(data);
    const local=new Uint8Array([80,75,3,4,20,0,0,0,0,0,0,0,0,0,...u32(crc),...u32(data.length),...u32(data.length),...u16(name.length),0,0,...name,...data]);
    locals.push(local);
    const central=new Uint8Array([80,75,1,2,20,0,20,0,0,0,0,0,0,0,0,0,...u32(crc),...u32(data.length),...u32(data.length),...u16(name.length),0,0,0,0,0,0,0,0,0,0,0,0,...u32(offset),...name]);
    centrals.push(central); offset+=local.length;
  }
  const centralSize=centrals.reduce((n,x)=>n+x.length,0),count=files.length;
  const end=new Uint8Array([80,75,5,6,0,0,0,0,...u16(count),...u16(count),...u32(centralSize),...u32(offset),0,0]);
  return new Blob([...locals,...centrals,end],{type:"application/zip"});
}


/* BLOG FACTORY v3 AI 작업실 */
db.chat=db.chat||[];
function chatEndpoint(){return aiEndpoint().replace(/\/api\/generate\/?$/,"/api/chat")}
function renderChat(){
  const box=document.getElementById("chatMessages"); if(!box)return;
  box.innerHTML=db.chat.length?db.chat.map(m=>'<div class="chat '+(m.role==="user"?"me":"ai")+'"><b>'+(m.role==="user"?"나":"BLOG AI")+'</b><div>'+esc(m.text).replace(/\n/g,"<br>")+'</div></div>').join(""):'<div class="muted">무엇이든 이야기해 보세요. 아이디어를 넓힌 뒤 마음에 들면 ‘이 대화로 글 만들기’를 누르세요.</div>';
  box.scrollTop=box.scrollHeight;
}
async function sendChat(){
  const input=document.getElementById("chatInput"),st=document.getElementById("chatStatus"),msg=input.value.trim(); if(!msg)return;
  db.chat.push({role:"user",text:msg}); input.value=""; persist(); renderChat(); st.textContent="BLOG AI가 생각 중…";
  try{
    const recent=db.chat.slice(-12);
    const r=await fetch(chatEndpoint(),{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({messages:recent,identity:db.settings.identity})});
    const d=await r.json(); if(!r.ok)throw new Error(d.error||("HTTP "+r.status));
    db.chat.push({role:"assistant",text:d.reply||""}); persist(); renderChat(); st.textContent="";
  }catch(e){st.textContent="대화 실패: "+e.message}
}
function chatToArticle(){
  if(!db.chat.length)return alert("먼저 AI 작업실에서 대화해주세요.");
  const transcript=db.chat.slice(-12).map(m=>(m.role==="user"?"나: ":"BLOG AI: ")+m.text).join("\n");
  document.getElementById("project").value="생각과 기록";
  document.getElementById("topic").value="AI 작업실 대화에서 발전한 주제";
  document.getElementById("aiPrompt").value="다음 BLOG FACTORY AI 작업실 대화를 바탕으로 네이버 블로그 게시용 글을 작성해 주세요. 대화 자체를 그대로 옮기지 말고 핵심 아이디어를 하나의 자연스러운 주제로 발전시키세요.\n\n"+transcript+"\n\n기존 BLOG FACTORY의 공개·보안 원칙을 지키고, 제목 1개·썸네일 문구·#이 붙을 해시태그·완성 본문·이미지 계획 4개를 만들어 주세요.";
  document.querySelector('[data-p="today"]').click();
  generateAIFromPrompt();
}
async function generateAIFromPrompt(forcedSources=null){
  const status=document.getElementById("aiStatus"),endpoint=aiEndpoint(),prompt=document.getElementById("aiPrompt").value; if(!prompt)return;
  status.textContent="AI 작업실 대화를 게시용 글로 만들고 있습니다…";
  try{
    const res=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({prompt,project:document.getElementById("project").value,topic:document.getElementById("topic").value,verification:db.verify})});
    const data=await res.json(); if(!res.ok)throw new Error(data.error||("HTTP "+res.status));
    document.getElementById("title").value=data.title||"";
    document.getElementById("thumb").value=data.thumbnail||"";
    document.getElementById("tags").value=(data.hashtags||[]).map(t=>String(t).startsWith("#")?t:"#"+t).join(" ");
    document.getElementById("content").value=data.content||"";
    window.currentSources=Array.isArray(data.sources)?data.sources:[];
    preparedPackage=null;
    imagePlan=Array.isArray(data.images)?data.images:[]; renderImageCards();
    status.textContent="AI 작업실 대화로 게시용 원고를 만들었습니다.";
  }catch(e){status.textContent="글 생성 실패: "+e.message}
}
function clearChat(){if(confirm("AI 작업실 대화를 비울까요?")){db.chat=[];persist();renderChat()}}
document.addEventListener("DOMContentLoaded",renderChat);


/* BLOG FACTORY v3.1 dynamic topic discovery */
function topicEndpoint(){return aiEndpoint().replace(/\/api\/generate\/?$/,"/api/topics")}
async function suggest(){
  const box=document.getElementById("topics"),btn=document.getElementById("suggestBtn");
  const project=document.getElementById("project").value;
  box.innerHTML='<div class="muted">AI가 새로운 소재를 찾고 있습니다…</div>';
  if(btn){btn.disabled=true;btn.textContent="찾는 중…"}
  try{
    const used=[...new Set(db.records.flatMap(r=>[r.topic,r.title]).filter(Boolean))].slice(0,40);
    const r=await fetch(topicEndpoint(),{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({project,identity:db.settings.identity,used})});
    const d=await r.json(); if(!r.ok)throw new Error(d.error||("HTTP "+r.status));
    const topics=Array.isArray(d.topics)?d.topics.slice(0,3):[];
    if(topics.length!==3)throw new Error("추천 결과 부족");
    box.innerHTML=topics.map(v=>'<div class="topic" onclick="pick(this)">'+esc(v)+'</div>').join("");
  }catch(e){
    const u=usedTopics(),pool=(banks[project]||Object.values(banks).flat()).filter(x=>!u.has(x));
    const x=(pool.length?pool:(banks[project]||Object.values(banks).flat())).slice().sort(()=>Math.random()-.5).slice(0,3);
    box.innerHTML=x.map(v=>'<div class="topic" onclick="pick(this)">'+esc(v)+'</div>').join("");
    const st=document.getElementById("aiStatus"); if(st)st.textContent="AI 주제 추천 연결이 지연되어 기본 주제 후보를 표시했습니다.";
  }finally{if(btn){btn.disabled=false;btn.textContent="✨ 오늘 뭐 쓰지?"}}
}


/* BLOG FACTORY v4 global briefing */
function briefingEndpoint(){return aiEndpoint().replace(/\/api\/generate\/?$/,"/api/briefing")}
async function loadBriefing(){
  const st=document.getElementById("newsStatus"),box=document.getElementById("newsCards"),btn=document.getElementById("newsBtn");
  st.textContent="국내외 최신 뉴스를 검색하고 연결고리를 분석하고 있습니다…"; box.innerHTML=""; btn.disabled=true;
  try{
    const r=await fetch(briefingEndpoint(),{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({topic:document.getElementById("newsTopic").value,region:document.getElementById("newsRegion").value})});
    const d=await r.json(); if(!r.ok)throw new Error(d.error||("HTTP "+r.status));
    window.latestBriefing=d;
    renderBriefing(d); st.textContent="최신 브리핑을 준비했습니다. 원문을 확인한 뒤 블로그 소재로 발전시킬 수 있습니다.";
  }catch(e){st.textContent="뉴스 수집 실패: "+e.message}
  finally{btn.disabled=false}
}
function renderBriefing(d){
  const box=document.getElementById("newsCards"); const items=Array.isArray(d.items)?d.items:[];
  let h=d.connection?'<div class="card"><b>🔗 오늘의 연결고리</b><p>'+esc(d.connection)+'</p></div>':"";
  h+=items.map((x,i)=>'<div class="card"><div class="muted">'+esc(x.category||"")+" · "+esc(x.source||"")+" · "+esc(x.date||"")+'</div><h3>'+esc(x.title||"")+'</h3><p>'+esc(x.summary||"")+'</p><p><b>왜 중요한가:</b> '+esc(x.why||"")+'</p><p><b>한국과의 연결:</b> '+esc(x.korea||"")+'</p><div class="actions">'+(x.url?'<a class="btn" target="_blank" rel="noopener" href="'+esc(x.url)+'">원문 보기</a>':"")+'<button class="btn primary" onclick="briefingToArticle('+i+')">이 뉴스로 글 만들기</button></div></div>').join("");
  box.innerHTML=h||'<div class="card muted">표시할 뉴스가 없습니다.</div>';
}
function briefingToArticle(i){
  const x=window.latestBriefing?.items?.[i]; if(!x)return;
  window.currentSources=[{title:x.title||"",source:x.source||"",date:x.date||"",url:x.url||""}];
  document.getElementById("project").value=x.category&&/탄소|배출권|에너지|재활용|친환경/.test(x.category)?"환경과 탄소":"새로운 사업 탐구";
  document.getElementById("topic").value=x.title||"글로벌 브리핑";
  document.getElementById("aiPrompt").value="다음 최신 뉴스 브리핑을 바탕으로 한국 독자를 위한 네이버 블로그 글을 작성해 주세요. 원문을 장문 번역하거나 복제하지 말고 사실을 요약·해설하고 어려운 개념을 쉽게 설명하세요. 원문 매체·날짜·링크를 글 마지막에 출처로 명시하고, 확인되지 않은 추론은 사실처럼 단정하지 마세요.\n\n제목: "+(x.title||"")+"\n매체: "+(x.source||"")+"\n날짜: "+(x.date||"")+"\n핵심요약: "+(x.summary||"")+"\n중요성: "+(x.why||"")+"\n한국과의 연결: "+(x.korea||"")+"\n원문: "+(x.url||"");
  document.querySelector('[data-p="today"]').click(); generateAIFromPrompt([{title:x.title||"",source:x.source||"",date:x.date||"",url:x.url||"",status:(x.source&&x.title&&x.date&&x.url)?"완료":"보완 필요"}]); buildWorkPackage(x);
}

function buildWorkPackage(x){
 const box=document.getElementById("workPack"),ta=document.getElementById("workPackageText"); if(!box||!ta)return;
 ta.value="BLOG FACTORY → NAVER BLOG WORK 작업지시\n\n"+
 "BLOG FACTORY에서 현재 완성된 글의 최종 제목, 본문, 이미지, 해시태그, 출처를 확인한다.\n"+
 "네이버 블로그 새 글쓰기를 열고 지정 카테고리를 선택한다.\n"+
 "제목과 본문을 옮기고 대표 이미지는 상단, 본문 이미지 1~3은 [이미지 1~3 삽입] 위치에 배치한다. 이미지 설명은 같은 문장을 본문에 중복 삽입하지 말고 필요할 때만 짧고 자연스러운 캡션으로 처리한다.\n"+
 "임의로 새로운 사실이나 수치를 추가하지 않는다. 해외 원문을 장문 복제하지 않는다.\n"+
 "원문 매체명·날짜·링크와 해시태그를 유지한다. 출처 URL이나 날짜가 비어 있으면 임의 생성하지 않고 보완 필요로 둔다. 기존 게시글은 수정·삭제하지 않는다.\n"+
 "최종 발행 버튼은 누르지 말고 발행 직전 사용자 확인을 요청한다.\n\n"+
 "선택 뉴스\n제목: "+(x?.title||"")+"\n매체: "+(x?.source||"")+"\n날짜: "+(x?.date||"")+"\n원문: "+(x?.url||"")+"\n\n"+
 "BLOG FACTORY: https://miraclelife77-cmd.github.io/blog-factory/";
 box.style.display="block";
}
async function copyWorkPackage(){
 const ta=document.getElementById("workPackageText"); if(!ta)return;
 try{await navigator.clipboard.writeText(ta.value); alert("Work 작업지시서를 복사했습니다.");}
 catch(e){ta.select(); document.execCommand("copy");}
}

function queueEndpoint(){return aiEndpoint().replace(/\/api\/generate\/?$/,"/api/queue")}
// Queue access is scoped to the one configured production service. Keep the
// user's operator key in memory only and never attach it to custom AI endpoints.
let queueAccessKey="",queueKeyDialog=null;
function requestQueueKey(){
 if(queueKeyDialog)return queueKeyDialog;
 queueKeyDialog=new Promise((resolve,reject)=>{
  const d=document.createElement("dialog"),f=document.createElement("form");
  d.style.cssText="border:1px solid #cad8d0;border-radius:12px;padding:22px;width:min(440px,90vw)";
  f.innerHTML='<h3>게시 대기열 인증</h3><p>기존 Blogger 운영자 키를 입력하세요. 키는 이 탭의 메모리에만 유지됩니다.</p><label for="queueKeyInput">운영자 키</label><input id="queueKeyInput" type="password" autocomplete="off" minlength="32" required style="width:100%;padding:10px"><div class="actions"><button type="submit" class="btn primary">인증</button><button type="button" class="btn" id="queueKeyCancel">취소</button></div>';
  d.append(f);document.body.append(d);
  const finish=(value)=>{d.close();d.remove();value?resolve(value):reject(new Error("대기열 인증이 취소되었습니다."))};
  f.addEventListener("submit",e=>{e.preventDefault();const value=f.querySelector("input").value;f.querySelector("input").value="";finish(value)});
  f.querySelector("#queueKeyCancel").addEventListener("click",()=>finish(""));
  d.addEventListener("cancel",e=>{e.preventDefault();finish("")});
  d.showModal();
 }).finally(()=>{queueKeyDialog=null});
 return queueKeyDialog;
}
async function queueFetch(url,options={}){
 const u=new URL(url,location.href);
 if(u.origin!=="https://blog-factory-omega.vercel.app"||u.pathname!=="/api/queue")return fetch(url,options);
 const send=key=>{const headers=new Headers(options.headers||{});if(key)headers.set("X-Blog-Factory-Queue-Key",key);return fetch(u.href,{...options,headers,credentials:"omit",redirect:"error",cache:"no-store"})};
 const previous=queueAccessKey;
 let r=await send(previous);
 if(r.status!==401)return r;
 // Retry only after a specific pre-write auth challenge, never after a network or storage failure.
 let challenge;try{challenge=await r.clone().json()}catch{return r}
 if(challenge.code!=="QUEUE_AUTH_REQUIRED")return r;
 if(!queueAccessKey||queueAccessKey===previous){queueAccessKey="";queueAccessKey=await requestQueueKey()}
 const used=queueAccessKey;r=await send(used);if(r.status===401&&queueAccessKey===used)queueAccessKey="";
 return r;
}
function queueAssetPath(path){return typeof path==="string"&&/^queue-assets\/[a-zA-Z0-9_-]{1,80}\/(?:00-thumbnail|0[1-3]-body)\.(?:png|jpg|webp)$/.test(path)}
function queueSourceLink(url){try{const u=new URL(url);return ["https:","http:"].includes(u.protocol)?u.href:""}catch{return ""}}
async function queueImageData(path){
 if(!queueAssetPath(path))throw new Error("이미지 경로 확인 필요");
 const r=await queueFetch(queueEndpoint()+"?asset="+encodeURIComponent(path));if(!r.ok)throw new Error("이미지 조회 실패");
 const blob=await r.blob();if(!["image/png","image/jpeg","image/webp"].includes(blob.type))throw new Error("이미지 형식 확인 필요");
 return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(new Error("이미지 변환 실패"));reader.readAsDataURL(blob)})
}
async function hydrateQueueImages(box){
 await Promise.allSettled([...box.querySelectorAll("img[data-queue-asset]")].map(async img=>{try{img.src=await queueImageData(img.dataset.queueAsset)}catch{img.alt+=" · 이미지 조회 실패"}}))
}

function currentQueuePayload(){
 const val=id=>document.getElementById(id)?.value||"";
 const sources=preparedPackage?.sources?.length?preparedPackage.sources:(Array.isArray(window.currentSources)?window.currentSources:[]);
 const images=preparedPackage?.images?.length?preparedPackage.images:(imagePlan||[]).map(x=>({role:x.role||"",caption:x.caption||"",sourceType:x.sourceType||"ai",dataUrl:x.dataUrl||""}));
 return {title:val("title"),content:val("content"),category:val("project"),hashtags:val("tags"),thumbnail:val("thumb"),sourcePrompt:val("aiPrompt"),sources,images,status:"게시 대기",createdAt:new Date().toISOString()};
}
async function sendCurrentToQueue(){
 const st=document.getElementById("queueSaveStatus"),p=currentQueuePayload();
 if(!p.title||!p.content){st.textContent="먼저 제목과 본문을 완성해 주세요.";return}
 const mentionsExternal=/https?:\/\/|IEA|국제에너지기구|Reuters|Bloomberg|로이터|정부|보고서|뉴스|기사/.test(p.content+" "+p.sourcePrompt);
 if(mentionsExternal&&!p.sources.length){st.textContent="출처가 필요한 글입니다. 글로벌 브리핑에서 원문을 선택하거나 출처 정보를 먼저 연결해 주세요.";return}
 if(p.images.length!==4){st.textContent="완성 패키지는 이미지 4장이 필요합니다. ‘네이버 게시 준비’를 먼저 실행해 주세요.";return}
 st.textContent="게시 대기열용 이미지를 안전하게 분할 저장 중…";
 try{
   /* Never send four base64 images in one request. Vercel request limits can turn
      an oversized cross-origin POST into a browser-level 'Failed to fetch'.
      Upload each image first, then queue only lightweight Blob path metadata. */
   const packageId="queue-"+Date.now().toString(36)+"-"+Math.random().toString(36).slice(2,7);
   const saved=[];
   for(let i=0;i<p.images.length;i++){
     const im=p.images[i]||{};
     if(im.pathname){saved.push({pathname:im.pathname,role:im.role||"",caption:im.caption||"",sourceType:im.sourceType||"ai"});continue}
     if(!im.dataUrl)throw new Error("이미지 "+(i+1)+" 데이터가 없습니다. 네이버 게시 준비를 다시 실행해 주세요.");
     st.textContent="이미지 "+(i+1)+"/4 저장 중…";
     const ur=await queueFetch(queueEndpoint(),{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"upload-image",packageId,index:i,dataUrl:im.dataUrl,role:im.role,caption:im.caption,sourceType:im.sourceType||"ai"})});
     let ud={};try{ud=await ur.json()}catch{}
     if(!ur.ok)throw new Error(ud.error||("이미지 "+(i+1)+" 업로드 HTTP "+ur.status));
     saved.push(ud.image);
   }
   p.images=saved;
   st.textContent="이미지 저장 완료. 글·출처 정보를 게시 대기열에 등록 중…";
   const r=await queueFetch(queueEndpoint(),{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(p)});
   let d={};try{d=await r.json()}catch{}
   if(!r.ok)throw new Error(d.error||("저장 HTTP "+r.status));
   preparedPackage={packageId,images:saved,sources:p.sources.map(v=>({...v}))};
   st.textContent="✓ 출처·이미지 4장을 포함한 완성 패키지를 게시 대기열에 저장했습니다.";loadQueue();
 }catch(e){
   st.textContent="저장 실패: "+e.message;
   if(/Failed to fetch/i.test(e.message))st.textContent+=" · 네트워크 또는 서버 연결을 확인한 뒤 다시 눌러주세요. 이미 만든 글은 사라지지 않습니다.";
 }
}
function formatQueueTime(iso){
 try{return new Intl.DateTimeFormat("ko-KR",{timeZone:"Asia/Seoul",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hour12:false}).format(new Date(iso));}catch{return String(iso||"")}
}
function queueDetailsHtml(x){
 const sources=(x.sources||[]);
 const images=(x.images||[]);
 let h='<div class="muted">출처 '+sources.length+'건 · 이미지 '+images.length+'장</div>';
 if(sources.length)h+='<div style="margin-top:10px"><b>출처</b>'+sources.map(v=>'<div style="margin-top:6px">'+esc([v.source,v.title,v.date,v.status].filter(Boolean).join(" · "))+(queueSourceLink(v.url)?'<br><a target="_blank" rel="noopener noreferrer" href="'+esc(queueSourceLink(v.url))+'">'+esc(v.url)+'</a>':"")+'</div>').join("")+'</div>';
 if(images.length)h+='<div style="margin-top:12px"><b>공유 이미지</b><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:10px;margin-top:8px">'+images.map((im,k)=>'<div><div class="muted">'+esc(im.role||(k===0?"대표 이미지":"본문 이미지 "+k))+'</div><img data-queue-asset="'+esc(im.pathname||"")+'" style="width:100%;max-height:220px;object-fit:cover;border-radius:8px;margin-top:5px" alt="'+esc(im.caption||im.role||"블로그 이미지")+'"></div>').join("")+'</div></div>';
 return h;
}
async function loadQueue(){
 const box=document.getElementById("queueList"); if(!box)return; box.innerHTML='<div class="card muted">공용 대기열을 불러오는 중…</div>';
 try{
  const r=await queueFetch(queueEndpoint());const d=await r.json();if(!r.ok)throw new Error(d.error||"불러오기 실패");const items=(d.items||[]).filter(x=>typeof x.id==="string"&&/^[a-zA-Z0-9_-]{1,80}$/.test(x.id));
  box.innerHTML=items.length?items.map(x=>'<div class="card"><div class="muted">'+esc(x.status||"게시 대기")+' · '+esc(formatQueueTime(x.createdAt))+' (한국시간)</div><h3>'+esc(x.title||"제목 없음")+'</h3><p>'+esc((x.content||"").slice(0,180))+(x.content?.length>180?"…":"")+'</p><div class="muted">카테고리: '+esc(x.category||"")+' · '+esc(x.hashtags||"")+'</div>'+queueDetailsHtml(x)+'<button class="btn primary" style="margin-top:10px" onclick="openQueueItem(\''+x.id+'\')">내용 열기</button></div>').join(""):'<div class="card muted">현재 게시 대기 콘텐츠가 없습니다.</div>';
  window.sharedQueue=items;await hydrateQueueImages(box);
 }catch(e){box.innerHTML='<div class="card">대기열 불러오기 실패: '+esc(e.message)+'<p class="muted">서버 연결 또는 CORS 상태를 확인해주세요. 작성 중인 글은 유지됩니다.</p><button class="btn" onclick="loadQueue()">다시 시도</button></div>'}
}
async function openQueueItem(id){
 let x=(window.sharedQueue||[]).find(v=>v.id===id);if(!x)return;
 try{const r=await queueFetch(queueEndpoint()+"?id="+encodeURIComponent(id));const d=await r.json();if(!r.ok)throw new Error(d.error||"글 불러오기 실패");x=d.item;}catch(e){alert("글 전체 불러오기 실패: "+e.message);return;}
 ["title","content","project","tags","thumb","aiPrompt"].forEach(k=>{const map={project:"category",tags:"hashtags",thumb:"thumbnail",aiPrompt:"sourcePrompt"};const el=document.getElementById(k);if(el)el.value=x[map[k]||k]||""});
 window.currentSources=x.sources||[];
 imagePlan=await Promise.all((x.images||[]).map(async v=>{let dataUrl="";if(v.pathname){try{dataUrl=await queueImageData(v.pathname)}catch{}}return {...v,dataUrl}}));
 renderImageCards();
 let extra="";
 if(window.currentSources.length)extra+="\n\n출처\n"+window.currentSources.map(s=>"• "+[s.source,s.title,s.date].filter(Boolean).join(" · ")+"\n  "+(s.url||"")).join("\n");
 if(imagePlan.length)extra+="\n\n공유 이미지\n"+imagePlan.map((im,k)=>((k===0?"대표 이미지":"본문 이미지 "+k)+": "+queueEndpoint()+"?asset="+encodeURIComponent(im.pathname||""))).join("\n");
 const p=document.getElementById("aiPrompt");if(p)p.value=(p.value||"")+extra;
 document.querySelector('[data-p="today"]').click();
}

