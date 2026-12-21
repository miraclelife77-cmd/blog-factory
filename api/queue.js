import { put, list, get } from "@vercel/blob";

async function saveImage(id,img,i,{validId,allowedImageMime}){
 const m=String(img.dataUrl||"").match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/); if(!m||!allowedImageMime(m[1])||!validId(id)||!Number.isInteger(i)||i<0||i>3)return null;
 const ext=m[1].includes("jpeg")?"jpg":m[1].includes("webp")?"webp":"png";
 const pathname="queue-assets/"+id+"/"+String(i).padStart(2,"0")+"-"+(i===0?"thumbnail":"body") +"."+ext;
 await put(pathname,Buffer.from(m[2],"base64"),{access:"private",contentType:m[1],addRandomSuffix:false,allowOverwrite:false});
 return {pathname,role:String(img.role||""),caption:String(img.caption||""),sourceType:String(img.sourceType||"ai")};
}
export default async function handler(req,res){
 const auth=await import("../lib/blogger-bridge/queue-auth.mjs");
 const {queueAccess,safeQueueHeaders,validId,validAsset,allowedImageMime}=auth;
 safeQueueHeaders(req,res);
 const access=queueAccess(req,process.env);
 if(access===204)return res.status(204).end();
 if(access)return res.status(access).json({error:access===401?"게시 대기열 인증 필요":access===503?"대기열 보안 설정 확인 필요":"접근 거부",...(access===401?{code:"QUEUE_AUTH_REQUIRED"}:{})});
 try{
  if(req.method==="POST"){
   const b=req.body||{};
   if(b.action==="upload-image"){
    const id=String(b.packageId||""); if(!validId(id))return res.status(400).json({error:"packageId required"});
    const saved=await saveImage(id,{dataUrl:b.dataUrl,role:b.role,caption:b.caption,sourceType:b.sourceType},Number(b.index??0),auth);
    if(!saved)return res.status(400).json({error:"이미지 데이터가 올바르지 않습니다."});
    return res.status(200).json({ok:true,image:saved});
   } if(!b.title||!b.content)return res.status(400).json({error:"제목과 본문이 필요합니다."});
   const id=Date.now().toString(36)+"-"+Math.random().toString(36).slice(2,8);
   const sources=(Array.isArray(b.sources)?b.sources:[]).slice(0,10).map(x=>({title:String(x.title||"").slice(0,500),source:String(x.source||"").slice(0,200),date:String(x.date||"").slice(0,50),url:String(x.url||"").slice(0,2000)}));
   const images=[];
   for(let i=0;i<(Array.isArray(b.images)?b.images:[]).slice(0,4).length;i++){const raw=b.images[i];if(raw?.pathname){if(!validAsset(raw.pathname))return res.status(400).json({error:"이미지 경로 확인 필요"});images.push({pathname:String(raw.pathname),role:String(raw.role||""),caption:String(raw.caption||""),sourceType:String(raw.sourceType||"ai")});continue}const saved=await saveImage(id,raw,i,auth);if(saved)images.push(saved)}
   const item={id,title:String(b.title).slice(0,300),content:String(b.content).slice(0,30000),category:String(b.category||""),hashtags:String(b.hashtags||""),thumbnail:String(b.thumbnail||""),sourcePrompt:String(b.sourcePrompt||"").slice(0,10000),sources,images,status:"게시 대기",createdAt:b.createdAt||new Date().toISOString()};
   await put("queue/"+id+".json",JSON.stringify(item),{access:"private",contentType:"application/json",addRandomSuffix:false,allowOverwrite:false});
   return res.status(200).json({ok:true,id,sources:sources.length,images:images.length});
  }
  if(req.method==="GET"){
   const id=String(req.query?.id||"");
   const asset=String(req.query?.asset||"");
   if(id){
    const safe=id;
    if(!validId(id))return res.status(400).json({error:"Invalid id"});
    const r=await get("queue/"+safe+".json",{access:"private"});
    if(!r||r.statusCode!==200)return res.status(404).json({error:"글을 찾을 수 없습니다."});
    return res.status(200).json({item:JSON.parse(await new Response(r.stream).text())});
   }
   if(asset){
    if(!validAsset(asset))return res.status(400).json({error:"Invalid asset"});
    const r=await get(asset,{access:"private"}); if(!r||r.statusCode!==200)return res.status(404).end();
    if(!allowedImageMime(r.blob.contentType))return res.status(415).end();
    res.setHeader("Content-Type",r.blob.contentType);res.setHeader("Cache-Control","no-store");res.setHeader("Content-Security-Policy","default-src 'none'; sandbox");
    const ab=await new Response(r.stream).arrayBuffer();return res.status(200).send(Buffer.from(ab));
   }
   const {blobs}=await list({prefix:"queue/",limit:50});
   const selected=blobs.filter(b=>/^queue\/[a-zA-Z0-9_-]{1,80}\.json$/.test(b.pathname)).sort((a,z)=>new Date(z.uploadedAt)-new Date(a.uploadedAt)).slice(0,20);
   const settled=await Promise.allSettled(selected.map(async b=>{
    const r=await get(b.pathname,{access:"private"});
    if(!r||r.statusCode!==200)return null;
    const item=JSON.parse(await new Response(r.stream).text());
    if(!validId(item.id)||b.pathname!=="queue/"+item.id+".json")return null;
    return {id:item.id,title:item.title,category:item.category,hashtags:item.hashtags,status:item.status,createdAt:item.createdAt,
      content:String(item.content||"").slice(0,220),sources:item.sources||[],images:item.images||[]};
   }));
   const items=settled.filter(x=>x.status==="fulfilled"&&x.value).map(x=>x.value);
   res.setHeader("Cache-Control","no-store");
   return res.status(200).json({items,partial:items.length<selected.length});

  }
  return res.status(405).json({error:"Method not allowed"});
 }catch(e){return res.status(500).json({error:"대기열 요청 처리 실패. 불확실한 저장은 확인 후 재시도하세요."})}
}
