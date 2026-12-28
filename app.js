"use strict";
(() => {
  const $ = (selector) => document.querySelector(selector);
  const main = $("#main"),
    dialog = $("#dialog"),
    warning = $("#warning");
  const esc = (value) =>
    String(value ?? "").replace(
      /[&<>"']/g,
      (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
    );
  const paths = {
    bulb: "M8 16c0-3-3-3.5-3-8a7 7 0 0 1 14 0c0 4.5-3 5-3 8Z M9 19h6m-5 3h4m-2-6v-5l2-2m-2 2-2-2",
    calendar:
      "M7 2v4m10-4v4M3 9h18M5 4h14a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM8 15l3 3 5-6",
    forward: "M4 12h16m-7-7 7 7-7 7",
    cycle: "M3 10a9 9 0 0 1 15-5l3 3m0-6v6h-6m6 6a9 9 0 0 1-15 5l-3-3m0 6v-6h6",
    moon: "M21 13a9 9 0 1 1-10-10 8 8 0 0 0 10 10Z",
    sun: "M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1",
    upload: "M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5",
    lock: "M5 10h14v11H5zm3 0V7a4 4 0 1 1 8 0v3m-4 5v2",
    play: "M6 4l13 8-13 8V4Z",
    shuffle:
      "M3 6h2c5 0 9 12 14 12h2m-3-3 3 3-3 3M3 18h2c2 0 3.5-1.7 5-3.8m4-4.6C15.5 7.5 17 6 19 6h2m-3-3 3 3-3 3",
    book: "M12 6Q7 3 2 5v15q5-2 10 1 5-3 10-1V5q-5-2-10 1v15",
    chart: "M3 4v16h18M7 15l4-5 4 3 6-8M16 5h5v5",
    stack: "M12 3l10 5-10 5L2 8l10-5ZM2 12l10 5 10-5M2 16l10 5 10-5",
    flame:
      "M12 22C4 22 1 13 8 7c0 3 2 4 2 4 3-3 2-7 1-9 12 7 12 20 1 20ZM12 22c-4.8-1-1.5-6.5.5-8 2 2 4.3 7-.5 8Z",
    list: "M8 5h13M8 12h13M8 19h13M3 5h.5M3 12h.5M3 19h.5",
    page: "M4 3h16v18H4zM8 8h8M8 12h6M8 16h5",
    target: "M20 11a8.5 8.5 0 1 1-7-7M16 12a4.5 4.5 0 1 1-4-4M11.5 12.5 21 3m-4 1v3h4",
    help: "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM9 9a3 3 0 1 1 5 2.3c-1 1-2 1-2 3M12 17h.01",
    briefcase:
      "M4 7h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2ZM8 7V4h8v3M2 12q10 4 20 0M12 12v4",

    plus: "M12 5v14M5 12h14",
    close: "M6 6l12 12M18 6L6 18",
    down: "M5 9l7 7 7-7",
    left: "M14.5 5l-7 7 7 7",
    right: "M9 5l7 7-7 7",
    settings:
      "M4 7h8m4 0h4M4 17h3m5 0h8M16 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0ZM12 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Z",
    note: "M13 5H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7M9 15l1-4 9-9 3 3-9 9-4 1Z",
    star: "m12 2 3.15 6.42 7.06 1.04-5.11 4.97 1.2 7.03L12 18.15l-6.3 3.31 1.2-7.03-5.11-4.97 7.06-1.04L12 2Z",
    pause: "M8.5 5.5v13m7-13v13",
    clock: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 7v5l3 2",
    grid: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
    check: "M4 12l5 5L20 6",
    db: "M4 6c0 5 16 5 16 0s-16-5-16 0v12c0 5 16 5 16 0V6M4 12c0 5 16 5 16 0",
    keyboard:
      "M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM6 9h.2m3.8 0h.2m3.8 0h.2M18 9h.2M6 12h.2m3.8 0h.2m3.8 0h.2m3.8 0h.2M8 15h8",
    checkbook: "M5 3h14v18H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM3 17h16M8 10l2 2 5-5",
    mark: "M5 5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16l-7-4-7 4V5Z",
    copy: "M9 9h12v12H9zM15 6V3H3v12h3",
    back: "M20 12H4m7-7-7 7 7 7",
    search: "M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0ZM16 16l6 6",
    reset: "M3 4v6h6M3 10a9 9 0 1 1 1 7",
    download: "M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5",
    tick: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM8 12l2.5 2.5L16 9",
  };
  const icon = (key, sz = 18) =>
    `<svg width="${sz}" height="${sz}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${paths[key]}"/></svg>`;
  const button = (action, label, cls = "", attrs = "") =>
    `<button type="button" class="${cls}" data-action="${action}" ${attrs}>${label}</button>`;
  const pad = (n) => String(n).padStart(2, "0");
  const clock = (ms) => {
    const n = Math.floor(ms / 1000);
    return (
      (n >= 3600 ? pad(Math.floor(n / 3600)) + ":" : "") + pad(Math.floor(n / 60) % 60) + ":" + pad(n % 60)
    );
  };
  const date = (time) =>
    new Intl.DateTimeFormat("zh-CN", {
      month: "long",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(time);
  const fail = (msg) => {
    warning.hidden = false;
    warning.textContent = msg;
  };
  let toastTimeout;
  function toast(msg) {
    const t = $("#toast");
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => (t.hidden = true), 2250);
  }
  let bank,
    byId,
    kind,
    state,
    db,
    page = "dashboard",
    book,
    politics,
    lastTick = 0,
    shownReport = null,
    restoreCandidate = null;
  let proposal = null,
    onlyWrong = false,
    selectedSubject = "",
    listTick = 0;
  const filter = { tab: "all", subject: "", search: "" };
  let subset = [];
  const mark = (id) => (state.marks[id] ||= {});
  const currentId = () => state.current?.ids[state.current.index];
  const here = () => byId.get(currentId());
  const automatic = (s) => s.mode === "each";

  // 题目来自仓库。浏览器仅保存以题号关联的个人资料和作答快照。
  function openStore() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open("gx-wrong-book-v1:" + location.pathname.replace(/index\.html$/, ""), 1);
      request.onupgradeneeded = () => request.result.createObjectStore("profiles");
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        db = request.result;
        const get = db.transaction("profiles").objectStore("profiles").get(kind);
        get.onsuccess = () => resolve(get.result);
        get.onerror = () => reject(get.error);
      };
    });
  }
  function save() {
    if (!db || kind === "unavailable") return;
    const failed = () => fail("保存失败，请先在“数据备份”中导出当前记录。");
    try {
      const tx = db.transaction("profiles", "readwrite");
      tx.onabort = failed;
      tx.objectStore("profiles").put(state, kind);
      tx.commit?.();
    } catch {
      failed();
    }
  }
  function syncBank() {
    const s = state.current;
    if (!s) return;
    const id = currentId();
    s.ids = s.ids.filter((qid) => byId.get(qid)?.options.length === s.order[qid].length);
    if (!s.ids.length) state.current = null;
    else s.index = Math.max(0, s.ids.indexOf(id));
  }
  function tick() {
    const s = state.current,
      id = currentId(),
      now = performance.now();
    if (lastTick && s && id) s.times[id] = (s.times[id] || 0) + now - lastTick;
    lastTick = page === "practice" && id && !s.grades[id] && !dialog.open && !document.hidden ? now : 0;
    if (s) {
      const elapsed = clock(Quiz.summary(s).ms);
      document.querySelectorAll("[data-timer]").forEach((el) => (el.textContent = elapsed));
    }
  }
  function stopClock() {
    tick();
    lastTick = 0;
  }
  function popup(title, body, wide = false) {
    stopClock();
    dialog.className = wide ? "wide" : "";
    dialog.innerHTML = `<header class="row spread"><h2 id="dialog-title">${esc(title)}</h2>
      ${button("close", icon("close", 21), "icon-only", 'aria-label="关闭"')}</header>${body}`;
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
    save();
  }
  function close() {
    if (dialog.open) dialog.close();
  }
  dialog.addEventListener("close", () => {
    restoreCandidate = null;
    tick();
  });
  dialog.addEventListener("click", (e) => {
    if (e.target === dialog) {
      const r = dialog.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) close();
    }
  });
  function controls(id, learned = false) {
    const m = state.marks[id] || {},
      attr = `data-id="${id}"`;
    return `<div class="row qtools">
      ${button("star", icon("star") + (m.star ? "已收藏" : "收藏"), m.star ? "starred" : "", attr + ` aria-pressed="${!!m.star}"`)}
      ${button("note", icon("note") + (m.note ? "看笔记" : "笔记"), m.note ? "blue" : "", attr)}
      ${learned ? button("master", icon("tick") + (m.mastered ? "已掌握" : "标为掌握"), m.mastered ? "green" : "", attr) : ""}
    </div>`;
  }

  const unique = (items) => [...new Set(items)];
  const analysisErrors = ["审题错误", "公式错误", "计算错误"];
  const attr = (key, value) => `data-${key}="${esc(value)}"`;
  const desc = (s) => `<span class="muted">${esc(s)}</span>`;
  const meta = (label, value) =>
    `<div class="meta"><span>${label}</span><div class="prose">${esc(value)}</div></div>`;
  const answered = (s) => s.ids.filter((id) => (automatic(s) ? s.grades[id] : s.picks[id])).length;
  const marked = (q) => state.marks[q.id] || {};
  const due = (q) => !marked(q).due || marked(q).due <= Date.now();
  const isFrequent = (q) => marked(q).wrong >= state.prefs.frequent;
  const inProgress = () => state.current && state.current.ids.some((id) => state.current.picks[id]);
  const modes = { each: "逐题练习", all: "整组练习" };
  const tabs = {
    all: "全部",
    due: "今日待练",
    new: "新收录",
    wrong: "待复习",
    progress: "巩固中",
    mastered: "已掌握",
    frequent: "高频错题",
    star: "我的收藏",
  };
  const bucket = (q) =>
    marked(q).mastered ? "mastered" : !marked(q).attempts ? "new" : marked(q).streak ? "progress" : "wrong";
  function group(key) {
    if (key === "all") return bank;
    if (key === "due") return bank.filter(due);
    if (key === "frequent") return bank.filter(isFrequent);
    if (key === "star") return bank.filter((q) => marked(q).star);
    return bank.filter((q) => bucket(q) === key);
  }
  // 图形题仅允许引用题库内的 PNG，其他内容一律按普通文本处理。
  const localFigure = (line) =>
    /^!\[([^\]\r\n]+)\]\((question-bank\/figures\/[\w-]+\/[\w-]+\.png)\)$/.exec(line);
  const isFigure = (q) => q.subject === "判断推理" && q.chapter === "图形推理";
  const figureNumber = (q, i) => q.source?.match(/^图推专项第(\d+)题/)?.[1] || String(i + 1);
  function questionText(value, compact = false, zoom = false) {
    return value.split("\n").map((line) => {
      const image = localFigure(line);
      if (!image) return esc(line);
      if (compact) return "";
      const img = `<img class="question-figure" src="./${image[2]}" alt="${esc(image[1])}">`;
      return zoom ? `<a class="figure-zoom" href="./${image[2]}" target="_blank" rel="noopener" title="查看大图">${img}</a>` : img;
    }).join("\n").trimEnd();
  }
  function choices(q, s, review) {
    const id = q.id,
      order = s.order[id],
      pick = s.picks[id] || "",
      grade = s.grades[id];
    const fixed = grade || review;
    return `<div class="options ${q.type === "multiple" ? "multi" : ""}" role="group" aria-label="${Quiz.types[q.type]}选项">${[
      ...order,
    ]
      .map((key, i) => {
        const letter = "ABCDEFGH"[i],
          chosen = pick.includes(key);
        const right = fixed && (grade?.answer || q.answer).includes(key),
          wrong = fixed && chosen && !right;
        const style = fixed ? (right ? "correct" : wrong ? "wrong" : "") : chosen ? "chosen" : "";
        const tag = right ? (chosen ? "正确答案" : "正确选项") : wrong ? "选择错误" : "";
        return button(
          "select",
          `<span class="letter">${letter}</span><span class="option-text">${questionText(q.options["ABCDEFGH".indexOf(key)])}</span>
        ${tag ? `<span aria-label="${tag}" class="sign">${icon(right ? "check" : "close", 19)}</span>` : ""}`,
          "option " + style + (chosen ? " mine" : ""),
          `data-choice="${letter}" aria-pressed="${chosen}" ${fixed ? "disabled" : ""}`,
        );
      })
      .join("")}</div>`;
  }
  function statsHtml(arr, cls = "") {
    return `<div class="stats ${cls}">${arr.map(([val, name, cl]) => `<div><b class="${cl || ""}">${esc(val)}</b><span>${name}</span></div>`).join("")}</div>`;
  }
  function answerStats(q, s) {
    const id = q.id,
      g = s.grades[id],
      order = s.order[id];
    const prior = Quiz.previous(
      s.finished ? state.history.slice(state.history.indexOf(s) + 1) : state.history,
      id,
    );
    const show = (pick) => Quiz.display(order, pick);
    return statsHtml([
      [show(g?.answer || q.answer), "正确答案", "green"],
      [g ? show(g.pick) : "未答", "你的答案", g ? (g.right ? "green" : "red") : ""],
      [show(prior.pick) || "—", "上次答案"],
      [clock(s.times[id] || 0), "本题用时", "blue"],
      [prior.wrong + (g?.right === false ? 1 : 0), "累计答错"],
    ]);
  }
  function analysisBody(q) {
    if (isFigure(q)) {
      return q.analysis.split("\n").map((line) =>
        localFigure(line) ? questionText(line, false, true) : `<p class="prose">${esc(line)}</p>`
      ).join("");
    }
    // 解析中的表格沿用阅读材料的标题和制表符格式，普通解析保留原来的换行。
    const blocks = q.analysis.includes("\t") ? q.analysis.split("\n\n") : [q.analysis];
    return blocks.map((block) => {
      if (/^表\d+ /.test(block) && block.includes("\t")) return materialBody(block, q.id);
      const text = esc(block)
        .replace(/^【(?:具体错因|注意事项)】.+$/gm, '<strong class="red review-note">$&</strong>')
        .replace(/^(?:【速算笔记】.+|【考场速算】)$/gm, '<strong class="red">$&</strong>')
        .replace(/^【常规算法】$/gm, "<strong>$&</strong>");
      return `<p class="prose">${text}</p>`;
    }).join("");
  }
  function explain(q, s) {
    const id = q.id, m = marked(q), order = s.order[id];
    const errorType = q.subject === "资料分析" && analysisErrors.includes(q.chapter);
    const topics = unique([...(errorType ? [] : [q.chapter]), ...(q.tags || [])]);
    return `<div class="explanation">
      ${page === "figures" ? "" : answerStats(q, s)}
      <div class="row spread"><h3>${page === "figures" ? "答案 " + esc(q.answer) + " · " + esc(q.tags?.[0] || q.chapter) : "解析"}</h3>${button("master", icon("tick") + (m.mastered ? "已掌握" : "标为掌握"), m.mastered ? "green" : "quiet", attr("id", id))}</div>
      ${analysisBody(q)}
      ${q.optionAnalysis ? [...order].map((key, i) => (q.optionAnalysis[key] ? `<div class="why"><b class="${q.answer.includes(key) ? "green" : ""}">${"ABCDEFGH"[i]}</b>${esc(q.optionAnalysis[key])}</div>` : "")).join("") : ""}
      ${q.trap ? `<div class="trap"><b>易错点</b>${esc(q.trap)}</div>` : ""}
      ${q.legalBasis ? meta("依据", q.legalBasis) : ""}
      ${errorType ? meta("错因", q.chapter) : ""}
      ${topics.length ? meta("考点", topics.join(" · ")) : ""}
      ${q.source ? meta("来源", q.source) : ""}
      ${m.note ? meta("笔记", m.note) : ""}
    </div>`;
  }
  function chapterButton(subject, items, topic) {
    const rows = items.filter((q) => q.chapter === topic);
    const n = rows.reduce((n, q) => n + (marked(q).attempts || 0), 0);
    const w = rows.reduce((n, q) => n + (marked(q).wrong || 0), 0);
    const score = n ? "正确率 " + Math.round(100 * (1 - w / n)) + "% · " : "";
    return button(
      "subject",
      `<span>${esc(topic)}</span><span>${score}${rows.length} 题${rows.length ? "　›" : ""}</span>`,
      "spread",
      attr("sub", subject) + " " + attr("chapter", topic) + (rows.length ? "" : " disabled"),
    );
  }
  function homeView() {
    if (!bank.length)
      return `<section class="hero"><div class="hero-body">
      <h1>行测</h1><p>还没有收录行测题目。</p>
      <div class="row hero-actions">${button("help", icon("plus", 17) + "如何添加错题", "btn primary")}</div>
      </div></section>`;
    const total = bank.length,
      queue = group("due"),
      mastered = group("mastered").length,
      current = state.current;
    const attempts = bank.reduce((a, q) => a + (marked(q).attempts || 0), 0);
    const wrong = bank.reduce((a, q) => a + (marked(q).wrong || 0), 0);
    const stats = [
      ["stack", "全部错题", total, "all"],
      ["clock", "今日待练", queue.length, "due"],
      ["tick", "已掌握", mastered, "mastered"],
      [
        "chart",
        "重练正确率",
        attempts ? Math.round((100 * (attempts - wrong)) / attempts) + "%" : "—",
        "history",
      ],
    ];
    const subjects = unique(bank.map((q) => q.subject));
    return `<section class="hero">
      <div class="hero-body">
        <div class="row"><h1>行测</h1></div>
        <p>${
          current
            ? `上次练习已完成 <b>${answered(current)} / ${current.ids.length}</b> 题`
            : queue.length
              ? `今天有 <b>${queue.length}</b> 道题待复习。`
              : "今天的复习已完成，可以随机巩固一下。"
        }</p>
        <div class="row hero-actions">
          ${button(current ? "resume" : "start", icon("play", 17) + (current ? "继续上次练习" : queue.length ? "开始复习" : "自由练习"), "btn primary", attr("group", queue.length ? "due" : "all"))}
          ${button("random", icon("shuffle", 18) + "随机练习 " + Math.min(total, 10) + " 题", "btn soft")}
        </div>
      </div>
      <div class="overview">${stats
        .map(([symbol, label, value, tab], i) =>
          button(
            tab === "history" ? "history" : "filter",
            `<span class="tint tone${i}">${icon(symbol, 23)}</span><span><small>${label}</small><strong>${value}</strong></span>`,
            "metric",
            attr("tab", tab),
          ),
        )
        .join("")}</div>
    </section>
    ${politics ? `<section class="card pol-entry">
      <div><h2>政治理论 · 2027 国考行政执法卷</h2>
      <small>${politics.items.length} 道原题　逐项解析 · 判断练习 · 背诵卡片 · 广西变式</small></div>
      <div class="row">${button("p-open", "逐题精读", "btn soft")}
      ${button("p-start", "整套计分练习", "btn primary")}</div>
    </section>` : ""}
    <section class="card pol-entry pol-reader-entry" aria-labelledby="political-reading">
      <h2 id="political-reading">政治理论 · 原文精读</h2>
      <div class="pol-book" role="group" aria-labelledby="zhengji-title">
        <div>
          <h3 id="zhengji-title">《树立和践行正确政绩观》</h3>
          <small>全 27 则 · 红蓝旁批 · 自选标色 · 遮词自测</small>
        </div>
        <div class="row">
          <a href="./zhengji/?mode=quiz" class="btn soft">遮词自测</a>
          <a href="./zhengji/" class="btn primary">进入精读</a>
        </div>
      </div>
      <div class="pol-book" role="group" aria-labelledby="emergency-title">
        <div>
          <h3 id="emergency-title">《防灾减灾救灾与应急管理》</h3>
          <small>全 18 节 · 10 条核心考点 · 10 道联练题</small>
        </div>
        <div class="row">
          <a href="./emergency/" class="btn soft">核心速背</a>
          <a href="./emergency/#quiz" class="btn soft">遮词自测</a>
          <a href="./emergency/#read" class="btn primary">进入精读</a>
        </div>
      </div>
      <div class="pol-book" role="group" aria-labelledby="health-title">
        <div>
          <h3 id="health-title">《加快建设健康中国》</h3>
          <small>全 5 段 · 7 组核心考点 · 10 道联练题</small>
        </div>
        <div class="row">
          <a href="./health/" class="btn soft">核心速背</a>
          <a href="./health/#quiz" class="btn soft">遮词自测</a>
          <a href="./health/#read" class="btn primary">进入精读</a>
        </div>
      </div>
      <div class="pol-book" role="group" aria-labelledby="economy-title">
        <div>
          <h3 id="economy-title">《扩大内需、就业优先与宏观政策》</h3>
          <small>4 份材料 · 33 节 · 20 组核心考点 · 16 道联练题</small>
        </div>
        <div class="row">
          <a href="./economy/" class="btn soft">核心速背</a>
          <a href="./economy/#quiz" class="btn soft">遮词自测</a>
          <a href="./economy/#read" class="btn primary">进入精读</a>
        </div>
      </div>
    </section>
    <div class="home-grid">
      <section class="card panel subjects">
        <header class="row spread"><h2>按科目练习</h2>${button("library", "全部题库" + icon("right", 15), "quiet")}</header>
        ${subjects
          .map((sub, i) => {
            const items = bank.filter((q) => q.subject === sub),
              byError = sub === "资料分析",
              topics = unique([...(byError ? analysisErrors : []), ...items.map((q) => q.chapter)]),
              count = items.filter(due).length;
            return `<div class="subject">
            <div class="row"><button class="row sub-title" data-action="expand" aria-expanded="${selectedSubject === sub}" ${attr("sub", sub)}>
              <span class="tint tone${[0, 3, 2, 1][i % 4]}">${icon(["target", "book", "chart", "briefcase"][i % 4], 21)}</span>
              <span class="sub-text"><b>${esc(sub)}</b><small>${topics.length} ${byError ? "类错因" : "个章节"} · 共 ${items.length} 题</small></span>
              ${icon("down", 15)}</button>
              <span class="remain">待练 ${count} 题</span>
              ${items.some(isFigure) ? button("figures", "图推解析", "blue figure-link") : ""}
              ${button("subject", "练习" + icon("right", 14), "mini", attr("sub", sub))}
            </div>
            ${selectedSubject === sub ? `<div class="chapter-list">${topics.map((topic) => chapterButton(sub, items, topic)).join("")}</div>` : ""}
          </div>`;
          })
          .join("")}
      </section>
      <section class="card panel shortcuts">
        <header class="row spread"><h2>专项重练</h2></header>
        ${[
          ["flame", "高频错题", "frequent", 4],
          ["star", "我的收藏", "star", 1],
          ["mark", "巩固中", "progress", 3],
          ["tick", "已掌握", "mastered", 2],
        ]
          .map(([symbol, label, tab, tone]) =>
            button(
              "filter",
              `<span class="color${tone}">${icon(symbol, 20)}</span>${label}<small>${group(tab).length} 题</small>${icon("right", 15)}`,
              "shortcut",
              attr("tab", tab),
            ),
          )
          .join("")}
      </section>
    </div>`;
  }

  function navButtons(s, i) {
    const id = s.ids[i],
      q = byId.get(id),
      last = i === s.ids.length - 1,
      checked = s.grades[id];
    const multi = q.type === "multiple" && automatic(s) && !checked;
    if (last && !multi && i === 0) return "";
    return `<footer class="nav-buttons row">
      ${button("jump", icon("left", 16) + "上一题", "btn plain", `data-to="${i - 1}" ${i === 0 ? "disabled" : ""}`)}
      <span class="spacer"></span>
      ${last ? (multi ? "" : desc("已到最后一题")) : button("jump", "下一题" + icon("right", 16), multi ? "btn plain" : "btn primary", attr("to", i + 1))}
      ${multi ? button("confirm", "确认答案", "btn primary", s.picks[id] ? "" : "disabled") : ""}
    </footer>`;
  }
  function monthlyChart(dates, values) {
    const low = Math.floor(Math.min(...values)) - 1,
      high = Math.ceil(Math.max(...values)) + 2,
      x = (i) => 48 + i * 36,
      y = (v) => 12 + ((high - v) * 168) / (high - low),
      width = x(dates.length - 1) + 23;
    const ticks = Array.from({ length: 8 }, (_, i) => low + (i * (high - low)) / 7);
    const label = dates.map((date, i) => date + " " + values[i]).join("，");
    return `<svg viewBox="0 0 ${width} 226" role="img" aria-label="${esc(label)}" fill="currentColor" text-anchor="middle">
      ${ticks.map((v) => `<line x1="28" x2="${width - 4}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="12" y="${y(v) + 4}">${+v.toFixed(1)}</text>`).join("")}
      <polyline points="${values.map((v, i) => x(i) + "," + y(v)).join(" ")}" fill="none" stroke="var(--blue)" stroke-linejoin="round" stroke-width="2.5"/>
      ${dates.map((date, i) => {
        const [year, month] = date.split("年");
        const below = +values[i] < +values[i - 1] && +values[i] < +values[i + 1];
        return `<g transform="translate(${x(i)} 0)">
          <circle cy="${y(values[i])}" r="3.4" fill="var(--blue)"/>
          <text y="${y(values[i]) + (below ? 18 : -10)}">${esc(values[i])}</text>
          <text y="198">${esc(month)}</text>
          ${!i || !dates[i - 1].startsWith(year + "年") ? `<text y="219" fill="var(--sub)">${esc(year)}年</text>` : ""}
        </g>`;
      }).join("")}
    </svg>`;
  }
  // 年度分组柱状图。依次使用实心、空心和斜线，明暗主题下都能区分。
  function annualBars([header, ...rows], patternId) {
    const names = header.slice(1);
    const peak = Math.max(...rows.flatMap((row) => row.slice(1)));
    const unit = 10 ** Math.floor(Math.log10(peak || 1));
    const step = peak > 5 * unit ? 2 * unit : unit;
    const width = 48 + rows.length * 130;
    const height = (v) => (v / step) * 35;
    const fills = ["currentColor", "none", `url(#${patternId})`];
    const label = rows.map(([year, ...values]) =>
      year + "年" + names.map((name, i) => name + values[i]).join("，")
    ).join("。");
    const grid = Array.from({ length: 7 }, (_, i) => {
      const y = 226 - i * 35;
      return `<line x1="40" x2="${width - 4}" y1="${y}" y2="${y}" stroke="var(--line)"/>
        <text x="33" y="${y + 5}" text-anchor="end">${+(i * step).toPrecision(6)}</text>`;
    });
    const groups = rows.map(([year, ...values], i) => {
      const bars = values.map((v, j) => {
        const x = (j - 1) * 38, h = height(v);
        return `<rect x="${x - 13}" y="${226 - h}" width="26" height="${h}" fill="${fills[j]}" stroke="currentColor"/>
          <text x="${x}" y="${218 - h}">${esc(v)}</text>`;
      });
      return `<g transform="translate(${105 + i * 130} 0)">${bars.join("")}<text y="249">${esc(year)}</text></g>`;
    });
    const legend = names.map((name, j) =>
      `<g transform="translate(${9 + j * 110} 6)">
        <rect width="18" height="12" fill="${fills[j]}" stroke="currentColor"/>
        <text x="24" y="11">${esc(name)}</text></g>`
    );
    return `<svg viewBox="0 0 ${width} 258" role="img" aria-label="${esc(label)}" fill="currentColor" text-anchor="middle">
      <defs><pattern id="${patternId}" width="6" height="6" patternUnits="userSpaceOnUse">
        <path d="M-1 1L1 -1M0 6L6 0M5 7L7 5" stroke="currentColor" stroke-width="1.6"/>
      </pattern></defs>
      ${grid.join("")}${groups.join("")}
    </svg><svg class="bar-legend" viewBox="0 0 330 25" aria-hidden="true" fill="currentColor">${legend.join("")}</svg>`;
  }
  // 图、表各占一段，首行为标题，后续按制表符分列。普通材料照原样转义。
  function materialBody(text, questionIndex) {
    if (!text.includes("\t") && !text.includes("![")) return esc(text);
    return text.split("\n\n").map((block, blockIndex) => {
      const [title, ...lines] = block.split("\n");
      const image = lines.length === 1 && localFigure(lines[0]);
      if (image) {
        return `<figure><figcaption>${esc(title)}</figcaption><div class="data-scroll"><a class="material-chart" href="./${image[2]}" target="_blank" rel="noopener" title="查看大图"><img src="./${image[2]}" alt="${esc(image[1])}"></a></div></figure>`;
      }
      const rows = lines.map((line) => line.split("\t"));
      if (rows.length < 2 || rows[0].length < 2 || rows.some((r) => r.length !== rows[0].length))
        return `<p>${esc(block)}</p>`;
      let body;
      if (
        /^图\d+ /.test(title) && rows.length === 2 &&
        rows[0].every((s) => /^\d{4}年\d{1,2}月$/.test(s)) &&
        rows[1].every((s) => s.trim() && Number.isFinite(Number(s)))
      ) {
        body = monthlyChart(rows[0], rows[1]);
      } else if (
        /^图\d+ /.test(title) && rows[0][0] === "年份" && rows[0].length === 4 && rows.length >= 4 &&
        rows.slice(1).every(([year, ...values]) =>
          /^\d{4}$/.test(year) && values.every((v) => v.trim() && Number.isFinite(+v) && +v >= 0)
        )
      ) {
        body = annualBars(rows, `stripes-${questionIndex}-${blockIndex}`);
      } else if (/^表\d+ /.test(title)) {
        const header = (row) => row.map((v) => {
          const label = esc(v).replace(/^(原材料|供应商|从业)/, "$1<wbr>");
          return `<th scope="col">${label}</th>`;
        }).join("");
        const data = rows.slice(1).map((row) => {
          const [name, ...cells] = row;
          if (name === "地区" && rows[0][0] === name) return `<tr class="column-labels">${header(row)}</tr>`;
          const label = esc(name).replace(/（[^（）]+）$/, "<br>$&");
          return `<tr><th scope="row">${label}</th>${cells.map((v) => `<td>${esc(v)}</td>`).join("")}</tr>`;
        }).join("");
        const [first, ...columns] = rows[0];
        let layout = "";
        if (first === "年份" && columns.length === 4 && columns.every((v) => /^\d{4}$/.test(v))) layout = "by-year";
        else if (first === "地区" && columns.every((v) => /^\d{4}$/.test(v))) layout = "year-series";
        else if (columns.length <= 2 || (first === "地区" && rows[2]?.[0] === first)) layout = "short-table";
        body = `<table class="${layout}" aria-label="${esc(title)}"><thead><tr>${header(rows[0])}</tr></thead><tbody>${data}</tbody></table>`;
      } else return `<p>${esc(block)}</p>`;
      return `<figure><figcaption>${esc(title)}</figcaption><div class="data-scroll" tabindex="0">${body}</div></figure>`;
    }).join("");
  }
  function questionCard(s, i, review = false) {
    const id = s.ids[i],
      q = byId.get(id),
      g = s.grades[id];
    if (!q || s.order[id].length !== q.options.length)
      return `<article class="card panel">第 ${i + 1} 题已从题库移除，历史成绩仍保留。</article>`;
    const annotated = politics?.lessons.has(id),
      fixed = g || review,
      single = state.prefs.layout === "one";
    const material = q.material
      ? `<aside class="material"><b>阅读材料</b><div class="prose">${materialBody(q.material, i)}</div></aside>`
      : "";
    return `<article class="card question ${isFigure(q) ? "diagram-question" : ""} ${i === s.index ? "active" : ""} ${fixed && page !== "figures" ? (g ? (g.right ? "right-q" : "bad-q") : "skipped") : ""}" id="q-${i}" data-index="${i}">
      <header class="row spread">
        <div class="row identifier"><strong>${page === "figures" ? pad(figureNumber(q, i)) : pad(i + 1)}</strong><span class="q-type">${Quiz.types[q.type]}</span><span class="subject-label">${esc(q.subject)}</span></div>
        ${controls(id, annotated && fixed)}
      </header>
      ${annotated ? politics.sheet(q, s, choices(q, s, review), fixed ? answerStats(q, s) : "") +
        (fixed && marked(q).note ? meta("笔记", marked(q).note) : "") : `<div class="content ${material && state.prefs.split ? "split" : ""}">
        ${material}<section><div class="stem">${questionText(q.stem, false, isFigure(q))}</div>
        ${choices(q, s, review)}
        ${fixed ? explain(q, s) : ""}</section>
      </div>`}
      ${
        review
          ? ""
          : single
            ? navButtons(s, i)
            : q.type === "multiple" && automatic(s) && !fixed
              ? `<div class="row end">${button("confirm", "确认答案", "btn primary", s.picks[id] ? "" : "disabled")}</div>`
              : ""
      }
    </article>`;
  }
  function sheet(s, review = false) {
    const n = answered(s);
    return `<div class="sheet">
      <header class="row spread"><h2>答题卡</h2><span>已答 <b>${n}</b> / ${s.ids.length}</span></header>
      <div class="track"><div style="width:${(100 * n) / s.ids.length}%"></div></div>
      <div class="numbers">${s.ids
        .map((id, i) => {
          const g = s.grades[id],
            key = g ? (g.right ? "good" : "bad") : s.picks[id] ? "picked" : "";
          const title = g ? (g.right ? "答对" : "答错") : s.picks[id] ? "已选" : "未答";
          return button(
            review ? "review-jump" : "jump",
            i + 1,
            key + (!review && s.index === i ? " now" : ""),
            `aria-label="第 ${i + 1} 题，${title}" data-to="${i}"`,
          );
        })
        .join("")}</div>
      <div class="row legend">${review || automatic(s) ? '<span class="good">答对</span><span class="bad">答错</span>' : ""}<span class="picked">已选</span><span>未答</span></div>
      ${review ? "" : button("end", "交卷", "btn outline block")}
    </div>`;
  }
  const layoutChooser = () =>
    `<div class="seg">${[
      ["one", "单题", "page"],
      ["list", "列表", "list"],
    ]
      .map(([k, label, symbol]) =>
        button(
          "layout",
          icon(symbol, 15) + label,
          state.prefs.layout === k ? "selected" : "",
          attr("layout", k),
        ),
      )
      .join("")}</div>`;
  function practiceView() {
    const s = state.current,
      n = s.index;
    return `<header class="page-title row spread">
      <div class="row title-left">${button("home", icon("back", 21), "icon-only", 'aria-label="返回行测"')}
        <h1>${esc(s.title)}</h1><small>${modes[s.mode]}${s.shuffle ? " · 选项乱序已开启" : ""}</small>
      </div>${layoutChooser()}</header>
      <div class="mobile-mode">${automatic(s) ? "逐题练习 · 单选即判，多选需确认" : "整组练习 · 交卷前可修改答案"}</div>
      <div class="workspace"><div class="papers">
        ${state.prefs.layout === "one" ? questionCard(s, n) : s.ids.map((_, i) => questionCard(s, i)).join("")}
        <div class="shortkeys">${icon("keyboard", 19)}<kbd>A</kbd> – <kbd>${Quiz.letters(here().options.length).slice(-1)}</kbd> 选择　<kbd>←</kbd><kbd>→</kbd> 切题　<kbd>Enter</kbd> 确认或下一题</div>
      </div>
      <aside class="rail card"><div class="timer row">${icon("clock", 19)}<span data-timer>${clock(Quiz.summary(s).ms)}</span>
        ${button("pause", icon("pause", 17), "icon-only", 'aria-label="暂停计时" title="暂停计时"')}</div>
        ${sheet(s)}
      </aside></div>
      <div class="mobile-dock">${button("sheet", icon("grid", 17) + "答题卡 " + (n + 1) + "/" + s.ids.length, "blue")}
        ${button("pause", icon("pause", 16) + `<span data-timer>${clock(Quiz.summary(s).ms)}</span>`)}
        ${button("end", "交卷", "btn primary")}</div>`;
  }
  function figuresView() {
    // 复盘只借用原题卡片和选项顺序，不读取或替换正在计分的练习。
    const items = bank.filter(isFigure);
    const id = location.hash.split("/")[1];
    const s = Quiz.create(items, "图形推理");
    s.index = Math.max(0, s.ids.indexOf(id));
    const tabs = items.map((q, i) => button("figures",
      `<span>${pad(figureNumber(q, i))}</span>${esc(q.tags?.[0] || q.chapter)}`,
      "", attr("id", q.id) + ` aria-pressed="${i === s.index}"`
    )).join("");
    return `<header class="page-title row spread">
      <div class="row title-left">${button("home", icon("back", 21), "icon-only", 'aria-label="返回行测"')}
      <h1>图形推理</h1><small>逐题解析 · 不计分</small></div>
      ${button("subject", "练习这组", "btn primary", attr("sub", items[0].subject) + " " + attr("chapter", items[0].chapter))}
    </header>
    <div class="figure-tabs" role="group" aria-label="选择图推题目">${tabs}</div>
    ${questionCard(s, s.index, true)}`;
  }
  function reportView() {
    const s = shownReport,
      { right, wrong, skipped, percent, ms } = Quiz.summary(s);
    const rows = onlyWrong ? wrong : s.ids;
    return `<header class="page-title row spread">
      <div class="row title-left">${button("history", icon("back", 21), "icon-only", 'aria-label="返回练习记录"')}<h1>练习报告</h1></div>
      ${button("home", "返回行测", "quiet")}</header>
      <div class="card report-head">
        <div class="row spread"><h2>${esc(s.title)} · 共 ${s.ids.length} 题</h2><small>${date(s.finished)}</small></div>
        ${statsHtml([
          [percent, "已答正确率", "blue"],
          [right.length, "答对", "green"],
          [wrong.length, "答错", "red"],
          [skipped.length, "未答"],
          [clock(ms), "练习用时"],
        ])}
        <div class="row spread report-actions">
          <div class="seg">${button("review-all", "全部解析", onlyWrong ? "" : "selected")}${button("review-wrong", "只看错题", onlyWrong ? "selected" : "", wrong.length ? "" : "disabled")}</div>
          <div class="row">${button("redo", icon("reset", 16) + "再练一遍", "btn plain")}
            ${wrong.length ? button("retry", "重练错题 " + wrong.length, "btn primary") : ""}</div></div>
      </div>
      <div class="workspace"><div class="papers">${rows.map((id) => questionCard(s, s.ids.indexOf(id), true)).join("")}</div>
        <aside class="rail card">${sheet(s, true)}</aside></div>
      ${button("sheet", icon("grid", 19) + " 答题卡", "mobile-review")}`;
  }
  function libraryView() {
    if (!bank.length)
      return `<header class="page-title"><h1>我的题库</h1></header>
      <section class="card panel">${empty("还没有收录题目，添加后可以按科目和章节练习。", "help", "如何添加错题")}</section>`;
    return `<header class="page-title row spread"><div class="row"><h1>我的题库</h1></div>
      ${button("filtered", icon("play", 16) + "开始练习", "btn primary", 'id="start-filtered"')}</header>
      <section class="card panel">
      <div class="row filters"><label class="search">${icon("search")}<input id="search" type="search" value="${esc(filter.search)}" placeholder="搜索题干、知识点或笔记" aria-label="搜索题目"></label>
        <select id="subject" aria-label="选择科目"><option value="">全部科目</option>${unique(
          bank.map((q) => q.subject),
        )
          .map((s) => `<option ${filter.subject === s ? "selected" : ""}>${esc(s)}</option>`)
          .join("")}</select></div>
      <div class="row filter-tabs">${Object.entries(tabs)
        .map(([key, label]) =>
          button("filter-tab", label, key === filter.tab ? "selected" : "", attr("tab", key)),
        )
        .join("")}</div>
      <div id="results"></div></section>`;
  }
  function showResults() {
    const f = filter,
      kw = f.search.toLowerCase().trim();
    subset = group(f.tab).filter(
      (q) =>
        (!f.subject || q.subject === f.subject) &&
        [q.id, q.stem, q.source, q.material, q.chapter, q.subject, ...(q.tags || []), marked(q).note]
          .join(" ")
          .toLowerCase()
          .includes(kw),
    );
    $("#start-filtered").disabled = !subset.length;
    $("#results").innerHTML =
      `<div class="count">共 ${subset.length} 道题</div>` +
      (subset.length
        ? subset
            .map((q) => {
              const m = marked(q),
                status = bucket(q);
              return `<div class="bank-row">
        <div class="row bank-info"><span class="q-type">${Quiz.types[q.type]}</span>${esc(q.subject)} · ${esc(q.chapter)}
        ${politics?.lessons.has(q.id) ? button("p-open", "国考第 " + politics.lessons.get(q.id).number + " 题 · 精读", "blue", attr("value", politics.lessons.get(q.id).number)) : ""}
        <span class="status ${status}">${tabs[status]}</span></div>
        <button class="question-link" data-action="single" ${attr("id", q.id)}>${questionText(q.stem, true)}</button>
        <div class="row spread bank-footer"><small>重练 ${m.attempts || 0} 次 · 答错 ${m.wrong || 0} 次${m.due && !due(q) ? " · " + new Date(m.due).toLocaleDateString("zh-CN", { month: "numeric", day: "numeric" }) + " 复习" : ""}</small>
          ${controls(q.id, true)}</div></div>`;
            })
            .join("")
        : empty(
            f.tab === "frequent"
              ? "累计答错 " + state.prefs.frequent + " 次的题目会出现在这里。"
              : f.tab === "star"
                ? "在题目旁点击星标，即可加入收藏。"
                : "当前筛选条件下暂无题目。",
            "library",
            "查看全部题目",
          ));
  }
  function empty(text, action, label) {
    return `<div class="empty">${icon("checkbook", 38)}<p>${esc(text)}</p>${button(action, label, "btn outline")}</div>`;
  }
  function historyView() {
    return `<header class="page-title row spread"><div class="row"><h1>练习记录</h1></div>${button("backup", icon("db", 16) + "数据备份", "quiet")}</header>
      <section class="card panel">
      ${state.current ? `<div class="row spread history-row"><b>${esc(state.current.title)} · 进行中</b>${button("resume", "继续练习", "btn primary")}</div>` : ""}
      ${state.history
        .map((s, i) => {
          const r = Quiz.summary(s);
          return button(
            "report",
            `<div><b>${esc(s.title)}</b><small>${date(s.finished)} · ${modes[s.mode]} · ${clock(r.ms)}</small></div>
          <div class="record-details">答对 ${r.right.length}　答错 ${r.wrong.length}　未答 ${r.skipped.length}</div><strong>${r.percent}</strong>${icon("right", 17)}`,
            "history-row",
            attr("index", i),
          );
        })
        .join("")}
      ${!state.history.length && !state.current ? empty("交卷后，可以在这里回看每次练习的答案与解析。", bank.length ? "home" : "help", bank.length ? "去练习" : "如何添加错题") : ""}
      </section>`;
  }

  const studyPages = ["idioms", "compare", "drill", "summary"];
  const routes = {
    dashboard: "",
    home: "xingce",
    politics: "politics",
    figures: "figures",
    library: "library",
    history: "history",
    practice: "practice",
    report: "report",
    idioms: "idioms",
    compare: "compare",
    drill: "drill",
    summary: "summary",
  };
  function currentRoute() {
    const [key, id] = location.hash.slice(1).split("/");
    const target = Object.keys(routes).find((p) => routes[p] === key) || "dashboard";
    if (target === "politics" && !politics) return "home";
    if (target === "figures" && !bank.some(isFigure)) return "home";
    if (target === "report" && !shownReport) return "history";
    if (target === "practice" && !state.current) return "home";
    if (studyPages.includes(target) && !book.canOpen(target, id)) return "idioms";
    return target;
  }
  function render(top = false) {
    stopClock();
    if (page === "practice" && !state.current) page = "home";
    document.body.className = page;
    document.documentElement.dataset.theme = state.prefs.theme;
    document.documentElement.style.setProperty("--size", state.prefs.font + "px");
    const section = studyPages.includes(page) ? "idioms" : page === "dashboard" ? "dashboard" : "home";
    document.title = { dashboard: "", home: "行测 · ", idioms: "成语本 · " }[section] + "我的自习室";
    for (const b of document.querySelectorAll("nav button")) {
      const active = b.dataset.action === section;
      b.classList.toggle("tab-active", active);
      if (active) b.setAttribute("aria-current", "page");
      else b.removeAttribute("aria-current");
    }
    const night = state.prefs.theme === "dark";
    const label = night ? "切换到日间模式" : "切换到夜间模式";
    $("#tools").innerHTML =
      button(
        "theme",
        icon(night ? "sun" : "moon", 19),
        "theme-toggle",
        `aria-label="${label}" title="${label}"`,
      ) +
      button("settings", icon("settings", 19) + "<span>设置</span>", "tool-settings", 'aria-label="设置"');
    if (section === "home" && kind === "unavailable") {
      main.innerHTML = '<p class="notice">行测题库暂时无法读取，请刷新页面重试。</p>';
      return;
    }
    const links = ["home", "library", "history"].includes(page)
      ? `<div class="study-links spread"><div class="row">
      ${[
        ["home", "练习中心"],
        ["library", "我的题库"],
        ["history", "练习记录"],
      ]
        .map(([key, label]) => button(key, label, key === page ? "active" : ""))
        .join("")}</div>
      ${bank.length ? button("help", icon("help", 17) + "如何加题", "quiet") : ""}</div>`
      : "";
    main.innerHTML =
      links +
      (section === "idioms"
        ? book.view(page)
        : {
            dashboard: () => dashboardView({ state, bank, book, group, icon, button, answered }),
            home: homeView,
            politics: () => politics.view(),
            figures: figuresView,
            practice: practiceView,
            library: libraryView,
            report: reportView,
            history: historyView,
          }[page]());
    if (page === "library" && bank.length) showResults();
    if (top) window.scrollTo(0, 0);
    tick();
  }
  function go(where, id = "", push = true) {
    stopClock();
    close();
    page = where;
    if (push) {
      const hash = routes[where] + (id ? "/" + id : "");
      if (location.hash.slice(1) !== hash)
        history.pushState(null, "", location.pathname + location.search + (hash ? "#" + hash : ""));
    }
    render(true);
    save();
    if (page === "practice" && state.prefs.layout === "list" && state.current.index)
      scrollQuestion(state.current.index);
  }
  const actions = (action, label, cancel = "取消") =>
    `<footer class="row end">${button("close", cancel, "btn plain")}${button(action, label, "btn primary")}</footer>`;
  const field = (key, label, value) =>
    `<label class="row spread field"><span>${label}</span>${value}</label>`;
  const check = (id, on) => `<input id="${id}" type="checkbox" role="switch" ${on ? "checked" : ""}>`;
  const number = (id, n, max = 10) =>
    `<input id="${id}" type="number" min="1" max="${max}" value="${n}" required>`;
  const choice = (id, options, value) =>
    `<select id="${id}">${Object.entries(options)
      .map(
        ([k, label]) =>
          `<option value="${esc(k)}" ${String(value) === k ? "selected" : ""}>${esc(label)}</option>`,
      )
      .join("")}</select>`;
  function setup(items, title) {
    if (!items.length) return toast("没有可练习的题目");
    const ordered = items.every(isFigure) || (politics && items.every((q) => politics.lessons.has(q.id)));
    proposal = { items, title, ordered };
    const count = items.length,
      p = state.prefs;
    const sizes = Object.fromEntries([10, 20, 50].filter((k) => k < count).map((k) => [k, k + " 题"]));
    sizes[count] = "全部 " + count + " 题";
    popup(
      "开始练习",
      `<p class="notice">${esc(title)}　·　共 ${count} 题</p>
      ${field("mode", "答题模式", choice("mode", modes, p.mode))}
      <p class="hint">逐题练习时，单选与判断即时判分，多选需确认。整组练习在交卷后显示解析。</p>
      ${count > 10 ? field("amount", "练习题量", choice("amount", sizes, ordered ? count : 10)) : ""}
      ${field("layout", "页面布局", choice("layout", { one: "单题切换", list: "纵向列表" }, p.layout))}
      ${ordered ? '<p class="hint">本组保留原题选项顺序，方便对照解析。</p>' :
        field("shuffle", "打乱选项顺序", check("shuffle", p.shuffle)) +
        '<p class="hint">判断题及依赖选项顺序的题目会保留原序。</p>'}
      ${inProgress() ? '<p class="notice caution">开始新练习会将上一组交卷，已选答案将判分，未答题单独统计。</p>' : ""}
      ${actions("begin", "开始答题")}`,
    );
  }
  function begin() {
    const p = state.prefs;
    p.layout = $("#layout").value;
    p.mode = $("#mode").value;
    if (!proposal.ordered) p.shuffle = $("#shuffle").checked;
    if (inProgress()) Quiz.finish(state, byId);
    const items = proposal.items.slice(0, Number($("#amount")?.value || proposal.items.length));
    state.current = Quiz.create(items, proposal.title, p.mode, !proposal.ordered && p.shuffle);
    proposal = null;
    go("practice");
  }
  function scrollQuestion(n) {
    const target = $("#q-" + n);
    if (target) target.scrollIntoView({ block: "start" });
  }
  function activate(i) {
    if (page !== "practice" || !state.current.ids[i] || i === state.current.index) return;
    stopClock();
    state.current.index = i;
    tick();
    if (state.prefs.layout === "list") {
      document
        .querySelectorAll(".question")
        .forEach((el) => el.classList.toggle("active", Number(el.dataset.index) === i));
      refreshSheet();
    }
  }
  function jump(i) {
    if (!state.current.ids[i]) return;
    close();
    activate(i);
    if (state.prefs.layout === "one") render(true);
    else scrollQuestion(i);
    save();
  }
  function refreshSheet() {
    const s = state.current;
    if (!s || page !== "practice") return;
    const el = $(".rail .sheet");
    if (el) {
      const pos = el.querySelector(".numbers").scrollTop;
      el.outerHTML = sheet(s);
      const num = $(".rail .numbers");
      num.scrollTop = pos;
      const cur = num.querySelector(".now");
      if (
        cur &&
        (cur.offsetTop < num.scrollTop || cur.offsetTop + cur.offsetHeight > num.clientHeight + num.scrollTop)
      )
        num.scrollTop = cur.offsetTop - 10;
    }
    const mobile = $(".mobile-dock [data-action=sheet]");
    if (mobile) mobile.innerHTML = icon("grid", 17) + "答题卡 " + (s.index + 1) + "/" + s.ids.length;
  }
  function refreshQuestion(id) {
    if (page !== "practice" && page !== "report") return render();
    const s = page === "practice" ? state.current : shownReport,
      i = s.ids.indexOf(id);
    const el = $("#q-" + i);
    if (el) {
      const scroll = el.querySelector(".material")?.scrollTop || 0;
      const offsets = [...el.querySelectorAll(".data-scroll")].map((box) => box.scrollLeft);
      el.outerHTML = questionCard(s, i, page === "report");
      if (scroll) $("#q-" + i + " .material").scrollTop = scroll;
      $("#q-" + i).querySelectorAll(".data-scroll").forEach((box, j) => (box.scrollLeft = offsets[j]));
    }
    refreshSheet();
    tick();
  }
  function choose(key) {
    const s = state.current,
      q = here();
    if (!q || s.grades[q.id] || !Quiz.letters(q.options.length).includes(key)) return;
    stopClock();
    Quiz.select(s, q, key);
    if (automatic(s) && q.type !== "multiple") Quiz.grade(state, q);
    refreshQuestion(q.id);
    if (s.grades[q.id] && politics?.lessons.has(q.id) &&
        $("#q-" + s.index)?.getBoundingClientRect().top < 0) scrollQuestion(s.index);
    save();
  }
  function confirmMulti() {
    const s = state.current,
      q = here();
    if (!automatic(s) || q.type !== "multiple" || s.grades[q.id]) return;
    if (!s.picks[q.id]) return toast("请先选择答案");
    stopClock();
    Quiz.grade(state, q);
    refreshQuestion(q.id);
    save();
  }
  function endPractice() {
    const s = state.current,
      chosen = s.ids.filter((id) => s.picks[id]).length,
      n = s.ids.length - chosen;
    const draft = automatic(s) ? chosen - answered(s) : 0;
    popup(
      "确认交卷",
      `<p class="prose">共 ${s.ids.length} 题，已选择 ${chosen} 题。${n ? "剩余 " + n + " 题未答，不计入正确率。" : ""}${draft ? "有 " + draft + " 道多选题未确认，将按当前选择判分。" : ""}</p>
      ${actions("finish", "确认交卷", "继续答题")}`,
    );
  }
  function settings() {
    const p = state.prefs;
    popup(
      "学习设置",
      `<form id="preferences">
      ${field("font", "题目字号", choice("font", { 16: "小", 17: "标准", 18: "大", 20: "特大" }, p.font))}
      ${field("dark", "夜间模式", check("dark", p.theme === "dark"))}
      ${field("split", "行测宽屏材料分栏", check("split", p.split))}
      ${field("streak", "连续答对几次标为已掌握", number("streak", p.streak))}
      ${field("frequent", "行测累计错几次列入高频错题", number("frequent", p.frequent))}
      <div class="intervals"><b>下次复习间隔（天）</b><div class="row spread">${["答错", "答对一次", "继续答对", "已掌握"].map((label, i) => `<label>${label}${number("day" + i, p.days[i], 365)}</label>`).join("")}</div></div>
      <p class="hint">字号、夜间模式、掌握标准和复习间隔适用于行测和成语本。新间隔从下一次判分起生效。</p>
      <footer class="row spread">${button("data", icon("db", 17) + "数据备份", "blue")}${button("save-settings", "保存设置", "btn primary")}</footer>
      </form>`,
    );
  }
  function saveSettings() {
    if (!$("#preferences").reportValidity()) return;
    state.prefs = Quiz.preferences({
      ...state.prefs,
      font: +$("#font").value,
      theme: $("#dark").checked ? "dark" : "light",
      split: $("#split").checked,
      streak: +$("#streak").value,
      frequent: +$("#frequent").value,
      days: [0, 1, 2, 3].map((i) => +$("#day" + i).value),
    });
    close();
    save();
    render();
    toast("设置已保存");
  }
  function backup() {
    popup(
      "行测数据备份",
      `<p class="prose">练习记录、笔记、收藏和设置保存在当前浏览器。更换设备或清理浏览器前，请先导出备份。</p>
      <p class="notice">本机有 ${state.history.length} 份练习报告，${Object.values(state.marks).filter((m) => m.note).length} 条笔记。</p>
      <input type="file" id="restore" accept=".json,application/json" hidden>
      <div class="row spread">${button("import", "从备份恢复", "btn plain")}${button("export", icon("download", 17) + "导出备份", "btn primary")}</div>`,
    );
  }
  function download() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(state, null, 2)], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "错题本-" + kind + "-" + Date.now() + ".json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }
  async function readBackup(file) {
    if (!file) return;
    try {
      const result = Quiz.checkedState(JSON.parse(await file.text()), kind);
      if (!dialog.open || !$("#restore")) return;
      restoreCandidate = result;
      popup(
        "恢复备份",
        `<p class="prose">备份中有 ${result.history.length} 份报告和 ${Object.values(result.marks).filter((m) => m.note).length} 条笔记。恢复会替换本浏览器现有的学习数据，请先保存一份当前备份。</p>
        ${button("export", "导出当前备份", "blue")}${actions("restore-now", "确认替换")}`,
      );
    } catch {
      popup(
        "无法恢复",
        `<p>请选择本题库导出的有效备份。当前数据没有改变。</p>${button("backup", "重新选择", "btn outline")}`,
      );
    }
  }
  function help() {
    popup(
      "如何加题",
      `<p class="prose">把题目截图或文字发给有仓库访问权限的 Codex，并附上下面这段话。</p>
      <div class="notice prose" id="prompt">请把这些错题加入 fanyaozhi/fanyaozhi.github.io 的行测正式题库。按科目和章节归类，保留原题，核对答案，补充解析和易错点。无法核实的内容先问我。检查重复和格式后，提交并更新网站。</div>
      <p class="hint">这里是公开网站，题目、答案和解析会公开。请先移除姓名等隐私信息，只收录允许分享的内容。个人笔记只保存在浏览器中。</p>
      <div class="row spread"><a href="https://github.com/fanyaozhi/fanyaozhi.github.io" target="_blank" rel="noreferrer">查看题库仓库 ↗</a>${button("copy", icon("copy", 16) + "复制提示词", "btn primary")}</div>`,
    );
  }

  function handle(b) {
    if (!state) return;
    const d = b.dataset,
      key = d.action,
      i = Number(d.to);
    if (key.startsWith("i-")) return book.handle(b);
    const article = b.closest("[data-index].question");
    if (article) activate(Number(article.dataset.index));
    if (key.startsWith("p-")) return politics.handle(b, politicsSession(), refreshQuestion);
    switch (key) {
      case "close":
        close();
        break;
      case "theme":
        state.prefs.theme = state.prefs.theme === "dark" ? "light" : "dark";
        save();
        render();
        break;
      case "data":
        popup(
          "数据备份",
          `<p class="hint">两个板块的学习记录分别保存在当前浏览器，请按需导出或恢复。</p>
        ${button("backup", icon("checkbook") + "行测练习记录与设置" + icon("right"), "shortcut", kind === "unavailable" ? "disabled" : "")}
        ${button("i-data", icon("book") + "成语本与私人原题" + icon("right"), "shortcut")}`,
        );
        break;
      case "dashboard":
      case "idioms":
      case "home":
      case "history":
        go(key);
        break;
      case "library":
      case "filter":
        Object.assign(filter, { tab: d.tab || "all", search: "", subject: "" });
        go("library");
        break;
      case "filter-tab":
        filter.tab = d.tab;
        render();
        break;
      case "expand":
        selectedSubject = selectedSubject === d.sub ? "" : d.sub;
        render();
        break;
      case "figures":
        go("figures", d.id);
        break;
      case "start": {
        const list = group(d.group).sort(
          (a, b) =>
            Number(!marked(a).attempts) - Number(!marked(b).attempts) ||
            (marked(a).due || 0) - (marked(b).due || 0),
        );
        setup(list, d.group === "due" ? "今日复习" : "自由练习");
        break;
      }
      case "random":
        setup(Quiz.shuffled(bank).slice(0, 10), "随机练习");
        break;
      case "subject":
        setup(
          d.sub === "政治理论" && !d.chapter && politics && politics.items.length === bank.filter((q) => q.subject === d.sub).length
            ? politics.items
            : bank.filter((q) => q.subject === d.sub && (!d.chapter || q.chapter === d.chapter)),
          d.sub + (d.chapter ? " · " + d.chapter : ""),
        );
        break;
      case "filtered":
        setup(subset, filter.subject || tabs[filter.tab]);
        break;
      case "single":
        setup([byId.get(d.id)], byId.get(d.id).chapter);
        break;
      case "begin":
        begin();
        break;
      case "resume":
        go("practice");
        break;
      case "pause":
        popup(
          "已暂停",
          `<p>本次用时 ${clock(Quiz.summary(state.current).ms)}，进度已保留。</p><div class="row spread">${button("home", "返回行测", "btn plain")}${button("close", "继续练习", "btn primary")}</div>`,
        );
        break;
      case "layout":
        state.prefs.layout = d.layout;
        go("practice");
        break;
      case "jump":
        jump(i);
        break;
      case "select":
        choose(d.choice);
        break;
      case "confirm":
        confirmMulti();
        break;
      case "sheet":
        popup("题目导航", sheet(page === "report" ? shownReport : state.current, page === "report"));
        break;
      case "star": {
        const m = mark(d.id);
        m.star = !m.star;
        save();
        refreshQuestion(d.id);
        break;
      }
      case "master": {
        const m = mark(d.id);
        Quiz.master(m, !m.mastered, state.prefs);
        save();
        refreshQuestion(d.id);
        toast(m.mastered ? "已标为掌握" : "已放回待练题目");
        break;
      }
      case "note":
        popup(
          "我的笔记",
          `<textarea id="note" ${attr("id", d.id)} placeholder="记下出错的原因、容易混淆的条件或解题方法…" maxlength="15000">${esc(mark(d.id).note)}</textarea>
          <footer class="row spread"><small>仅保存在当前浏览器</small>${button("close", "完成", "btn primary")}</footer>`,
        );
        $("#note").focus();
        break;
      case "end":
        endPractice();
        break;
      case "finish":
        stopClock();
        shownReport = Quiz.finish(state, byId);
        onlyWrong = false;
        go("report");
        break;
      case "report":
        shownReport = state.history[+d.index];
        onlyWrong = false;
        go("report");
        break;
      case "review-wrong":
      case "review-all":
        onlyWrong = key === "review-wrong";
        render();
        break;
      case "review-jump":
        close();
        if (onlyWrong) {
          onlyWrong = false;
          render();
        }
        scrollQuestion(i);
        break;
      case "redo":
      case "retry": {
        const ids = key === "retry" ? Quiz.summary(shownReport).wrong : shownReport.ids;
        setup(
          ids.map((id) => byId.get(id)).filter(Boolean),
          key === "retry" ? "本轮错题" : shownReport.title,
        );
        break;
      }
      case "settings":
        settings();
        break;
      case "save-settings":
        saveSettings();
        break;
      case "backup":
        backup();
        break;
      case "export":
        download();
        break;
      case "import":
        $("#restore").click();
        break;
      case "restore-now":
        if (restoreCandidate) {
          state = restoreCandidate;
          syncBank();
          go("home");
          toast("备份已恢复");
        }
        break;
      case "help":
        help();
        break;
      case "copy": {
        const prompt = $("#prompt");
        const fallback = () => {
          prompt.hidden = false;
          b.textContent = "请手动复制上方文字";
        };
        if (navigator.clipboard)
          navigator.clipboard.writeText(prompt.textContent).then(() => (b.textContent = "已复制"), fallback);
        else fallback();
        break;
      }
    }
  }
  function politicsSession() {
    return page === "practice" ? state.current : page === "report" ? shownReport : null;
  }
  function bind() {
    window.addEventListener("popstate", () => go(currentRoute(), "", false));
    document.addEventListener("click", (e) => {
      const b = e.target.closest("button[data-action]");
      if (b && !b.disabled) handle(b);
    });
    document.addEventListener("submit", (e) => {
      e.preventDefault();
      if (e.target.id === "preferences") saveSettings();
    });
    document.addEventListener("input", (e) => {
      const el = e.target;
      if (el.id === "search") {
        filter.search = el.value;
        showResults();
      }
      if (el.id === "note") {
        mark(el.dataset.id).note = el.value;
        save();
      }
    });
    dialog.addEventListener("close", () => {
      const id = $("#note")?.dataset.id;
      if (id) refreshQuestion(id);
    });
    document.addEventListener("change", (e) => {
      const el = e.target;
      if (politics && el.matches("#pol-number, select[data-pair]")) politics.change(el, politicsSession());
      if (el.id === "subject") {
        filter.subject = el.value;
        showResults();
      }
      if (el.id === "restore") readBackup(el.files[0]);
    });
    document.addEventListener("keydown", (e) => {
      if (
        page !== "practice" ||
        dialog.open ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        e.repeat ||
        e.target.closest("input,select,textarea,summary,[contenteditable]")
      )
        return;
      const s = state.current,
        n = s.index,
        k = e.key;
      if (/^[A-Ha-h]$/.test(k)) choose(k.toUpperCase());
      else if (k === "ArrowLeft" || k === "ArrowRight") jump(n + (k === "ArrowLeft" ? -1 : 1));
      else if (k === "Enter" && !e.target.closest("button")) {
        if (automatic(s) && here().type === "multiple" && !s.grades[currentId()]) confirmMulti();
        else if (n < s.ids.length - 1) jump(n + 1);
        else endPractice();
      } else return;
      e.preventDefault();
    });
    window.addEventListener(
      "scroll",
      () => {
        if (page !== "practice" || state.prefs.layout !== "list" || dialog.open || listTick) return;
        listTick = requestAnimationFrame(() => {
          listTick = 0;
          if (page !== "practice" || state.prefs.layout !== "list" || dialog.open) return;
          const cards = [...document.querySelectorAll(".question")];
          const el = cards.find(
            (card) => card.getBoundingClientRect().bottom > Math.min(innerHeight * 0.4, 300),
          );
          if (el && Number(el.dataset.index) !== state.current.index) {
            activate(+el.dataset.index);
            save();
          }
        });
      },
      { passive: true },
    );
    let renderedDay = Quiz.after(0);
    document.addEventListener("visibilitychange", () => {
      tick();
      if (document.hidden) save();
      else if (renderedDay !== Quiz.after(0)) {
        renderedDay = Quiz.after(0);
        if (!dialog.open && ["dashboard", "home", "idioms"].includes(page)) render();
      }
    });
    window.addEventListener("pagehide", () => {
      stopClock();
      save();
    });
    setInterval(tick, 1000);
    setInterval(() => {
      if (lastTick) save();
    }, 15000);
  }
  async function read(path) {
    const res = await fetch("./" + path, { cache: "no-cache" });
    if (!res.ok) throw Error(path + " 读取失败（" + res.status + "）");
    return res.json();
  }
  async function start() {
    try {
      const files = Quiz.files(await read("bank.json"));
      const groups = await Promise.all(files.map(read));
      if (groups.some((rows) => !Array.isArray(rows) || !rows.length)) throw Error("题库分组为空或格式错误");
      bank = Quiz.validate(groups.flat());
      byId = new Map(bank.map((q) => [q.id, q]));
      // 没有正式题时沿用旧浏览器的设置和历史记录，不再加载示例题。
      kind = files.length ? "gx-course" : "examples";
    } catch (e) {
      if (location.protocol === "file:") {
        main.textContent = "请通过 GitHub Pages 或本地 HTTP 服务打开自习室。";
        return;
      }
      // 行测题库出错时，仍可使用成语本，也不要写入或清理旧行测进度。
      bank = [];
      byId = new Map();
      kind = "unavailable";
      fail("行测题库加载失败。" + e.message);
    }
    state = { version: 1, kind, marks: {}, current: null, history: [], prefs: Quiz.preferences() };
    try {
      const local = await openStore();
      if (local && kind !== "unavailable") {
        state = Quiz.checkedState(local, kind);
        syncBank();
      }
    } catch {
      db = null;
      fail("浏览器未能读取本地数据。当前为临时模式，离开前请在设置中导出备份。");
    }
    if (bank.some((q) => q.subject === "政治理论")) {
      try {
        const pack = await read("politics.json");
        const module = Politics.create({
          bank, pack, esc, attr, button, controls, go, setup,
          previous: (id) => Quiz.previous(state.history, id).pick,
        });
        if (module.items.length) politics = module;
      } catch (e) {
        fail("政治理论精读资料暂时无法读取，可继续练习原题。请刷新页面重试。");
      }
    }
    book = createIdiomBook({
      $,
      esc,
      attr,
      icon,
      button,
      popup,
      close,
      toast,
      go,
      render,
      fail,
      date,
      read,
      dialog,
      prefs: () => state.prefs,
      page: () => page,
    });
    await book.load(db);
    page = currentRoute();
    bind();
    render();
  }
  start();
})();
