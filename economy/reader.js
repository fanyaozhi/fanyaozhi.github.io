"use strict";
function startMacro(data,source,pocket){
  const { meta, refs: R, tests: Q, core } = data;
  const M=meta;
  const priorities = new Map(
    [...core.first, ...core.related].map(([id, label, topics]) => [id, { label, topics }]),
  );
  const tier = (r) => (core.first.some(([id]) => r.id === id) ? "核心" : "");
  const topics = r => priorities.get(r.id).topics;
  const docs=data.documents, docIds=Object.keys(docs);
  const firstOf=id=>M.find(r=>r.ref===id).id;
  const shortDocs={meeting:"经济工作会议",demand:"扩大内需",work:"就业规划",outline:"纲要选读"};
  const missing=docIds.filter(id=>!source[id].full);
  const isFull=!missing.length;
  const root = document;
  const num = (k) => String(k).padStart(2, "0");
  const e = (s) =>
    String(s).replace(
      /[&<>"']/g,
      (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
    );
  function node(s, cls = "") {
    const p = document.createElement(s);
    p.className = cls;
    return p;
  }
  const one = (s, parent = root) => parent.querySelector(s),
    all = (s, parent = root) => Array.from(parent.querySelectorAll(s));
  const $ = (s) => root.getElementById(s);
  const book = one(".book"),
    bar = one(".bar"),
    modal = $("modal"),
    panel = one(".panel"),
    small = matchMedia("(max-width:760px)");
  const pressed = (b, on) => b.setAttribute("aria-pressed", String(on));
  const link = (k, label) =>
    '<a target="_blank" rel="noopener noreferrer" href="' +
    e(R[k][1]) +
    '">' +
    e(label || R[k][0]) +
    " ↗</a>";
  const jumpLink = (n, label) =>
    '<button class="jumper" data-go="' + n + '">' + (label || heading(M[n - 1])) + "</button>";
  const memKey = "gx_econ26.v1.";
  let writable = true;
  // 个人选区按文件、原文版本分开。某份原文暂时缺失，不影响其他文件。
  const rangeType=k=>k.startsWith('ink.')?'ink':/^pins[.](original|outline)/.test(k)?'ranges':'';
  const viewKey=(type,r)=>memKey+type+'.'+r.ref+'.'+(r.text?'text':'memo');
  function read(k,d){
    try{
      const type=rangeType(k);
      if(!type)return JSON.parse(localStorage.getItem(memKey+k))??d;
      const bundles=Object.fromEntries(docIds.map(id=>[id,JSON.parse(localStorage.getItem(viewKey(type,M[firstOf(id)-1])))||[]]));
      if(type==='ink')return M.map(r=>bundles[r.ref][r.id-1]||[]);
      return Object.values(bundles).flat();
    }catch{writable=false;return d}
  }
  function save(k,v){
    try{
      const type=rangeType(k);
      if(!type)return localStorage.setItem(memKey+k,JSON.stringify(v));
      for(const id of docIds){
        const entries=type==='ink'?Object.fromEntries(M.filter(r=>r.ref===id).map(r=>[r.id-1,v[r.id-1]])):
          v.filter(([n])=>M[n-1]?.ref===id);
        localStorage.setItem(viewKey(type,M[firstOf(id)-1]),JSON.stringify(entries))
      }
    }catch{writable=false}
  }
  let picks = read("picks", []).slice(0,Q.length),
    current = 1,
    lastPractice = 0;
  let mode = new URLSearchParams(location.search).get("mode") === "quiz" ? "quiz" : "mark",
    kind = 3,
    visible = new Set(),
    terms = [],
    rows = [],
    tick = 0;
  // 恢复星标时需要先确认每一则的正文长度。
  // 专栏速记附在已核验正文后，原文、个人选区和已标星的段落位置不变。
  const paragraphs = M.map(r => r.text ? (r.figureNote ? [...r.text, r.figureNote.text] : r.text) : r.memo);
  const sourceText = paragraphs.map((parts) => parts.join(""));
  function heading(r){return "第"+r.id+"节"}
  const cards=core.recall.map(([n,k],index)=>({n,k,index,item:M[n-1].items[k]}));
  const cardFor=(n,k)=>cards.find(c=>c.n===n && c.k===k);
  for (const r of M) {
    for (const item of r.items) {
      const answer = item.answer;
      const end = answer.endsWith("。") ? "" : "。";
      item.good = "<b>" + (item.pairs?pairTable(item,e):focusText(answer, item.words, e)) + "</b>" + (item.pairs?"":end);
    }
  }
  const pins = Highlights.create({
    meta: M,
    explainPoint: (item, escape) => policyDiscussion(item,R,escape),
    rows,
    sourceText,
    isFull,
    read,
    save,
    escape: e,
    heading,
    writable: () => writable,
    redraw: (i) => ink.draw(i),
    prepare: () => {
      if (modal.open) close();
      if (ink.active()) ink.finish();
    },
    refresh: resize,
    returnTo: ([n, k, end]) => {
      if (mode !== "mark") {
        mode = "mark";
        visible.clear();
        render();
      }
      go(n);
      const row = rows[n - 1];
      if (end == null) {
        const r = M[n-1];
        if (topics(r).includes(k)) {
          focusNav.reveal(cardFor(n,k),true);
        } else {
          const saved=one('[data-pair="'+k+'"]',row);
          if(saved && saved.getBoundingClientRect().bottom>innerHeight-24)saved.scrollIntoView({block:"center"});
        }
      } else {
        const target = row.querySelector('[data-pin-start="' + k + '"]');
        if (target) target.scrollIntoView({ block: "center" });
      }
    },
  });
  function comment(card) {
    const {n,k,index,item}=card;
    const panel=node("aside", "inline-note");
    panel.id="note-"+(index+1);
    panel.hidden=true;
    panel.setAttribute("aria-label",item.short+"辨析");
    panel.innerHTML=
      '<div class="rewrite bad"><i>易错</i><p>'+item.bad+'</p></div>'+
      '<div class="rewrite good"><i>正确</i><p>'+item.good+'</p></div>'+
      '<div class="rewrite brief"><i>理解</i><p>'+e(item.brief)+'</p></div>'+
      '<div class="note-actions">'+economyDetails(item,R,e)+
      '<div class="note-tools">'+pins.button(n,k)+'<button class="fold-note">收起</button></div></div>';
    return panel;
  }
  $("retrySource").onclick = () => location.reload();
  $("byline").textContent=docIds.length+" 份材料　·　"+M.length+" 节　·　"+cards.length+" 组核心考点";
  $("primary").innerHTML='<button class="linkbtn" id="catalog">目录与搜索 ›</button>';
  $("catalog").onclick=()=>toc();
  $("sources").innerHTML=Object.keys(R).map(k=>link(k)).join('');
  one(".offline").hidden=isFull;
  $("offlineCount").textContent=missing.map(k=>shortDocs[k]).join("、")+"暂用提要";
  $("docTabs").innerHTML=docIds.map(id=>'<button data-go="'+firstOf(id)+'">'+shortDocs[id]+'</button>').join("");
  function term(target, story, i, j, pair, task, r) {
    const w = node("span", "term"),
      em = node("em");
    const s = story.slice(i, j);
    const point = r.items[pair];
    w.classList.toggle("annotated",!!point.words.length);
    const words = r.text || task===0 ? point.words : [];
    em.innerHTML=focusText(s,words,e);
    w.classList.toggle("key",!!one(".essential",em) && task===0);
    w.dataset.pair = pair;
    w.dataset.task = task;
    w.dataset.term = terms.length;
    em.style.whiteSpace = s.length <= 7 ? "nowrap" : "normal";
    w.append(em);
    target.append(w);
    terms.push({ w, em, task, r, s });
  }
  function markup(p,r,part,story,spans,{from,to,k}){
    p.className="passage";
    let last=from, parent=p;
    const split=r.text && r.id===22 && k===0;
    if(split)p.classList.add("roles");
    for(const [i,a,b,pair,task] of spans){
      if(i!==part||a<from||a>=to)continue;
      if(b>to)throw Error("考点边界校验失败");
      if(split && task===1){
        if(last!==from){parent.append(story.slice(last,last+1));last++}
        parent=node("span","role-line");
        p.append(parent);
      }
      parent.append(story.slice(last,a));
      term(parent,story,a,b,pair,task,r);
      last=b;
    }
    parent.append(story.slice(last,to));
    // 原文在语义配对处断行，仅改变显示，不改变文本和标注坐标。
    if(r.text && k!==null){
      const terms=all(".term",p);
      const units=r.id===15||r.id===18?[[0,1],[2,3]]:
        r.id===2?[[0,1]]:r.id===26 && k===0?[[4,5]]:
        r.id===31?(k===1?[[3,4]]:[[0,1]]):[];
      for (const [a,b] of units) {
        const range=document.createRange();
        range.setStartBefore(terms[a]);range.setEndAfter(terms[b]);
        range.surroundContents(node("span","meaning"));
      }
    }
    if(!r.text && r.items[part])p.dataset.hint=r.items[part].short;
    if(p.textContent!==story.slice(from,to))throw Error("原文字符校验失败");
  }
  function addText(article,r,story,i) {
    const note=r.text && r.figureNote && i===r.lens.length ? r.figureNote : null;
    const paragraph=node("div",note?"figure-note":"original-paragraph");
    if(note) {
      const head=node("div","figure-head");
      head.innerHTML='<span>专栏 '+note.id+' · 第 '+note.point+' 点速记</span><button data-go="'+r.id+'" data-figure="'+note.id+'">核对原图 ›</button>';
      paragraph.append(head);
    }
    if(r.text && r.types[i])paragraph.classList.add(r.types[i]);
    const slices=economyParts(r,i,story);
    for(const slice of slices){
      const {k}=slice;
      const p=node("span");
      markup(p,r,i,story,r.text?r.spans:r.marks,slice);
      if(k===null){
        paragraph.append(p);
        continue;
      }
      const card=cardFor(r.id,k);
      const block=node("div","study-unit");
      const toggle=node("button","point-toggle");
      const note=comment(card);
      block.dataset.point=card.index+1;
      if(r.id===18)block.classList.add('with-and');
      if(r.id===4)block.classList.add('distribution');
      if(r.id===19||r.id===8)block.classList.add('long-context');
      toggle.textContent=num(card.index+1);
      toggle.setAttribute("aria-expanded","false");
      toggle.setAttribute("aria-label","展开第"+(card.index+1)+"条 · "+card.item.short);
      toggle.setAttribute("aria-controls",note.id);
      block.append(toggle,p,note);
      paragraph.append(block);
      Object.assign(card,{block,toggle,note});
    }
    if(all(".passage",paragraph).map(p=>p.textContent).join("")!==story)throw Error("段落校验失败 "+r.id);
    article.append(paragraph);
  }
  function bind(r) {
    const row = node("section", "spread");
    row.id="p"+r.id;
    row.classList.toggle("memo",!r.text);
    row.classList.toggle("quiet",!topics(r).length);
    const pane=$("sheets");
    row.dataset.ix = r.id;
    const a=node("article");
    row.setAttribute("aria-labelledby", "title" + r.id);
    const full=!!r.text;
    const original = paragraphs[r.id - 1];
    if(firstOf(r.ref)===r.id){
      const d=docs[r.ref],h=node('header','file-head');
      h.innerHTML='<div><small>0'+(docIds.indexOf(r.ref)+1)+'　/　'+d.tag+'</small><h2>'+e(d.title)+'</h2><p>'+e(d.sub)+'</p></div><div>'+link(r.ref,"原文")+'</div>';
      a.append(h);
    }
    const badge=full?(r.ref==="outline"?"选读原段":"原文"):"背诵提要";
    a.insertAdjacentHTML("beforeend",'<div class="line"><h2 id="title'+r.id+'">'+heading(r)+'</h2><span class="topic">'+e(r.title)+'</span><small>'+e(r.loc)+' · '+badge+'</small></div>');
    original.forEach((story,i)=>{
      addText(a,r,story,i);
      if(full && r.columns[i])a.append(column(r.columns[i]));
    });
    if(!full)for(const id of Object.values(r.columns))a.append(column(id));
    const quiz = node("div","quizonly");
    quiz.innerHTML = '<span class="quizcount"></span><button class="compact oneShow"></button>';
    a.append(quiz);
    row.append(a);
    pane.append(row);
    rows.push(row);
    one(".oneShow", row).onclick = () => {
      if (!perRow[r.id - 1].length) go(nextCore(r.id));
      else toggleRow(r.id);
    };
  }
  function column(i){
    const el=node('details','column');
    const url=data.columns[i-1];
    const label='规划专栏 '+i+({7:' · 灵活就业与新就业形态',8:' · 就业公共服务'}[i]||'');
    el.dataset.figure=i;
    el.innerHTML='<summary>'+label+'</summary><a href="'+e(url)+'" target="_blank" rel="noopener noreferrer">打开官方原图 ↗</a>';
    el.ontoggle=()=>{
      if(!el.open||el.querySelector("img"))return;
      const img=new Image();img.referrerPolicy='no-referrer';img.alt=label;
      img.onerror=()=>{img.hidden=true;el.insertAdjacentHTML("beforeend",'　'+link("wpdf","改看印刷版"));};
      el.append(img);img.src=url;
    };
    return el;
  }
  M.forEach(bind);
  const focusNav=studyNavigator(cards,book,bar,pins);
  $("coreIndex").onclick=openRecall;
  $("returnTen").onclick=$("openRecall").onclick=openRecall;
  $("library").onclick=showLibrary;
  $("crosswalk").onclick=exams;
  function showLibrary(){
    openPop("原文与出处",docIds.map(id=>{
      const d=docs[id],first=firstOf(id),last=M.filter(r=>r.ref===id).at(-1).id;
      return '<div class="refEntry">'+link(id)+'<p>'+e(d.sub)+'　·　'+e(d.tag)+'　·　'+source[id].source+'</p>'+
        jumpLink(first,'回到第 '+first+' 至 '+last+' 节')+'<button class="compact" data-import="'+id+'">导入原文</button>'+
        (source[id].manual?' <button data-remove="'+id+'" class="compact">移除此份导入</button>':'')+'</div>';
    }).join('')+'<h3>对照材料</h3><div class="supp-links">'+['policy','report','bank','wpdf'].map(k=>link(k)).join('')+'</div>');
    for(const btn of all('[data-import]',panel))btn.onclick=()=>importDoc(btn.dataset.import);
    for(const btn of all('[data-remove]',panel))btn.onclick=()=>{
      localStorage.removeItem(ReadingSource.key(btn.dataset.remove,true));location.reload();
    };
  }
  function pointJump(i,label){
    const c=cards[i-1];
    return '<button class="jumper" data-go="'+c.n+'" data-topic="'+c.k+'">'+e(label||c.item.short)+'</button>';
  }
  function examColumns() {
    return '<button class="jumper" data-go="26" data-figure="8">B 专栏 8</button><button class="jumper" data-go="25" data-figure="7">C 专栏 7</button>';
  }
  function exams(){
    const items=[
     ['guo','国考行政执法卷 · 第 8 题','选不准确的一项。A 调换了主导和有益补充。B、C 见专栏，D 见正文第（二十二）项。',[10,13,11,12]],
     ['guo','国考行政执法卷 · 第 15 题','材料是2026年的科技支出与央行再贷款。先辨工具，后看材料能否推出选项。会议通稿用于更新2027年口径。',[14,15]],
     ['tj','天津 · 第 9 题','A 把更加积极改成更加审慎。B 对应第二十一章原文。C 颠倒征收环节和收入去向。D 把提高改成降低。',[17,20,19,18]],
     ['sc','四川 · 第 12 题（常识）','先找央行使用的货币政策工具，再判断调整方向。',[15]],
     ['gx26','广西 2026 · 第 1 题 C','“做强”对应国内大循环，“畅通”对应国内国际双循环。注意多加的“国际”二字。',[5]],
     ['gd','广东 · 第 22 题（言语理解）','材料用改善民生来说明投资和消费潜力。仅用于理解两组紧密结合。',[7]]
    ];
    openPop("真题对照",'<p class="subdued">除广西 2026 外，均按 2027 招录年度公开回忆卷定位。12月会议通稿用于更新政策表述。</p>'+
      items.map(([id,title,label,points],j)=>'<div class="refEntry">'+link(id,title)+'<p>'+e(label)+'</p>'+
      points.map((i,h)=>pointJump(i,(j===2||j===0?'ABCD'[h]+' · ':'')+cards[i-1].item.short)).join("")+(j===0?examColumns():'')+
      (j<2?'<button class="compact" data-drill="'+j+'">练原题</button>':'')+'</div>').join(''));
    for(const b of all('[data-drill]',panel))b.onclick=()=>exercise(+b.dataset.drill);
  }
  function connectRepeatedTerms() {
    for (const row of rows) {
      const ids = all(".term", row)
        .map((t) => +t.dataset.term)
        .sort((a, b) => terms[b].s.length - terms[a].s.length);
      for (const i of ids) {
        const a = terms[i];
        a.echo = [];
        // 单独的“提高”“优化”可能修饰本节中完全不同的对象。
        if (a.s.length < 2 || ['提高','优化','调节','主体','底线'].includes(a.s)) continue;
        const textNodes = [];
        all(".passage", row).forEach((p) => {
          const it = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
          let n;
          while ((n = it.nextNode()))
            if (n.data.includes(a.s) && !n.parentElement.closest(".term,.echo")) textNodes.push(n);
        });
        for (const n of textNodes) {
          const bits = n.data.split(a.s),
            frag = document.createDocumentFragment();
          for (let j = 0; j < bits.length; j++) {
            if (j) {
              const b = node("span", "echo");
              b.textContent = a.s;
              b.onclick = () => {
                if (b.dataset.hidden === "yes") a.w.click();
              };
              b.onkeydown = (ev) => {
                if ((ev.key === " " || ev.key === "Enter") && b.dataset.hidden === "yes") {
                  ev.preventDefault();
                  a.w.click();
                }
              };
              a.echo.push(b);
              frag.append(b);
            }
            frag.append(document.createTextNode(bits[j]));
          }
          n.replaceWith(frag);
        }
      }
    }
  }
  connectRepeatedTerms();

  $("tail").textContent="会议召开于2026年12月，部署2027年工作。做原题时按题干指定的年份和文件判断。";
  function openPop(title, html, cl = "") {
    modal.className = cl;
    one(".modalhead h2").textContent = title;
    panel.innerHTML = html;
    if (!modal.open) {
      modal.showModal();
      document.documentElement.style.overflow = "hidden";
    }
    modal.scrollTop = 0;
  }
  function close() {
    modal.close();
    document.documentElement.style.removeProperty("overflow");
  }
  function openRecall() {
    if(modal.open)close();
    if(ink.active())ink.finish();
    focusNav.clear(true);
    book.hidden=true;
    pocket.show();
  }
  modal.onclose = () => {
    document.documentElement.style.removeProperty("overflow");
  };
  one(".close").onclick = close;
  modal.onclick = (ev) => {
    if (ev.target === modal) {
      let b = modal.getBoundingClientRect();
      if (ev.clientX < b.left || ev.clientX > b.right || ev.clientY < b.top || ev.clientY > b.bottom) close();
    }
  };
  function includesTerm({ w, task }) {
    return kind === 3 ? w.classList.contains("key") : kind === 2 || task === kind;
  }
  function nextCore(n) {
    const i = perRow.findIndex((ids, j) => j >= n && ids.length);
    return 1 + (i < 0 ? perRow.findIndex(ids => ids.length) : i);
  }
  function setTerm(i) {
    const { w, em, s, r } = terms[i],
      test = mode === "quiz" && includesTerm(terms[i]);
    w.removeAttribute("data-open");
    w.classList.remove("partial");
    w.removeAttribute("aria-label");
    w.removeAttribute("aria-expanded");
    w.removeAttribute("aria-controls");
    if (w.firstChild !== em) w.replaceChildren(em);
    if ((mode === "mark" && w.classList.contains("annotated")) || test) {
      w.setAttribute("role", "button");
      w.tabIndex = 0;
      if(mode==="mark"){
        w.setAttribute("aria-controls",cardFor(r.id,+w.dataset.pair).note.id);
        w.setAttribute("aria-expanded","false");
      }
    } else {
      w.removeAttribute("role");
      w.removeAttribute("tabindex");
    }
    const shade = test && !visible.has(i);
    for (const b of terms[i].echo) {
      b.dataset.hidden = shade ? "yes" : "no";
      b.textContent = shade ? "同" + String(w.dataset.blank).padStart(2, "0") : s;
      if (shade) {
        b.setAttribute("role", "button");
        b.tabIndex = 0;
        b.setAttribute("aria-label", "同第" + w.dataset.blank + "空，点击揭晓");
      } else {
        b.removeAttribute("role");
        b.removeAttribute("tabindex");
        b.removeAttribute("aria-label");
      }
    }
    if (!test) return;
    const open = visible.has(i);
    w.dataset.open = String(open);
    if (open) w.setAttribute("aria-label", s + "，点按重新遮住");
    else {
      const label = String(w.dataset.blank).padStart(2, "0");
      const parts = all(".essential",em);
      if (kind === 3 && parts.length && parts.map(p=>p.textContent).join("") !== s) {
        // “从…向…”的起点、连接词继续显示，让自测和标红精确对应。
        const mask = em.cloneNode(true);
        for (const part of all(".essential",mask)) {
          part.className = "word-blank";
          part.textContent = label;
        }
        w.classList.add("partial");
        w.replaceChildren(mask);
      } else w.textContent = label;
      w.setAttribute("aria-label", heading(r) + "，揭晓第" + w.dataset.blank + "空");
    }
  }
  let pool = [],
    perRow = [];
  function count() {
    $("count").textContent = (small.matches ? "" : "已揭晓 ") + visible.size + " / " + pool.length + " 空";
    $("reveal").textContent = visible.size === pool.length ? "重遮全部" : "揭晓全部";
    rows.forEach((row, j) => {
      const ids = perRow[j],
        n = ids.filter((i) => visible.has(i)).length;
      one(".quizonly",row).hidden=!ids.length;
      one(".quizcount", row).textContent = ids.length ? n + " / " + ids.length + " 空" : "";
      one(".oneShow", row).textContent = ids.length
        ? (n === ids.length ? "重遮" : "揭晓") + "本节"
        : "下一处重点 ›";
    });
  }
  const ink = Markers.create({
    pins,
    rows,
    sourceText,
    isFull,
    read,
    save,
    mode: () => mode,
    openPop,
    close,
    escape: e,
    go,
    resize,
    writable: () => writable,
  });
  studyTools(ink);
  function render() {
    focusNav.clear();
    ink.beforeRender();
    book.dataset.mode = mode;book.dataset.kind=kind;
    all("nav [data-mode]").forEach((b) => pressed(b, b.dataset.mode === mode));
    all("[data-kind]").forEach((b) => pressed(b, +b.dataset.kind === kind));
    pool = [];
    perRow = M.map(() => []);
    terms.forEach(({ w, r }, i) => {
      if (includesTerm(terms[i])) {
        pool.push(i);
        perRow[r.id - 1].push(i);
        w.dataset.blank = perRow[r.id - 1].length;
      }
      setTerm(i);
    });
    count();
    setOptions();
    ink.afterRender();
    pins.update();
    resize();
  }
  terms.forEach(({ w, r }, i) => {
    w.onclick = () => {
      if (ink.active() || window.getSelection()?.isCollapsed === false) return;
      const k = +w.dataset.pair;
      if (mode === "mark") {
        if(!topics(r).includes(k))return;
        focusNav.reveal(cardFor(r.id,k));
      } else if (mode === "quiz" && w.hasAttribute("data-open")) {
        const y = w.getBoundingClientRect().top;
        if (visible.has(i)) visible.delete(i);
        else visible.add(i);
        setTerm(i);
        count();
        const delta = w.getBoundingClientRect().top - y;
        if (Math.abs(delta) > 9) window.scrollBy(0, delta);
      }
    };
    w.onkeydown = (ev) => {
      if (w.hasAttribute("role") && ["Enter", " "].includes(ev.key)) {
        ev.preventDefault();
        w.click();
      }
    };
  });
  function toggleRow(id) {
    const indices = perRow[id - 1],
      hide = indices.every((i) => visible.has(i));
    indices.forEach((i) => {
      if (hide) visible.delete(i);
      else visible.add(i);
      setTerm(i);
    });
    count();
  }
  function measure() {
    // 末页短于视口时仍应保持末节选中，切换模式才能回到同一处。
    if (window.scrollY + innerHeight >= document.documentElement.scrollHeight - 2) return rows.length;
    let y = bar.getBoundingClientRect().bottom + 30;
    let i = rows.findIndex((row) => row.getBoundingClientRect().bottom > y);
    return i < 0 ? rows.length : i + 1;
  }
  function preserve(fn) {
    const at = measure(),
      begun = scrollY > 35;
    fn();
    if (begun) go(at);
    else window.scrollTo(0, 0);
  }
  all(".book nav button[data-mode]").forEach(
    (b) =>
      (b.onclick = () => {
        if (b.dataset.mode !== mode)
          preserve(() => {
            mode = b.dataset.mode;
            visible.clear();
            render();
          });
      }),
  );
  all("button[data-kind]").forEach(
    (b) =>
      (b.onclick = () => {
        preserve(() => {
          kind = Number(b.dataset.kind);
          visible.clear();
          render();
        });
        if (kind === 3 && !perRow[current - 1].length) go(nextCore(current));
      }),
  );
  $("reveal").onclick = () =>
    preserve(() => {
      visible = visible.size === pool.length ? new Set() : new Set(pool);
      pool.forEach(setTerm);
      count();
    });
  function setOptions() {
    const select = $("which");
    select.innerHTML = M.map(
      (r) =>
        '<option value="' +
        r.id +
        '">' +
        num(r.id) + " / " + M.length + "　" + (mode === "mark" ? e(r.title) : heading(r)) +
        "</option>",
    ).join("");
    select.value = current;
  }
  function setCurrent(i) {
    if (current !== i) {
      save("last", i);
    }
    current = i;
    $("which").value = current;
    $("chapterName").textContent = heading(M[i - 1]) + "　";
    $("chapterIndex").textContent = num(i) + " / " + M.length;
    $("prev").disabled = current === 1;
    $("next").disabled = current === M.length;
    one(".meter i").style.width = (100 * i) / M.length + "%";
  }
  function resize() {
    book.style.setProperty("--barheight", bar.offsetHeight + "px");
  }
  function go(i) {
    if (modal.open) close();
    if (!Number.isInteger(i) || i > M.length || i < 1) return;
    ink.cancel();
    focusNav.clear();
    resize();
    setCurrent(i);
    rows[i - 1].scrollIntoView({ block: "start" });
  }
  root.addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-go]");
    if (b) {
      const n = Number(b.dataset.go);
      if((b.hasAttribute("data-topic")||b.hasAttribute("data-figure")) && mode!=="mark"){
        mode="mark"; visible.clear(); render();
      }
      go(n);
      if(b.hasAttribute("data-figure")){
        const col=one('.column[data-figure="'+b.dataset.figure+'"]',rows[n-1]);
        col.open=true;
        requestAnimationFrame(()=>col.scrollIntoView({block:'start'}));
      }
      if (b.hasAttribute("data-topic") && mode === "mark") {
        const k = Number(b.dataset.topic);
        focusNav.reveal(cardFor(n,k),true);
      }
    }
  });
  $("prev").onclick = () => go(current - 1);
  $("next").onclick = () => go(current + 1);
  $("which").onchange = (ev) => go(+ev.target.value);
  $("fromTop").onclick = $("top2").onclick = () => window.scrollTo(0, 0);
  window.addEventListener(
    "scroll",
    () => {
      if (tick) return;
      tick = requestAnimationFrame(() => {
        tick = 0;
        if (!book.hidden && !modal.open && !pins.active()) {
          setCurrent(measure());
          focusNav.follow();
        }
      });
    },
    { passive: true },
  );
  window.addEventListener("resize", () => {
    resize();
    count();
    focusNav.follow();
  });
  if (window.ResizeObserver) new ResizeObserver(resize).observe(bar);
  function toc(subset = "all") {
    openPop(
      "目录与搜索",
      '<input type="search" placeholder="输入节号、考点或正文关键词" aria-label="搜索各节">' +
        '<div class="miniNav"><button class="compact" id="allidx">全部 ' + M.length + ' 节</button>' +
        '<button class="compact" id="firstidx">含核心考点</button><button class="compact" id="examidx">国考关联</button></div>'+
        '<div class="toc-shortcuts"><button class="linkbtn" id="tocRecall">只看核心 '+cards.length+' 条 ›</button>' +
        '</div><div class="contents"></div>',
    );
    $("tocRecall").onclick = openRecall;
    const input = one("input", panel),
      list = one(".contents", panel);
    function filter() {
      const q = input.value.replace(/\s/g, "").toLowerCase();
      const entries =
        subset === "first" || subset === "related" ? core[subset].map(([id]) => M[id - 1]) : q ? M : meta;
      list.innerHTML =
        entries
          .map((r) => {
            if(subset==="exam" && ![2,22,25,26].includes(r.id))return "";
            let index = (
              r.n +
              heading(r) +
              r.title +
              r.loc + R[r.ref][0] +
              (priorities.get(r.id)?.label || "") +
              sourceText[r.id - 1] +
              r.items.map((v) => [v.short,v.good,v.bad,v.brief,v.title,v.tip,...v.reason.flat()].join(" ")).join(" ")
            )
              .replace(/\s|<[^>]+>/g, "")
              .toLowerCase();
            if (q && !(Number(q) === r.id || (index.includes(q) && !/^\d{1,2}$/.test(q)))) return "";
            return (
              '<button class="indexrow" data-go="' +
              r.id +
              '"><b>' +
              num(r.id) +
              "</b>" +
              (tier(r) ? '<span class="level">' + tier(r) + "</span> " : "") +
              e(r.title) +
              "<small>" +
              e(shortDocs[r.ref]) + (topics(r).length ? "　·　" : "") +
              e(
                (priorities.get(r.id)?.topics.length ? priorities.get(r.id).topics.map((k) => r.items[k]) : r.items)
                  .map((v) => v.short)
                  .slice(0, 4)
                  .join(" / "),
              ) +
              "</small></button>"
            );
          })
          .join("") || '<p class="subdued">没有匹配结果。可试试“再贷款”或“职业技能培训”。</p>';
      all(".miniNav button", panel).forEach((b) => {
        let on = b.id === subset + "idx";
        pressed(b, on);
        b.style.background = on ? "#18594f" : "";
        b.style.color = on ? "white" : "";
      });
    }
    all(".miniNav button", panel).forEach(
      (b) =>
        (b.onclick = () => {
          subset = b.id.replace("idx", "");
          input.value = "";
          filter();
        }),
    );
    input.oninput = filter;
    filter();
    if (!small.matches) input.focus();
  }
  $("toc").onclick = () => toc();
  const total = () => picks.filter((k) => Number.isInteger(k)).length,
    right = () => Q.filter((q, i) => q[3] === picks[i]).length;
  function practiceCount() {
    $("practiceCount").textContent = total()
      ? "已做 " + total() + " / " + Q.length + "，答对 " + right() + " 题"
      : "";
  }
  function exercise(i = 0) {
    lastPractice = i;
    const [n, stem, opts, key, explain] = Q[i];
    let chosen = picks[i],
      done = Number.isInteger(chosen);
    const source =
      i<2 ? "2027 国考行政执法卷 · 第 "+[8,15][i]+" 题 · 粉笔网友回忆版" : "广西备考 · 自拟变式 " + (i-1) + " / " + (Q.length - 2);
    const links=Q[i][5];
    const stat = "已做 " + total() + " / " + Q.length + "　答对 " + right() + " 题";
    openPop(
      "考点联练　" + num(i + 1) + " / " + Q.length,
      '<div class="subdued">' +
        source +
        '</div><p class="examstem">' +
        e(stem) +
        '</p><div class="opts">' +
        opts
          .map(
            (o, j) =>
              '<button class="' +
              (done ? (j === key ? "right" : j === chosen ? "wrong" : "") : "") +
              '" data-pick="' +
              j +
              '" aria-pressed="' +
              (j === chosen) +
              '"><b>' +
              ["A", "B", "C", "D"][j] +
              "</b>　" +
              e(o) +
              (done && key === j ? "　✓" : done && j === chosen ? "　✗" : "") +
              "</button>",
          )
          .join("") +
        "</div>" +
        (done
          ? '<div class="feed"><b class="verdict">' +
            (chosen === key ? "答对了" : "再辨析一次") +
            "　正确答案 " +
            ["A", "B", "C", "D"][key] +
            "</b>" + (explain ? "<p>"+e(explain)+"</p>" : "") +
            '<div class="miniNav">回读 ' +
            links.map(k=>pointJump(k)).join("") + (i===0?examColumns():"") +
            (i===1?link("bank","再贷款出处"):link(M[n-1].ref,"核对原文")) +
            "</div></div>"
          : "") +
        '<div class="drnav"><button class="compact" id="prevq" ' +
        (!i ? "disabled" : "") +
        '>上一题</button><select aria-label="选择练习题" id="whichq">' +
        Q.map(
          (q, j) =>
            '<option value="' +
            j +
            '" ' +
            (i === j ? "selected" : "") +
            ">" +
            num(j + 1) +
            " " +
            (j < 2 ? "国考第"+[8,15][j]+"题" : "自拟 · " + heading(M[q[0] - 1])) +
            (Number.isInteger(picks[j]) ? (picks[j] === q[3] ? " ✓" : " ✗") : "") +
            "</option>",
        ).join("") +
        '</select><button class="action" id="nextq">' +
        (i === Q.length - 1 ? "练习小结" : "下一题") +
        '</button></div><div class="drnav"><span class="subdued">' +
        stat +
        '</span><button class="linkbtn" id="finish">看小结</button></div>',
      "quizQ",
    );
    all("[data-pick]", panel).forEach(
      (b) =>
        (b.onclick = () => {
          if (done) return;
          picks[i] = Number(b.dataset.pick);
          save("picks", picks);
          practiceCount();
          exercise(i);
          one(".feed", panel).scrollIntoView({ block: "nearest" });
        }),
    );
    $("prevq").onclick = () => exercise(i - 1);
    $("nextq").onclick = () => (i === Q.length - 1 ? summary() : exercise(i + 1));
    $("whichq").onchange = (ev) => exercise(+ev.target.value);
    $("finish").onclick = summary;
  }
  function summary() {
    const wrong = Q.map((v, i) => (Number.isInteger(picks[i]) && picks[i] !== v[3] ? i : -1)).filter(
      (i) => i >= 0,
    );
    openPop(
      "联练小结",
      "<h3>答对 " +
        right() +
        " 题，答错 " +
        wrong.length +
        " 题，还有 " +
        (Q.length - total()) +
        ' 题未做</h3><p class="subdued">点题号回看你的答案与解析。蓝色叉号表示这道题需要再练。</p><div class="miniNav">' +
        Q.map(
          (q, i) =>
            '<button class="extra" data-check="' +
            i +
            '">' +
            num(i + 1) +
            (Number.isInteger(picks[i])
              ? picks[i] === q[3]
                ? " ✓"
                : ' <b style="color:var(--blue)">✗</b>'
              : "") +
            "</button>",
        ).join("") +
        '</div><div class="miniNav">' +
        (wrong.length ? '<button id="retry" class="action">重做错题</button>' : "") +
        (total() < Q.length ? '<button id="carry" class="extra">继续作答</button>' : "") +
        '<button id="clearQ" class="compact">重新练习全套</button></div>',
    );
    all("[data-check]", panel).forEach((b) => (b.onclick = () => exercise(+b.dataset.check)));
    if ($("retry"))
      $("retry").onclick = () => {
        wrong.forEach((i) => {
          picks[i] = null;
        });
        save("picks", picks);
        practiceCount();
        exercise(wrong[0]);
      };
    if ($("carry")) $("carry").onclick = () => exercise(Q.findIndex((q, i) => !Number.isInteger(picks[i])));
    $("clearQ").onclick = () => {
      picks = [];
      save("picks", []);
      practiceCount();
      exercise(0);
    };
  }
  $("practice").onclick = $("start").onclick = () =>
    total() === Q.length ? summary() : exercise(lastPractice);
  $("import").onclick=()=>importDoc(missing[0]||"meeting");
  function importDoc(docId){
      openPop("导入一份原文",
        '<select aria-label="选择文件" id="docSelect">'+docIds.map(id=>'<option value="'+id+'" '+(id===docId?'selected':'')+'>'+e(docs[id].title)+'</option>').join('')+'</select>'+
        '<p>粘贴完整正文，或选择已保存的 HTML、TXT 文件。页面在本机按原段校验，图片无需粘贴。</p>'+
        '<div class="subdued">'+link(docId,'查看原文')+'</div><input aria-label="选择文件" type="file" accept=".html,.htm,.txt,text/plain,text/html" id="sourceFile"><textarea id="paste" placeholder="在这里粘贴全文…" aria-label="粘贴原文"></textarea><div class="notice" id="warning" aria-live="polite"></div><button class="action" id="applyText">校验并导入</button>');
      $("docSelect").onchange=ev=>importDoc(ev.target.value);
      $("sourceFile").onchange = async (ev) => {
        try {
          const f = ev.target.files[0];
          if (!f) return;
          if (f.size > 8 * 1024 * 1024) throw Error("文件较大，请使用纯文本。");
          let text = await f.text();
          if (/\.html?$/i.test(f.name)) {
            text = ReadingSource.extract(text);
          }
          $("paste").value = text;
          $("warning").textContent = "";
        } catch (x) {
          $("warning").textContent = x.message;
        }
      };
      $("applyText").onclick = () => {
        try {
          const text = $("paste").value;
          ReadingSource.importText(data,docId,text);
          location.reload();
        } catch (err) {
          $("warning").textContent = err.message;
        }
      };
    };
  $("status").textContent =
    ("已核对 "+(docIds.length-missing.length)+" / 4 份材料") + (writable ? "　·　星标、标色和联练进度保存在本机浏览器" : "　·　本次记录仅在本页有效");
  document.title="扩大内需、就业优先与宏观政策 · 核心 "+cards.length+" 条";
  render();
  practiceCount();
  setCurrent(1);
  function selectedSection() {
    const n = Number(location.hash.match(/^#p(\d{1,2})$/)?.[1]);
    return n <= meta.length ? n : null;
  }
  const selected = selectedSection();
  if (!selected && read("last", 1) > 1 && read("last", 1) <= M.length) {
    const n = read("last", 1);
    const btn = node("button", "compact resume");
    btn.textContent = "上次读到第" + n + "节 ›";
    btn.onclick = () => go(n);
    $("byline").append(btn);
  }
  function openReader(target, k) {
    const direct=target==="direct";
    const point=direct && linkedPoint(data);
    $("quick").hidden=true;
    book.hidden=false;
    if((!direct||point) && mode!=="mark"){
      mode="mark";
      visible.clear();
      render();
    }
    resize();
    const n=point ? point[0] : direct ? selectedSection() : Number(target);
    if(point)k=point[1];
    if(n && M[n-1]){
      go(n);
      if(Number.isInteger(k) && topics(M[n-1]).includes(k)){
        focusNav.reveal(cardFor(n,k),true);
      }
    } else {
      setCurrent(1);
      window.scrollTo(0,0);
      if(target==="references")showLibrary();
      else if(target==="exams")exams();
      else if(target==="practice")$("practice").click();
      else if(target==="stars")$("onlyStars").click();
    }
    if(direct)pins.sync();
  }
  window.addEventListener("hashchange", () => {
    if(linkedPoint(data)||location.hash==="#read")openReader("direct");
    else if(selectedSection() || location.hash==="#starred"){
      if(book.hidden) openReader("direct");
      else if(selectedSection())go(selectedSection());
    }else if(location.hash==="#core"&&!book.hidden)openRecall();
  });
  book.dataset.source = isFull ? "source" : missing.length===4 ? "memo":"mixed";
  pocket.attach(openReader);
}
