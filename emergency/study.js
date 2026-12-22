"use strict";
// 正文、旁批、星标、速背和遮词使用同一份词表。
// 语义单位只改变断行位置，不能插入空格、换行或其他改变选区坐标的字符。
function phraseUnits(text, escape) {
  if (!text.includes("、") && !text.includes("和三个指挥部")) return escape(text);
  const units = text.includes("和三个指挥部") ? text.split(/(?=和三个指挥部)/) : text.match(/[^、]*、|[^、]+$/g);
  return units
    .map(s => '<span class="word-group">' + escape(s) + '</span>').join("");
}
function focusText(text, words, escape) {
  if (!words?.length) return escape(text);
  let html = "", pos = 0;
  const sorted = [...words].sort((a,b) => b.length - a.length);
  while (pos < text.length) {
    const start = pos;
    let hit;
    while (pos < text.length && !(hit = sorted.find(word => text.startsWith(word, pos)))) pos++;
    html += escape(text.slice(start, pos));
    if (hit) {
      html += '<span class="essential' + (hit.length <= 11 ? ' short-phrase' : '') + '">' + phraseUnits(hit, escape) + '</span>';
      pos += hit.length;
    }
  }
  return html;
}

// 速背与精读的长解析共用同一个来源。没有对应真题的条目只列文件出处。
function studyDetails(item, refs, escape) {
  const links = item.examples.map(([key, title]) =>
    '<a href="'+escape(refs[key][1])+'" target="_blank" rel="noopener noreferrer">'+escape(title)+' ↗</a>');
  const r=refs[item.documentRef];
  if (r) links.push('<a href="'+escape(r[1])+'" target="_blank" rel="noopener noreferrer">核对原文 ↗</a>');
  return '<details class="study-details"><summary>详细解析与出处</summary>'+
    '<p>'+escape(item.why)+'</p><p class="tip">'+item.tip+'</p>'+
    '<div class="study-links">'+links.join('')+'</div></details>';
}

// 只在原文已有的标点处分开。每个考点占一行或一组连续语句，通读时恢复原段。
// 保存的个人标记按正文的 UTF-16 坐标计算，旁批和工具按钮必须在 .passage 之外。
function automaticSlices(r, part, text) {
  const slices=[];
  const spans=r.spans.filter(s=>s[0]===part);
  for (const k of new Set(spans.map(s=>s[3]))) {
    if (!r.items[k].words.length) continue;
    const pair=spans.filter(s=>s[3]===k);
    const first=pair[0][1], last=pair.at(-1)[2];
    const clause=r.id===6 || r.id===9 || (r.id===2 && k===2);
    const boundary=ch=>ch==='。' || ch==='；' || (clause && ch==='，');
    let from=first,to=last;
    while (from>0 && !boundary(text[from-1])) from--;
    while (to<text.length) { if (boundary(text[to++])) break; }
    // “基层是第一线”与下沉方向同看，第二句只保留到原有逗号。
    if(r.id===5 && text[last]==='，')to=last+1;
    slices.push({from,to,k});
  }
  return slices;
}
function studyParts(r, part, text) {
  if (!r.text) return [{from:0,to:text.length,k:r.items[part]?.words.length?part:null}];
  // 有整段标注坐标时沿用原稿的句组边界，空数组代表纯正文。
  const slices = r.groups ? r.groups.map(([from,to,k])=>({from,to,k})) : automaticSlices(r,part,text);
  const out=[];
  let prev=0;
  for (const s of slices) {
    if (s.from<prev) throw Error('考点定位重叠');
    if (s.from>prev) out.push({from:prev,to:s.from,k:null});
    out.push(s);
    prev=s.to;
  }
  if (prev<text.length) out.push({from:prev,to:text.length,k:null});
  return out;
}

// 考点顺序与首页一致，和原文分段相互独立。
function studyNavigator(cards, book, bar, pins) {
  const $=id=>document.getElementById(id);
  const track=$('coreBar'), progress=$('pointProgress');
  let active=null, index=-1;
  const enabled=()=>!book.hidden && book.dataset.mode==='mark' &&
      !book.classList.contains('painting') && !pins.active();
  const anchor=c=>c.block.querySelector('.passage');
  function indicate(i){
    if(index===i)return;
    index=i;
    progress.textContent=i===-1?'核心 '+cards.length+' 条':'核心 '+(i+1)+' / '+cards.length;
    const name=offset=>cards[turn(offset)].item.short;
    $('prevPoint').title='上一重点 · '+name(-1);
    $('nextPoint').title='下一重点 · '+name(1);
    if(i<0)delete track.dataset.current;
    else track.dataset.current=i+1;
  }
  function turn(dir){
    if(index===-1)return dir===1 ? 0 : cards.length-1;
    return (index+dir+cards.length)%cards.length;
  }
  function visibleBox(){
    const top=bar.getBoundingClientRect().bottom+9;
    return {top, end:innerHeight-track.offsetHeight-10};
  }
  function follow() {
    if(!enabled()) return;
    const {top,end}=visibleBox();
    if (scrollY<12 && !active){ indicate(-1); return; }
    const target=top+(end-top)*0.21;
    let closest=null, dist=Infinity;
    for(const c of cards){
      const rect=c.block.getBoundingClientRect();
      if(rect.bottom<=top || rect.top>=end)continue;
      if(c===active) { indicate(c.index);return; }
      if(rect.top>end-60 || rect.bottom<top+18)continue;
      const d=Math.max(rect.top-target,0,target-rect.bottom);
      if(d<dist){closest=c;dist=d}
    }
    if(closest)indicate(closest.index);
    else indicate(-1);
  }
  function setOpen(c,open) {
    c.note.hidden=!open;
    c.block.classList.toggle('examining',open);
    c.toggle.setAttribute('aria-expanded',String(open));
    c.toggle.setAttribute('aria-label',(open?'收起':'展开')+'第'+(c.index+1)+'条 · '+c.item.short);
    for(const t of c.block.querySelectorAll('.term.annotated')){
      if(book.dataset.mode==='mark')t.setAttribute('aria-expanded',String(open));
      else t.removeAttribute('aria-expanded');
    }
    if(!open)c.note.querySelector('details').open=false;
    active=open?c:null;
  }
  function clear(reset=false){
    if(active)setOpen(active,false);
    if(reset)indicate(-1);
  }
  function reveal(c, jump=false){
    if(!enabled() || !c)return;
    const wasOpen=active===c;
    const oldY=anchor(c).getBoundingClientRect().top;
    if(active!==c)clear();
    setOpen(c, jump||!wasOpen);
    indicate(c.index);
    // 同节切换先抵消上一个辨析收起引起的位移，再按所需的最小距离滚动。
    const {top,end}=visibleBox();
    const rect=c.block.getBoundingClientRect();
    const height=rect.height;
    const desired=jump ? top+Math.min(72,Math.max(0,(end-top-height)*0.24)) :
      Math.max(top,Math.min(end-height,oldY-(anchor(c).getBoundingClientRect().top-rect.top)));
    window.scrollBy(0,rect.top-desired);
  }
  const go=dir=>reveal(cards[turn(dir)],true);
  $('prevPoint').onclick=()=>go(-1);
  $('nextPoint').onclick=()=>go(1);
  for(const c of cards){
    c.toggle.onclick=()=>reveal(c);
    c.note.querySelector('.fold-note').onclick=()=>{
      reveal(c);
      c.toggle.focus({preventScroll:true});
    };
    c.block.addEventListener('click',ev=>{
      if(ev.target.closest('button,aside,a,.term[role="button"]') || window.getSelection()?.isCollapsed===false)return;
      reveal(c);
    });
  }
  return {follow,clear,reveal};
}

function studyTools(ink) {
  const $=id=>document.getElementById(id);
  const panel=$('morePanel'),button=$('more');
  function show(open){
    if(!open)ink.clearSelection();
    panel.hidden=!open;
    button.setAttribute('aria-expanded',String(open));
  }
  button.onpointerdown=()=>{if(panel.hidden)ink.captureSelection()};
  button.onclick=()=>show(panel.hidden);
  $('doneTool').onclick=()=>{ink.finish();button.focus({preventScroll:true})};
  document.addEventListener('click',ev=>{
    if(!panel.hidden && !ev.target.closest('.more-tools'))show(false);
  },true);
  panel.addEventListener('click',ev=>{
    if(ev.target.closest('button'))show(false);
  });
  panel.addEventListener('change',()=>show(false));
  document.addEventListener('keydown',ev=>{
    if(!panel.hidden && ev.key==='Escape'){
      ev.preventDefault();
      show(false);
      button.focus({preventScroll:true});
    }
  });
  document.addEventListener('focusin',ev=>{
    if(!panel.hidden && !ev.target.closest('.more-tools'))show(false);
  });
}

// 真题解析定位到对应考点，节号与首页的速背序号分别处理。
function linkedPoint(data) {
  const match=location.hash.match(/^#point(\d+)$/);
  return match ? data.core.recall[Number(match[1])-1] : null;
}

// 速背先显示，原文由官网异步加载。
function initPocket(data, headings={0:'预防与设防',2:'三个转变',5:'力量与分工',8:'两组固定搭配'}) {
  const byId = id => document.getElementById(id);
  const quick = byId('quick'), loading = byId('loading'), list = byId('tenList');
  const read = byId('readTen'), test = byId('testTen'), toggle = byId('tenToggle'), count = byId('tenCount');
  const escape = s => String(s).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'})[c]);
  const direct = () => location.hash==="#read" || linkedPoint(data) || location.hash==="#starred" || data.meta.some(r=>location.hash==="#p"+r.id) ||
    (location.hash !== '#core' && new URLSearchParams(location.search).get('mode')==='quiz');
  let testing = false, quickY = 0, openReader, waiting, group;
  const unit=document.querySelector('.book').dataset.unit || '节';
  const rows = data.core.recall.map(([n,k,subject,answer],index)=>{
    const item = data.meta[n-1].items[k];
    if(headings[index]) {
      group = document.createElement('section');
      group.className='speed-group';
      group.innerHTML='<h2>'+escape(headings[index])+'</h2>';
      list.append(group);
    }
    const row=document.createElement('div');
    row.className='speed-row';
    row.dataset.topic=n+':'+k;
    const num=String(index+1).padStart(2,'0');
    row.innerHTML='<button class="fact" aria-controls="explain-'+num+'" aria-expanded="false">'+
      '<span class="fact-num">'+num+'</span><span class="fact-pair">'+
      '<span class="fact-cue"></span><span class="fact-answer"></span></span>'+
      '<span class="fact-arrow" aria-hidden="true"></span></button>'+
      '<div class="fact-extra" id="explain-'+num+'" hidden>'+
      '<p class="fact-trap"><b>易错</b> '+escape(item.trap)+'</p>'+
      '<p>'+escape(item.brief)+'</p>'+
      studyDetails(item, data.refs, escape)+
      '<div class="fact-links"><button data-read="'+n+'" data-point="'+k+'">回读第 '+n+' '+escape(unit)+' ›</button>'+
      '<button class="pointPin" data-point-pin="'+n+':'+k+'" hidden>☆ 标星</button></div></div>';
    group.append(row);
    const btn=row.querySelector('.fact'), info=row.querySelector('.fact-extra');
    const cue=row.querySelector('.fact-cue'), target=row.querySelector('.fact-answer');

    const cueText=item.duty ? focusText(subject,item.words,escape) : escape(subject);
    const value=focusText(answer,item.words,escape);
    const state={expanded:false,shown:false,btn};
    state.paint=()=>{
      const opened=testing ? state.shown : state.expanded;
      cue.innerHTML=testing && !opened ? phraseUnits(subject,escape) : cueText;
      target.innerHTML=testing && !opened ? '<span class="fact-gap">点此揭晓</span>' : value;
      info.hidden=testing||!opened;
      if(info.hidden)info.querySelector('details').open=false;
      btn.setAttribute('aria-expanded',String(opened));
      btn.setAttribute('aria-controls',testing?'fact-'+num:info.id);
      target.id='fact-'+num;
    };
    state.paint();
    btn.onclick=()=>{
      const y=btn.getBoundingClientRect().top;
      if(testing) state.shown=!state.shown;
      else state.expanded=!state.expanded;
      state.paint();update();
      const delta=btn.getBoundingClientRect().top-y;
      if(Math.abs(delta)>1)window.scrollBy(0,delta);
    };
    return state;
  });
  function update(){
    const num=rows.filter(r=>testing?r.shown:r.expanded).length;
    count.hidden=!testing;
    count.textContent=num+' / '+rows.length;
    toggle.textContent=testing ? (num===rows.length?'重新遮住':'揭晓全部') : (num?'收起辨析':'展开辨析');
  }
  function change(on) {
    if(testing===on)return;
    testing=on;
    quick.classList.toggle('testing',on);
    read.setAttribute('aria-pressed',String(!testing));
    test.setAttribute('aria-pressed',String(testing));
    rows.forEach(r=>{r.shown=false;r.paint()});
    update();window.scrollTo(0,0);
  }
  read.onclick=()=>{
    change(false);
    if(location.hash==="#quiz")history.replaceState(null,"","#core");
  };
  test.onclick=()=>change(true);
  toggle.onclick=()=>{
    const value=testing?!rows.every(r=>r.shown):!rows.some(r=>r.expanded);
    for(const r of rows){if(testing)r.shown=value;else r.expanded=value;r.paint()}
    update();
  };
  function enter(n=0,k=null) {
    if(!openReader){
      waiting=[n,k];loading.hidden=false;quickY=scrollY;quick.hidden=true;
      window.scrollTo(0,0);return;
    }
    if(!quick.hidden)quickY=window.scrollY;
    quick.hidden=true;loading.hidden=true;
    openReader(n,k);
  }
  quick.addEventListener('click',ev=>{
    const link=ev.target.closest('[data-read]');
    if(link)enter(link.dataset.read,link.dataset.point==null?null:Number(link.dataset.point));
  });
  byId('readAll').onclick=()=>enter();
  if(location.hash==="#quiz")change(true);
  quick.hidden=Boolean(direct());
  loading.hidden=!quick.hidden;
  return {
    attach(fn){
      openReader=fn;
      for (const btn of list.querySelectorAll('[data-point-pin]'))btn.hidden=false;
      if(waiting)enter(...waiting);
      else if(direct())enter('direct');
    },
    show(){
      quick.hidden=false;
      if(direct())history.replaceState(null,'',location.pathname+location.search+'#core');
      window.scrollTo(0,quickY);
    }
  };
}
