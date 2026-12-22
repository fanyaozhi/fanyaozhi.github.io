"use strict";
function startEmergency(data,source,pocket){
  const { meta, refs: R, tests: Q, core } = data;
  const M=meta;
  const priorities = new Map(
    [...core.first, ...core.related].map(([id, label, topics]) => [id, { label, topics }]),
  );
  const tier = (r) => (core.first.some(([id]) => r.id === id) ? "核心" : "");
  const topics = r => priorities.get(r.id).topics;
  const isFull = !!meta[0].text;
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
    e(k==="moe"?R.main[1]: k==="outline"?data.print.outline:k==="fifteen2"?data.print.fifteen:R[k][1]) +
    '">' +
    e(label || R[k][0]) +
    " ↗</a>";
  const jumpLink = (n, label) =>
    '<button class="jumper" data-go="' + n + '">' + (label || heading(M[n - 1])) + "</button>";
  const memKey = "gx_emergency.v1.";
  let writable = true;
  const viewKey = M.filter(r=>r.text).map(r=>r.id).join("-")||'memo';
  const storageKey=k=>memKey+((/^ink\.|^pins\.(original|outline)/.test(k))?viewKey+".":"")+k;
  function read(k, d) {
    try {
      return JSON.parse(localStorage.getItem(storageKey(k))) ?? d;
    } catch (x) {
      writable = false;
      return d;
    }
  }
  function save(k, v) {
    try {
      localStorage.setItem(storageKey(k), JSON.stringify(v));
    } catch (x) {
      writable = false;
    }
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
  const paragraphs = M.map((r, i) => (r.text || r.memo));
  const sourceText = paragraphs.map((parts) => parts.join(""));
  function heading(r){return "第"+r.id+"节"}
  const cards=core.recall.map(([n,k],index)=>({n,k,index,item:M[n-1].items[k]}));
  const cardFor=(n,k)=>cards.find(c=>c.n===n && c.k===k);
  for (const r of M) {
    for (const item of r.items) {
      const answer = item.duty ? item.answer + " → " + item.duty : item.answer;
      const end = answer.endsWith("。") ? "" : "。";
      item.good = "<b>" + focusText(answer, item.words, e) + "</b>" + end;
    }
  }
  const pins = Highlights.create({
    meta: M,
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
      '<div class="note-actions">'+studyDetails(item,R,e)+
      '<div class="note-tools">'+pins.button(n,k)+'<button class="fold-note">收起</button></div></div>';
    return panel;
  }
  $("retrySource").onclick = () => location.reload();
  $("byline").textContent="全部 "+M.length+" 节　·　10 条核心考点";
  $("primary").innerHTML=(isFull?"第 1 至 7 节保留讲话正文。":"当前显示主文提要。")+"第 8 至 18 节对读配套文件。 "+link("main","主文出处");
  $("sources").innerHTML = Object.keys(R).filter(k=>k!=="main")
    .map((k) => link(k))
    .join("");
  one(".offline").hidden = isFull;
  if (source.manual) {
    $("primary").insertAdjacentHTML("beforeend", '　<button id="forget" class="compact">移除导入</button>');
    $("forget").onclick = () => {
      try {
        localStorage.removeItem(ReadingSource.key);
      } catch (x) {}
      location.reload();
    };
  }
  function term(target, story, i, j, pair, task, r) {
    const w = node("span", "term"),
      em = node("em");
    const s = story.slice(i, j);
    const point = r.items[pair];
    w.classList.toggle("annotated",!!point.words.length);
    const words = r.text || task === 0 || point.duty ? point.words : [];
    em.innerHTML = focusText(s, words, e);
    if (r.id===6 && point.duty && task===1) {
      if (!r.text) {
        // 提要以“主体 → 职责”显示。保留原问题的字位，切到通读、自测和标色时仍可访问。
        const pivot=s.indexOf("谁")+1;
        em.innerHTML='<span class="role-ask">'+e(s.slice(0,pivot))+'</span>'+
          focusText(s.slice(pivot,-1),words,e)+'<span class="role-ask">'+e(s.slice(-1))+'</span>';
      } else if(s.includes("、")) {
        em.innerHTML=s.match(/[^、]+、?/g).map(part=>'<span class="word-group">'+
          focusText(part,words,e)+'</span>').join("");
      }
    }
    if (!r.text && r.id===8 && point.words.length && task===0) {
      const to=s.indexOf("向");
      em.innerHTML='<span class="transition-from">'+e(s.slice(0,to))+'</span>'+
        '<span class="transition-to">'+focusText(s.slice(to),words,e)+'</span>';
    }
    // 职责配对题保留题眼，原文遮职责，提要遮主体。
    w.classList.toggle("key", !!one(".essential", em) && (!point.duty || task === 0));
    w.dataset.pair = pair;
    w.dataset.task = task;
    w.dataset.term = terms.length;
    em.style.whiteSpace = s.length <= 7 ? "nowrap" : "normal";
    w.append(em);
    target.append(w);
    terms.push({ w, em, task, r, s });
  }
  function markup(p,r,part,story,spans,{from,to,k}) {
    p.className="passage";
    const role=r.id===6 && k!==null;
    p.classList.toggle("role-clause",role);
    let last=from, target=p;
    if(role && r.text){
      target=node("span","role-actor");
      p.append(target);
    }
    for(const [i,a,b,pair,task] of spans){
      if(i!==part || a<from || a>=to)continue;
      if(b>to)throw Error("关键词跨段 "+r.id);
      if(role && r.text && task===0 && target.classList.contains("role-actor")){
        target=node("span","role-action");
        p.append(target);
      }
      target.append(document.createTextNode(story.slice(last,a)));
      term(target,story,a,b,pair,task,r);
      last=b;
    }
    target.append(document.createTextNode(story.slice(last,to)));
    if(!r.text)p.dataset.hint=r.items[part].short;
    if(p.textContent!==story.slice(from,to))throw Error("标注校验未通过 "+r.id);
  }
  function addText(article,r,story,i) {
    const paragraph=node("div","original-paragraph");
    const slices=studyParts(r,i,story);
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
    const part={1:"一　《提高防灾减灾救灾能力》",8:"二　防灾方向与政策原文",12:"三　应急管理与基层能力",15:"四　法律与国家总体预案"}[r.id];
    if(part){const lead=node("h2","partHead");lead.textContent=part; pane.append(lead)}

    row.dataset.ix = r.id;
    const a=node("article");
    row.setAttribute("aria-labelledby", "title" + r.id);
    const full=!!r.text;
    const original = paragraphs[r.id - 1];
    a.innerHTML =
      '<div class="line"><h2 id="title' +
      r.id +
      '">' +
      heading(r) +
      "</h2>" +
      ('<span class="topic">' + e(r.title) + "</span>") +
      "<small>" +
      (full?(r.id<=7?"主文原文":"文件原段"):"背诵提要") +
      "</small></div>";
    a.insertAdjacentHTML("beforeend",'<div class="docline"><span>'+e(r.loc)+'</span>'+link(r.ref==="moe"?"main":r.ref,"看原文")+(r.more||[]).map(k=>link(k,({"code":"法典第119条","law":"应对法","plan":"总体预案","pol":"政绩观第23则"})[k])).join("")+'</div>');
    if(r.id===1 && full)a.insertAdjacentHTML("beforeend",'<div class="imprint"><strong>提高防灾减灾救灾能力</strong>习近平</div>');
    original.forEach((story,i)=>addText(a,r,story,i));
    const origin = node("p");
    origin.className = "origin";
    origin.removeAttribute("style");
    if(r.id===7){origin.textContent="习近平在二十届中央政治局第二十五次集体学习时的讲话 · 2026 年 4 月 28 日";a.append(origin)}
    for(const extract of r.extra||[]){
      if(!extract.text)continue;
      const more=node("details","excerpt");
      const summary=node("summary");
      summary.textContent="对读原段 · "+R[extract.ref][0].split(" · ")[0];
      more.append(summary);
      const words=r.items.flatMap(item=>item.words);
      for(const text of extract.text){
        const p=node("p");
        p.innerHTML=focusText(text,words,e);
        for(const word of all(".essential",p)){
          const k=r.items.findIndex(it=>it.words.includes(word.textContent));
          if(k<0)continue;
          word.onclick=()=>{if(mode==="mark")focusNav.reveal(cardFor(r.id,k),true)};
        }
        more.append(p);
      }
      a.append(more)
    }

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
  M.forEach(bind);
  const focusNav=studyNavigator(cards,book,bar,pins);
  $("coreIndex").onclick=openRecall;
  $("returnTen").onclick=$("openRecall").onclick=openRecall;
  $("library").onclick=showLibrary;
  $("crosswalk").onclick=exams;
  function showLibrary(){
     const links=[['moe',[1,2,3,4,5,6,7],'讲话全文，按原文顺序分为七节。图注不计入正文。'],['old',[8],'第一部分“总体要求”。'],['eco2',[9],'“维护生态安全”段。'],['code',[9],'第 119 条。'],['fifteen2',[10],'第51项。公共安全治理的转型方向。'],['outline',[11],'第五十三章第三节。三种能力与基层应消一体。'],['early',[12],'应急管理的职责、使命和四个精准。'],['base',[13,14],'第 1、4、5、9、11、13、15 项。'],['law',[15,16,17,18],'看第2至5、16至18、63至65、70至72条。'],['plan',[16,17,18],'第1.3、3.2、3.3部分。分类、预警、响应与指挥。']];
     openPop("原文文件与定位",'<p class="subdued">点文件名打开原文页面，点节号回到标注。原文和整理提要在每节右上角分别注明。</p>'+links.map(([k,ids,why])=>'<div class="refEntry">'+link(k)+'<p>'+e(why)+'</p>'+ids.map(id=>jumpLink(id,'第'+id+'节')).join("")+'</div>').join(""));
  }
  function exams(){
    const items=[
      ['guo','2027 国考第 10 题 · 选正确项','A 把转变方向写反。B 对应环境应急的分级负责、属地为主、部门协同。C 把下沉写成向上归集。D 换掉地区，漏了关键设施的限定。',[8,9,5,2]],
      ['zj','2027 浙江 C 卷第 8 题 · 数正确项','第⑤项把事前预防换成了事后恢复。注意判断题目问的是治理重心。',[2]],
      ['tj','2027 天津第 10 题 · 选正确项','A 把规划环节说成事后管理。B 把力量引向城市。C 调换了统筹与牵头的主体。',[2,5,6]],
      ['gx26','2026 广西第 8 题 · 选不恰当项','问的是总体国家安全观。C 对公共安全治理转型方向的表述有误。真正的方向是事前预防。换一个治理对象，仍可考相同的方向。',[10,2]]
    ];
    openPop("真题对照",'<p class="subdued">下列为回忆卷的判断点归纳。广西的题目早于这篇讲话，属于同一政策方向。</p>'+items.map(([k,title,why,ids])=>'<div class="refEntry">'+link(k,title)+'<p>'+e(why)+'</p>'+ids.map(id=>jumpLink(id,M[id-1].title)).join("")+'</div>').join("")+'<button class="action" id="quizNow">练国考第 10 题</button>');
    $("quizNow").onclick=()=>exercise(0);
  }
  function connectRepeatedTerms() {
    for (const row of rows) {
      const ids = all(".term", row)
        .map((t) => +t.dataset.term)
        .sort((a, b) => terms[b].s.length - terms[a].s.length);
      for (const i of ids) {
        const a = terms[i];
        a.echo = [];
        if (a.s.length < 2) continue;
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

  $("tail").textContent="国考、浙江、天津按 2027 招录年度，广西按 2026 招录年度。原文和题例链接见下方。";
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
  all("nav button").forEach(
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
      go(n);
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
        '<button class="compact" id="firstidx">核心 ' + core.first.length + ' 节</button><button class="compact" id="relatedidx">配套 ' + core.related.length + ' 节</button>' +
        '<button class="compact" id="examidx">国考第 10 题关联</button><button class="compact" id="commonidx">易混搭配</button></div>' +
        '<div class="toc-shortcuts"><button class="linkbtn" id="tocRecall">只看核心 10 条 ›</button>' +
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
            if (
              (subset === "exam" && ![2,5,8,9].includes(r.id)) ||
              (subset === "common" &&
                ![3,4,6,8,9,11,12,13,14,15,16,17,18].includes(r.id))
            )
              return "";
            let index = (
              r.n +
              heading(r) +
              r.title +
              r.loc + R[r.ref][0] +
              (priorities.get(r.id)?.label || "") +
              sourceText[r.id - 1] +
              r.items.map((v) => [v.short,v.good,v.bad,v.why,v.title,v.tip].join(" ")).join(" ")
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
              (topics(r).length ? topics(r).length+" 组核心　·　" : "") +
              e(
                (priorities.get(r.id)?.topics.length ? priorities.get(r.id).topics.map((k) => r.items[k]) : r.items)
                  .map((v) => v.short)
                  .slice(0, 4)
                  .join(" / "),
              ) +
              "</small></button>"
            );
          })
          .join("") || '<p class="subdued">没有匹配结果。可试试“叫应”或“预警”。</p>';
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
      i === 0 ? "2027 国考行政执法卷 · 第 10 题 · 粉笔网友回忆版" : "广西备考 · 自拟变式 " + i + " / " + (Q.length - 1);
    const links=i===0?[8,9,5,2]:[n];
    const stat = "已做 " + total() + " / " + Q.length + "　答对 " + right() + " 题";
    openPop(
      "跨节联练　" + num(i + 1) + " / " + Q.length,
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
            links.map((k) => jumpLink(k)).join("") +
            (i===0?link("eco2","B 项出处"):link(M[n-1].ref,"核对原文")) +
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
            (j === 0 ? "国考第10题" : "自拟 · " + heading(M[q[0] - 1])) +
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
  if (!isFull)
    $("import").onclick = () => {
      openPop(
        "将自己的全文配上批注",
        '<p>可选择保存的 HTML 或 TXT，也可以粘贴全文。请粘贴《提高防灾减灾救灾能力》完整正文，保留原段落。</p><p class="subdued">' +
          link("main", "查看《求是》原文") +
          '　只在本机读取。校验通过后会自动应用红字、旁批和遮词。</p><input aria-label="选择文件" type="file" accept=".html,.htm,.txt,text/plain,text/html" id="sourceFile"><textarea id="paste" placeholder="在这里粘贴全文…" aria-label="粘贴原文"></textarea><div class="notice" id="warning" aria-live="polite"></div><button class="action" id="applyText">校验并导入</button>',
      );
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
          ReadingSource.parse(text, source.originalMeta);
          localStorage.setItem(ReadingSource.key, text);
          location.reload();
        } catch (err) {
          $("warning").textContent = err.message;
        }
      };
    };
  $("status").textContent =
    source.via + (writable ? "　·　星标、标色和联练进度保存在本机浏览器" : "　·　本次记录仅在本页有效");
  document.title="防灾减灾救灾与应急管理 · 核心 10 条";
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
    book.hidden=false;
    if(!direct && mode!=="mark"){
      mode="mark";
      visible.clear();
      render();
    }
    resize();
    const point=direct && linkedPoint(data);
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
      else if(target==="stars")$("onlyStars").click();
    }
    if(direct)pins.sync();
  }
  window.addEventListener("hashchange", () => {
    if(linkedPoint(data) || location.hash==="#read")openReader("direct");
    else if(selectedSection() || location.hash==="#starred"){
      if(book.hidden) openReader("direct");
      else if(selectedSection())go(selectedSection());
    }else if(location.hash==="#core"&&!book.hidden)openRecall();
  });
  book.dataset.source = isFull ? "source" : "memo";
  pocket.attach(openReader);
}
