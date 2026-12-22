"use strict";
// 只核对《求是》正文和篇末原注。标题、署名、图片说明和网页导航均不计入段落坐标。
const ReadingSource = (()=>{
 const key="gx.health.2026.manual.v1",cache="gx.health.2026.verified.v1";
 const clean=s=>s.normalize('NFC').replace(/[\s\u200b\ufeff]/g,'');
 function hash(t){let n=0;for(let i=0;i<t.length;i++)n=(n*31+t.charCodeAt(i))>>>0;return n}
 function extract(html){
   const t=document.createElement('template');t.innerHTML=html;
   return [...t.content.querySelectorAll("p,div:not(:has(div,p))")].map(e=>e.textContent).join("\n");
 }
 function parse(raw,data,requireNote=false){
   const lines=raw.split(/\r?\n/).map(clean).filter(Boolean);
   const all=lines.join("");
   let cursor=0;
   function next(row) {
     const size=row.lens[0],check=t=>t.length===size && hash(t)===row.digest[0];
     let found=lines.find(s=>check(s)&&all.indexOf(s,cursor)!==-1);
     if(!found){
       const max=Math.min(all.length-size,cursor+2800);
       for(let i=cursor;i<=max;i++){
         const part=all.slice(i,i+size);
         if(check(part)){found=part;break}
       }
     }
     if(!found)return null;
     cursor=all.indexOf(found,cursor)+size;
     return found;
   }
   const paras=data.meta.map(r=>{
     const text=next(r);
     if(!text)throw Error("第"+r.id+"段与原刊不一致，请核对正文是否完整。");
     return text;
   });
   const note=next(data.footnote);
   if(requireNote&&!note)throw Error('未能核对篇末注');
   return {paras,note};
 }
 async function fetchText(id,urls,signal) {
   const res=await fetch(urls[id],{credentials:'omit',referrerPolicy:'no-referrer',signal});
   if(!res.ok)throw Error('原文暂不可用');
   return {html:await res.text(),canSave:!/no-store/i.test(res.headers.get('cache-control')||'')};
 }
 async function get(data) {
   function apply(source,via,manual=false){
     source.paras.forEach((p,i)=>data.meta[i].text=[p]);
     return {via,note:source.note,manual};
   }
   for(const k of [key,cache])try{
     const raw=localStorage.getItem(k);
     if(raw)return apply(parse(raw,data,k===cache),k===key?'本机导入 · 已核对':'本机缓存 · 已核对',k===key);
   }catch{}
   const ctl=new AbortController();
   const timer=setTimeout(()=>ctl.abort(),6000);
   try {
     const choices=['moe','moe2'];
     const loaded=await Promise.any(choices.map(async id=>{
       const result=await fetchText(id,data.urls,ctl.signal);
       if(!result.html)throw Error('无原文');
       return {source:parse(extract(result.html),data,true),canSave:result.canSave};
     }));
     const {source,canSave}=loaded;
     if(canSave)try{localStorage.setItem(cache,[...source.paras,source.note].join("\n"))}catch{}
     return apply(source,'教育部转载 · 已核对');
   }catch{
     return {via:'当前为背诵提要',manual:false,note:null};
   }finally{clearTimeout(timer);ctl.abort()}
 }
 return {get,extract,parse,key,hash};
})();
async function boot(){
 const response=await fetch("./study.json?v=1");
 if(!response.ok)throw Error("精读资料加载失败");
 const data=await response.json();
 const pocket=initPocket(data,{0:'目标与方针',3:'重点任务',6:'保障机制'});
 startHealth(data,await ReadingSource.get(data),pocket);
}
if(typeof module!=="undefined")module.exports=ReadingSource;
if(typeof document!=="undefined")boot().catch(error=>{
 console.error(error);
 const loading=document.getElementById("loading");
 loading.hidden=false;loading.querySelector("p").innerHTML='未能打开精读材料。<a href="">重新载入</a>';
});
