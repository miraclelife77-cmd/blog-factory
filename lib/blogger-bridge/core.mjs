import {createHash} from 'node:crypto';
import {isIP} from 'node:net';
export const BLOG_ID='5602151363863549174';
export const BLOG_URL='https://neo-life-lab.blogspot.com';
export const SCHEMA='blog-factory-blogger/1';
const must=(cond,msg)=>{if(!cond)throw new Error(msg)};
const asText=(x,name,max)=>{must(typeof x==='string'&&x.trim()&&x.length<=max,`${name}: required or exceeds ${max}`);return x.trim()};
const optional=(x,max)=>typeof x==='string'?x.trim().slice(0,max):'';
function canonical(x){if(Array.isArray(x))return '['+x.map(canonical).join(',')+']';if(x&&typeof x==='object')return '{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}';return JSON.stringify(x)}
export const digest=x=>createHash('sha256').update(canonical(x)).digest('hex');
export const titleKey=x=>digest(String(x).normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,''));
export const escapeHtml=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
export function publicUrl(value,{media=false}={}){
 let u;try{u=new URL(value)}catch{throw new Error('invalid source/media URL')}
 const host=u.hostname.toLowerCase();must(u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&!isIP(host)&&!host.includes(':')&&host.includes('.')&&!/\.(localhost|local|internal|test|invalid)$/.test(host)&&!/(^|\.)localhost$/.test(host),'nonpublic or non-HTTPS URL');
 const approvedPublicAsset=media&&host==='blog-factory-omega.vercel.app'&&u.pathname==='/api/image'&&u.search==='?asset=work-record-fbc7b55fc8f9'&&!u.hash;
 must((approvedPublicAsset||!/(^|\.)blog-factory-omega\.vercel\.app$/.test(host))&&!/\.blob\.vercel-storage\.com$/.test(host)&&!/queue-assets|\/api\/queue/i.test(u.pathname),'private queue/blob URLs prohibited');
 must(!Array.from(u.searchParams.keys()).some(k=>/token|signature|secret|credential|auth|key|^sig$/i.test(k)),'possible credential in URL');
 if(media)must(approvedPublicAsset||(!u.search&&!u.hash),'media URL must be stable, not signed'); return u.href;
}
export function checkQueue(q){
 must(q&&typeof q==='object','queue item missing');must(/^[a-zA-Z0-9_-]{1,80}$/.test(q.id||''),'queue id invalid');
 must(q.status==='게시 대기','not an existing pending queue item');
 asText(q.title,'queue.title',300);asText(q.content,'queue.content',30000);
 must(Array.isArray(q.sources)&&Array.isArray(q.images),'full queue item required, not list summary');
 return {id:q.id,title:q.title,content:q.content,category:optional(q.category,150),hashtags:optional(q.hashtags,3000),sources:q.sources,images:q.images,createdAt:optional(q.createdAt,100)};
}
const normalizeSource=s=>({title:asText(s.title,'source.title',500),source:optional(s.source,200),date:optional(s.date,50),url:publicUrl(s.url)});
const labelsOf=(arr)=>{must(Array.isArray(arr)&&arr.length>=1&&arr.length<=10,'labels require 1–10 values');return [...new Set(arr.map(x=>asText(x,'label',100)))].sort()};
export function prepare(q,v){
 const original=checkQueue(q);must(v&&typeof v==='object'&&v.queueId===original.id,'variant must refer to exact queue id');
 const title=asText(v.title,'variant.title',250),body=asText(v.body,'variant.body',30000);
 must(body.replace(/\s/g,'')!==original.content.replace(/\s/g,''),'Blogger body must be adapted, not a verbatim duplicate');
 must(!/\[이미지\s*\d+\s*삽입\]|\[확인\s*필요\]|\[PLACEHOLDER\]|<\/?(?:script|iframe)|\b(?:api[_ -]?key|access[_ -]?token|refresh[_ -]?token)\s*[:=]/i.test(body),'unresolved placeholder or unsafe content');
 must(v.editorialReview?.factsVerified===true&&v.editorialReview?.sensitiveClaimsCleared===true,'editorial factual/privacy checks not attested');
 must(Array.isArray(v.sources)&&v.sources.length>0&&v.sources.length<=10,'at least one verified source is required');
 const sources=v.sources.map(normalizeSource);must(v.sources.every(x=>x.verified===true),'sources need reviewer verification');
 const labels=labelsOf(v.labels);const paragraphs=body.split(/\n\s*\n/).map(p=>p.trim()).filter(Boolean);
 const media=v.media||{};must(['text-only','approved-public'].includes(media.mode),'explicit media mode required');let images=[];
 if(media.mode==='approved-public'){
  must(Array.isArray(media.images)&&media.images.length>=1&&media.images.length<=4,'approved-public mode requires 1–4 images');
  images=media.images.map(i=>{must(i.publicApproved===true,'image not public-approved');return {url:publicUrl(i.url,{media:true}),alt:asText(i.alt,'image.alt',250),rightsEvidence:asText(i.rightsEvidence,'image rights evidence',500),sourceType:asText(i.sourceType,'image source type',100)}});
 }else{must(Array.isArray(media.images||[])&&(media.images||[]).length===0,'text-only cannot include assets');must(typeof media.reason==='string'&&media.reason.trim(),'text-only needs explicit reason')}
 must(new Set(images.map(i=>i.url)).size===images.length,'duplicate media URL');
 const imageHtml=i=>`<figure><img src="${escapeHtml(i.url)}" alt="${escapeHtml(i.alt)}" loading="lazy" /><figcaption>${escapeHtml(i.alt)}</figcaption></figure>`;
 const parts=[];if(images.length)parts.push(imageHtml(images[0]));let im=1;
 for(let p=0;p<paragraphs.length;p++){const para=paragraphs[p];parts.push(/^#{1,3}\s/.test(para)&&!para.includes('\n')?`<h2>${escapeHtml(para.replace(/^#{1,3}\s+/,''))}</h2>`:`<p>${escapeHtml(para).replace(/\n/g,'<br />')}</p>`);if(images.length&&im<images.length&&p+1>=Math.ceil(paragraphs.length*im/images.length)){parts.push(imageHtml(images[im++]));}}
 while(images.length&&im<images.length)parts.push(imageHtml(images[im++]));
 parts.push('<h2>참고 자료</h2><ul>'+sources.map(s=>`<li><a href="${escapeHtml(s.url)}" rel="noopener">${escapeHtml([s.source,s.title,s.date].filter(Boolean).join(' · '))}</a></li>`).join('')+'</ul>');
 const plan={schema:SCHEMA,blogId:BLOG_ID,blogUrl:BLOG_URL,queueId:original.id,queueDigest:digest(original),originalTitleKey:titleKey(original.title),titleKey:titleKey(title),bodyKey:digest(body.normalize('NFKC').replace(/\s+/g,'')),title,content:parts.join('\n'),labels,sources,media:{mode:media.mode,reason:optional(media.reason,500),images},editorialReview:{factsVerified:true,sensitiveClaimsCleared:true},searchDescription:optional(v.searchDescription,150),slugProposal:optional(v.slugProposal,150)};
 return {...plan,planDigest:digest(plan)};
}
export function verifyPlan(plan){const {planDigest,...raw}=plan||{};must(raw.schema===SCHEMA&&raw.blogId===BLOG_ID&&raw.blogUrl===BLOG_URL,'wrong schema or destination');must(digest(raw)===planDigest,'plan changed; review again');return raw}
export function scheduleTime(value,now=Date.now()){
 must(typeof value==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d)?\+09:00$/.test(value),'schedule must be ISO date/time with KST +09:00');
 const date=new Date(value);must(Number.isFinite(date.valueOf()),'invalid schedule date');const kst=new Date(date.valueOf()+9*3600000).toISOString().slice(0,16);must(kst===value.slice(0,16),'invalid calendar date');must(date.valueOf()>=now+5*60*1000,'schedule must be at least 5 minutes in the future');return date.toISOString();
}
export function approve(plan,{digestInput,scheduledKst,confirmedBy,now=Date.now()}){verifyPlan(plan);must(plan.planDigest===digestInput,'approval digest must match reviewed plan');const raw={schema:SCHEMA,blogId:BLOG_ID,queueId:plan.queueId,planDigest:plan.planDigest,scheduledKst,scheduledUtc:scheduleTime(scheduledKst,now),reviewedBy:asText(confirmedBy,'operator',100),approvedAt:new Date(now).toISOString(),actions:['draft','schedule']};return {...raw,approvalDigest:digest(raw)}}
export function verifyApproval(plan,approval,{now=Date.now()}={}){verifyPlan(plan);const {approvalDigest,...raw}=approval||{};must(digest(raw)===approvalDigest,'approval record changed');must(raw.schema===SCHEMA&&raw.blogId===BLOG_ID&&raw.queueId===plan.queueId&&raw.planDigest===plan.planDigest,'approval not for selected plan');must(Array.isArray(raw.actions)&&raw.actions.join(',')==='draft,schedule','approval scope invalid');must(scheduleTime(raw.scheduledKst,now)===raw.scheduledUtc,'schedule changed or expired');return raw}
export const postPayload=plan=>({kind:'blogger#post',title:plan.title,content:plan.content,labels:plan.labels});
export function verifyRemote(plan,p,status){must(p&&String(p.blog?.id)===BLOG_ID&&/^\d+$/.test(String(p.id||'')),'remote post identity not verified');must(String(p.status).toUpperCase()===status,`expected ${status}; got ${p.status||'unknown'}`);must(p.title===plan.title&&p.content===plan.content&&JSON.stringify([...(p.labels||[])].sort())===JSON.stringify([...plan.labels].sort()),'remote post content differs; stop for review');return p;}
export {must};
