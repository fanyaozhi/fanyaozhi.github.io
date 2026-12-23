"use strict";
// 复用应急精读的标色、星标、遮词标记与前后导航。
function pairTable(item,esc){
  return '<span class="pair-table">'+item.pairs.map(([who,role])=>
     '<span class="pair-row"><span>'+focusText(who,item.words,esc)+'</span><span class="arr">→</span><span>'+
     focusText(role,item.words,esc)+'</span></span>').join('')+'</span>';
}

// 原文与释义分开。速背、精读和星标共用同一份政策解释和来源。
function policyDiscussion(item,refs,escape){
  const why = item.reason.map(([heading,body]) =>
    '<section class="policy-part"><h4>'+escape(heading)+'</h4><p>'+escape(body)+'</p></section>').join('');
  const ref=(key,title)=>'<a target="_blank" rel="noopener noreferrer" href="'+escape(refs[key][1])+'">'+escape(title||refs[key][0])+' ↗</a>';
  const list=[ref(item.documentRef,'核对原文'),...item.sources.map(k=>ref(k)),...item.examples.map(([id,title])=>ref(id,title))];
  return '<div class="policy-explanation">'+why+
    '<section class="policy-test"><h4>回到题目</h4><p>'+escape(item.tip)+'</p></section>'+
    '<div class="study-links">'+list.join('')+'</div></div>';
}

function economyDetails(item, refs, escape) {
  return '<details class="study-details"><summary>详细解析与出处</summary>'+
    policyDiscussion(item,refs,escape)+'</details>';
}

// 只在原文已有的标点处分开。每个考点占一行或一组连续语句，通读时恢复原段。
// 保存的个人标记按正文的 UTF-16 坐标计算，旁批和工具按钮必须在 .passage 之外。
function economyParts(r, part, text) {
  if(!r.text)return [{from:0,to:text.length,k:r.items[part]?.words.length?part:null}];
  const slices=r.groups.filter(([p])=>p===part).sort((a,b)=>a[1]-b[1]).map(([,from,to,k])=>({from,to,k}));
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


// 首页独立于官网请求。各条直接从同一份考点和速背词表生成。
function initEconomyPocket(data) {
  const byId = id => document.getElementById(id);
  const quick = byId('quick'), loading = byId('loading'), list = byId('tenList');
  const read = byId('readTen'), test = byId('testTen'), toggle = byId('tenToggle'), count = byId('tenCount');
  const escape = s => String(s).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'})[c]);
  const direct = () => location.hash==="#read" || location.hash==="#starred" || Boolean(linkedPoint(data)) || data.meta.some(r=>location.hash==="#p"+r.id) ||
    (location.hash !== '#core' && new URLSearchParams(location.search).get('mode')==='quiz');
  let testing = false, quickY = 0, openReader, waiting, group;
  const headings = data.core.sections;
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
    row.dataset.ordinal=index+1;
    if(n===18)row.classList.add('with-and');
    if(n===4)row.classList.add('distribution');
    if(item.pairs||item.quickPairs)row.classList.add('paired');
    const num=String(index+1).padStart(2,'0');
    row.innerHTML='<button class="fact" aria-controls="explain-'+num+'" aria-expanded="false">'+
      '<span class="fact-num">'+num+'</span><span class="fact-pair">'+
      '<span class="fact-cue"></span><span class="fact-answer"></span></span>'+
      '<span class="fact-arrow" aria-hidden="true"></span></button>'+
      '<div class="fact-extra" id="explain-'+num+'" hidden>'+
      '<p class="fact-trap"><b>易错</b> '+escape(item.trap)+'</p>'+
      '<p>'+escape(item.brief)+'</p>'+
      economyDetails(item, data.refs, escape)+
      '<div class="fact-links"><button data-read="'+n+'" data-point="'+k+'">回读第 '+n+' 节 ›</button>'+
      '<button class="pointPin" data-point-pin="'+n+':'+k+'" hidden>☆ 标星</button></div></div>';
    group.append(row);
    const btn=row.querySelector('.fact'), info=row.querySelector('.fact-extra');
    const cue=row.querySelector('.fact-cue'), target=row.querySelector('.fact-answer');

    const cueText=escape(subject);
    const value=item.quickPairs?pairTable({...item,pairs:item.quickPairs},escape):item.pairs?pairTable(item,escape):focusText(answer,item.words,escape);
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
  for (const b of quick.querySelectorAll('[data-jump]')) b.onclick=()=>{
    const target=list.children[+b.dataset.jump];
    if(target)window.scrollBy(0,target.getBoundingClientRect().top-quick.querySelector('.speed-top').getBoundingClientRect().bottom-6);
  };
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
  read.onclick=()=>{change(false);if(location.hash==='#quiz')history.replaceState(null,"","#core")};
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
  if(location.hash==='#quiz')change(true);
  quick.hidden=direct();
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
