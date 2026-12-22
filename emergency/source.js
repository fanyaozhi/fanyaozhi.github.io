"use strict";
// 正文按段校验，不执行外部页面脚本。
const ReadingSource = (() => {
 const key="gx.emg.source.user.1";
 const clean=s=>s.normalize('NFC').replace(/[\s\u200b\ufeff]/g,'');
 const hash=t=>{let n=0;for(let i=0;i<t.length;i++)n=(n*31+t.charCodeAt(i))>>>0;return n};
 const extract=html=>{
   const t=document.createElement("template");t.innerHTML=html;
   return Array.from(t.content.querySelectorAll("p,div:not(:has(div,p))"),p=>p.textContent).join("\n")
 };
 function read(raw,rows){
   const lines=raw.split(/\r?\n/).map(clean).filter(Boolean);
   const all=lines.join("");
   let cursor=0;
   return rows.map(r=>r.lens.map((size,i)=>{
     const valid=t=>t.length===size && hash(t)===r.digest[i];
     let v=lines.find(valid);
     if(v && all.indexOf(v,cursor)>=0)cursor=all.indexOf(v,cursor)+size;
     else {
       const head=all.slice(cursor,cursor+size);
       if(valid(head)){cursor+=size;v=head}
       else if(r.id<=7){
         v=null;
         const left=Math.min(all.length-size,cursor+1800);
         for(let st=cursor;st<=left;st++){
           const seg=all.slice(st,st+size);
           if(valid(seg)){cursor=st+size;v=seg;break}
         }
       }
     }
     if(!v)throw Error("第"+r.id+"节未能匹配。请保留完整段落，或点原文链接核对。");
     return v;
   }));
 }
 function parse(raw,meta){return read(raw,meta.filter(r=>r.ref==="moe"))}
 // 只接受长度与逐段校验值均吻合的文字。不把原文或个人导入上传到网站。
 async function group(urls, rows) {
   const name="gx.emg.verified.3."+rows[0].ref+"."+rows[0].digest[0];
   const manual=rows[0].ref==="moe";
   for(const k of (manual?[key,name]:[name])) {
     try {
       const v=localStorage.getItem(k);
       if(v)return {paras:read(v,rows),manual:k===key};
     } catch {}
   }
   const ctl=new AbortController(),timeout=setTimeout(()=>ctl.abort(),5500);
   try {
     for(const url of urls) {
       if(ctl.signal.aborted)break;
       try {
         const res=await fetch(url,{signal:ctl.signal,referrerPolicy:"no-referrer",credentials:"omit"});
         if(!res.ok)continue;
         const paras=read(extract(await res.text()),rows);
         if(!/no-store/i.test(res.headers.get('cache-control')||'')) {
           try{localStorage.setItem(name,paras.flat().join("\n"))}catch{}
         }
         return {paras};
       }catch{}
     }
     return null;
   }finally{clearTimeout(timeout)}
 }
 async function get(data) {
   const meta=data.meta;
   const originalMeta=meta.filter(r=>r.ref==="moe").map(({ref,id,digest,lens})=>({ref,id,digest,lens}));
   const result={manual:false,originalMeta};
   // 如某份文件暂时无法取回，只让对应节显示提要。
   const keys=[...new Set(meta.filter(r=>r.digest).map(r=>r.ref))];
   await Promise.all(keys.map(async k=>{
     const rows=meta.filter(r=>r.ref===k && r.digest);
     const urls=[data.refs[k][1]];
     if(k==="moe")urls.push(urls[0].replace("hudong.moe.gov.cn","www.moe.gov.cn"));
     if(k==="outline")urls.push(data.print.outline);
     const res=await group(urls,rows);
     if(!res)return;
     res.paras.forEach((paras,i)=>rows[i].text=paras);
     if(res.manual)result.manual=true;
   }));
   for(const r of meta)if(!r.text){r.spans=r.marks;r.lens=r.memo.map(s=>s.length)}
   result.via=meta[0].text?"主文已逐段核对":"当前使用主文提要";
   return result;
 }
 return {get,parse,extract,key};
})();
async function boot() {
 const response=await fetch("./study.json?v=1");
 if(!response.ok)throw Error("精读资料载入失败");
 const data=await response.json();
 const pocket=initPocket(data);
 const source=await ReadingSource.get(data);
 startEmergency(data,source,pocket);
}

boot().catch(error=>{
 console.error(error);
 const loading=document.getElementById("loading");
 loading.querySelector("p").innerHTML='暂时没能打开精读材料。<a href="">重新载入</a>';
});
