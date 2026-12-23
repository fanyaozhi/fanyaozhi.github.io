"use strict";
// 官网页面只取纯文本。按整份材料校验，在原文与提要间独立切换，避免错位。
const ReadingSource=(()=>{
 const prefix='gx.economy.source.1.';
 const clean=s=>s.normalize('NFC').replace(/[\s\u200b\ufeff]/g,'');
 function hash(t){let n=0;for(let i=0;i<t.length;i++)n=(n*31+t.charCodeAt(i))>>>0;return n}
 function extract(html){
   const t=document.createElement('template');t.innerHTML=html;
   for(const el of t.content.querySelectorAll("script,style,iframe,template,noscript"))el.remove();
   for(const e of t.content.querySelectorAll("br,p,div,h1,h2,h3,h4,h5,tr,li")){e.before('\n');e.after('\n')}
   return t.content.textContent;
 }
 function parse(raw,rows){
   // 同篇转载页有的把末注排成“（…）”，仅在核对整条脚注时统一括号和注号。
   if(rows[0]?.ref==="demand")raw=raw.replace(/（(这是习近平总书记2015年10月至[^（）]{1,86}的节录)）/g,"※$1。");
   const lines=raw.split(/\r?\n/).map(clean).filter(Boolean),all=lines.join('');
   const lookup=new Map();
   for (const s of lines)lookup.set(s.length+':'+hash(s),s);
   let pos=0;
   return rows.map(r=>r.lens.map((size,i)=>{
     const check=r.digest[i];
     const known=lookup.get(size+':'+check);
     if(known){
       const where=all.indexOf(known,pos);
       if(where!==-1){pos=where+size;return known}
     }
     // 使用原段长度定位，允许来源网页另插标题、图片说明、换行。
     const max=all.length-size;
     if(pos<=max){
       let code=hash(all.slice(pos,pos+size)),power=1;
       for(let h=1;h<size;h++)power=Math.imul(power,31);
       for(let x=pos;x<=max;x++){
         if(code===check){pos=x+size;return all.slice(x,pos)}
         code=(Math.imul(code-Math.imul(all.charCodeAt(x),power),31)+all.charCodeAt(x+size))>>>0;
       }
     }
     throw Error('未能匹配第 '+r.id+' 节第 '+(i+1)+' 段，请核对来源和版本。');
   }));
 }
 const key=(id,manual)=>prefix+id+(manual?'.mine':'.official');
 async function load(id,doc,rows){
   for(const manual of [true,false])try{
     const raw=localStorage.getItem(key(id,manual));
     if(raw)return {texts:parse(raw,rows),manual,source:manual?'本机导入':'本机缓存'};
   }catch{}
   const controller=new AbortController();
   const limit=setTimeout(()=>controller.abort(),7800);
   try{
     const candidates=doc.web;
     const got=await Promise.any(candidates.map(async ([,url])=>{
       const res=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',signal:controller.signal});
       if(!res.ok)throw Error('官网暂不可用');
       const save=!/no-store/i.test(res.headers.get('cache-control')||'');
       const html=await res.text();
       if(!html)throw Error('原文暂不可用');
       const texts=parse(extract(html),rows);
       return {texts,save,source:'官网核对',url};
     }));
     if(got.save)try{localStorage.setItem(key(id,false),got.texts.flat().join('\n'))}catch{}
     return got;
   }catch{return null}finally{controller.abort();clearTimeout(limit)}
 }
 function sections(data,id){return data.meta.filter(r=>r.ref===id)}
 async function get(data){
   const states={};
   await Promise.all(Object.entries(data.documents).map(async([id,doc])=>{
     const rows=sections(data,id),result=await load(id,doc,rows);
     if(result)rows.forEach((r,i)=>{r.text=result.texts[i]});
     states[id]=result?{full:true,source:result.source,manual:!!result.manual}:{full:false,source:'提要'};
   }));
   return states;
 }
 function importText(data,id,raw){
   const texts=parse(raw,sections(data,id));
   localStorage.setItem(key(id,true),texts.flat().join('\n'));
 }
 return {extract,get,parse,key,hash,importText};
})();
async function boot(){
 const response=await fetch("./study.json?v=1");
 if(!response.ok)throw Error("无法读取精读资料");
 const data=await response.json();
 const pocket=initEconomyPocket(data);
 const source=await ReadingSource.get(data);
 startMacro(data,source,pocket);
}
if(typeof module!=="undefined")module.exports=ReadingSource;
if(typeof document!=="undefined")boot().catch(error=>{
 console.error(error);
 const loading=document.getElementById("loading");
 loading.hidden=false;loading.querySelector("p").innerHTML='未能打开精读材料。<a href="">重新载入</a>';
});
