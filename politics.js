"use strict";
// 同一题的原题、判分和历史沿用行测题库。训练只复用原题内容，不增加题库计数。
const Politics = (() => {
  const letters = "ABCD",
    circles = "①②③④";
  const kinds = {
    single: "单选题",
    negative: "选非题",
    count: "计数题",
    combo: "组合题",
    material: "材料组合题",
  };
  const grouped = (mode) => ["count", "combo", "material"].includes(mode);

  function lesson(q, data) {
    const isGroup = grouped(data.mode);
    const [prompt, ...rows] = q.stem.split("\n");
    const points = data.points.map((point, i) => {
      const label = (isGroup ? circles : letters)[i];
      const text = isGroup ? rows[i].slice(1) : q.options[i];
      const why = isGroup ? point.why : q.optionAnalysis[label];
      if (
        !why ||
        !point.terms.every((term) => term && text.includes(term)) ||
        (isGroup && !rows[i].startsWith(label))
      )
        throw Error(q.id + " 逐项解析未对齐");
      return { ...point, label, text, why };
    });
    const right = points
      .filter((p) => !p.fix)
      .map((p) => p.label)
      .join("");
    const key =
      data.mode === "negative"
        ? points.find((p) => p.fix)?.label
        : isGroup
          ? letters[q.options.indexOf(data.mode === "count" ? right.length + "项" : right)]
          : right;
    if (
      key !== q.answer ||
      q.shuffle !== false ||
      points.length !== 4 ||
      (data.mode === "negative" && right.length !== 3)
    )
      throw Error(q.id + " 请核对选项顺序和答案");
    return { ...data, q, prompt, points, isGroup };
  }

  function create({ bank, pack, esc, button, attr, controls, go, setup, previous }) {
    const list = bank
      .filter((q) => Object.hasOwn(pack.questions, q.id))
      .map((q) => lesson(q, pack.questions[q.id]))
      .sort((a, b) => a.number - b.number);
    const lessons = new Map(list.map((l) => [l.q.id, l]));
    const items = list.map((l) => l.q);
    const free = new Map(),
      sessions = new WeakMap();
    const current = () => list.find((l) => l.number === Number(location.hash.split("/")[1])) || list[0];
    function stateFor(l, session) {
      if (session && !sessions.has(session)) sessions.set(session, new Map());
      const map = session ? sessions.get(session) : free;
      if (!map.has(l.q.id))
        map.set(l.q.id, {
          page: 0,
          pick: "",
          judged: [],
          index: 0,
          hidden: new Set(),
          local: null,
          pairs: [],
        });
      return map.get(l.q.id);
    }
    const red = (text, color = "red") => esc(text).replace(/\*([^*]+)\*/g, `<b class="pol-${color}">$1</b>`);
    const source = ({ label, url }) =>
      /^https:\/\/[^\s]+$/.test(url)
        ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)} ↗</a>`
        : esc(label);
    const links = (sources) => `<div class="pol-links">${sources.map(source).join("")}</div>`;
    const action = (key, text, value = "", cls = "pol-btn", attrs = "") =>
      button("p-" + key, text, cls, attr("value", value) + " " + attrs);
    const selected = (on) => `aria-pressed="${on}"`;
    function pair(p) {
      const regex = p.terms
        .slice()
        .sort((a, b) => b.length - a.length)
        .map((term) => term.replace(/[.*+?^$()|[\]\\]/g, "\\$&"))
        .join("|");
      const text = p.text
        .split(new RegExp("(" + regex + ")", "g"))
        .map((part, i) => (i % 2 ? `<b class="pol-${p.fix ? "blue" : "red"}">${esc(part)}</b>` : esc(part)))
        .join("");
      const line = (content, verdict) =>
        `<p class="pol-line"><span>${p.label}</span><span>${content} <small>${verdict}</small></span></p>`;
      const ok = "✅ 正确。";
      const bad = p.unsupported ? "❌ 本题不选（材料未体现）。" : "❌ 错误。";
      return `<div class="pol-point">${line(text, p.fix ? bad : ok)}
        ${p.fix ? line(red(p.fix), ok) : ""}
        <p class="pol-why"><b>为什么</b>${esc(p.why)}</p></div>`;
    }
    function original(l, choices) {
      const { q, isGroup } = l;
      const opts =
        choices ||
        `<div class="options" role="group" aria-label="原题选项">${q.options
          .map((option, i) =>
            action(
              "pick",
              `<span class="letter">${letters[i]}</span><span class="option-text">${esc(option)}</span>`,
              letters[i],
              "option",
            ),
          )
          .join("")}</div>`;
      return `<div class="pol-original ${isGroup ? "pol-group" : ""}">
        <p class="pol-stem">${esc(l.prompt)}</p>
        ${isGroup ? l.points.map((p) => `<p class="pol-line"><span>${p.label}</span><span>${esc(p.text)}</span></p>`).join("") : ""}
        ${opts}
        ${
          !choices
            ? `<div class="pol-row pol-bottom"><small>自由复习不计入成绩</small>
          ${action("tab", "直接看解析 →", 1, "pol-link")}</div>`
            : ""
        }
      </div>`;
    }
    function comparison(data, open) {
      if (!data) return "";
      return `<details class="pol-comparison" ${open ? "open" : ""}>
        <summary class="pol-red">${esc(data.title)}</summary>
        <table aria-label="${esc(data.title)}">
          <thead><tr>${data.columns.map((name) => `<th scope="col">${esc(name)}</th>`).join("")}</tr></thead>
          <tbody>${data.rows
            .map(
              ([name, ...cells]) =>
                `<tr><th scope="row">${esc(name)}</th>${cells.map((cell) => `<td>${red(cell)}</td>`).join("")}</tr>`,
            )
            .join("")}</tbody>
        </table>
        <h3>我国社会主要矛盾的两次表述</h3>
        ${data.examples.map(([year, text]) => `<p><b>${esc(year)}</b>　${red(text)}</p>`).join("")}
        <p class="pol-callout">${red(data.takeaway)}</p>
      </details>`;
    }
    function pitfalls(rows, open) {
      if (!rows) return "";
      return `<details class="pol-pitfalls" ${open ? "open" : ""}>
        <summary class="pol-blue">广西省考容易设置的陷阱 · ${rows.length} 组自拟辨析</summary>
        ${rows
          .map(
            ({ wrong, right, why }, i) => `<div class="pol-contrast">
          <p class="pol-line"><span>${circles[i]}</span><span>${red(wrong, "blue")} <small>❌ 错误。</small></span></p>
          <p class="pol-line"><span>${circles[i]}</span><span>${red(right)} <small>✅ 正确。</small></span></p>
          <p class="pol-why"><b>为什么</b>${esc(why)}</p></div>`,
          )
          .join("")}
      </details>`;
    }
    function analysis(l, s, stats, session) {
      const { q } = l,
        prior = stats ? null : previous(q.id);
      const pick = session ? session.grades[q.id]?.pick : s.pick;
      const hint = l.isGroup && pick && pick !== q.answer ? q.optionAnalysis[pick] : "";
      const result =
        stats ||
        `<div class="pol-callout pol-result"><strong>正确答案 ${q.answer}</strong>
        ${s.pick ? `<span>本次试答 ${s.pick} · ${s.pick === q.answer ? "答对了" : "答错了"}</span>` : ""}
        ${prior ? `<small>上次计分练习选 ${esc(prior)}</small>` : ""}</div>`;
      return `${result}<p class="pol-guide">${esc(q.analysis)}</p>
        ${l.number === 1 ? `<div class="pol-callout pol-backread">
          <a href="./zhengji/">《树立和践行正确政绩观》原文精读 · 全 27 则</a>
          <div class="pol-links">
            <a href="./zhengji/#p25">题干 · 第25则</a>
            <a href="./zhengji/#p23">② 第23则</a>
            <a href="./zhengji/#p20">③ 第20则</a>
            <a href="./zhengji/#p26">④ 第26则</a>
          </div>
        </div>` : ""}
        ${l.number === 7 ? `<div class="pol-callout pol-backread">
          <a href="./health/">《加快建设健康中国》核心速背</a>
          <div class="pol-links pol-option-links">
            <a href="./health/#point4">A 资源分配</a>
            <a href="./health/#point3">B 工作方针</a>
            <a href="./health/#point2">C 主导责任</a>
            <a href="./health/#point5">D 公共卫生体系</a>
          </div>
        </div>` : ""}
        ${l.number === 8 ? `<div class="pol-callout pol-backread">
          <a href="./economy/">《扩大内需、就业优先与宏观政策》核心速背</a>
          <div class="pol-links pol-option-links">
            <a href="./economy/#point10">A 培训分工</a>
            <a href="./economy/#point13">B 零工服务</a>
            <a href="./economy/#point11">C 常住地服务</a>
            <a href="./economy/#point12">D 清单层级</a>
          </div>
        </div>` : ""}
        ${l.number === 10 ? `<div class="pol-callout pol-backread">
          <a href="./emergency/">《防灾减灾救灾与应急管理》核心速背</a>
          <div class="pol-links pol-option-links">
            <a href="./emergency/#point5">A 损失与风险</a>
            <a href="./emergency/#point10">B 环境应急</a>
            <a href="./emergency/#point6">C 资源下沉</a>
            <a href="./emergency/#point2">D 设防对象</a>
          </div>
        </div>` : ""}
        ${l.number === 15 ? `<div class="pol-callout pol-backread">
          <a href="./economy/">《扩大内需、就业优先与宏观政策》核心速背</a>
          <div class="pol-links pol-option-links">
            <a href="./economy/#point15">① 再贷款额度与利率</a>
            <a href="./economy/#point14">② 财政科技支出</a>
          </div>
        </div>` : ""}
        ${hint ? `<p class="pol-cue">选项 ${esc(pick)}　${esc(hint)}${l.mode === "count" ? "只凭项数无法确定哪句判错，可到“判断练习”逐句核对。" : ""}</p>` : ""}
        ${l.mode === "negative" ? '<p class="pol-cue">下方对错标记针对句子本身，本题应选标有 ❌ 的一项。</p>' : ""}
        <div class="pol-row"><h3>逐项订正</h3><small><b class="pol-blue">蓝字 · 陷阱</b>　<b class="pol-red">红字 · 必背</b></small></div>
        ${l.points.map(pair).join("")}
        ${
          l.isGroup
            ? `<details><summary>核对 A 至 D 的${l.mode === "count" ? "项数" : "组合"}</summary>
          ${q.options.map((option, i) => `<p><b>${letters[i]}　${esc(option)}</b>　${esc(q.optionAnalysis[letters[i]])}</p>`).join("")}
        </details>`
            : ""
        }
        <div class="pol-callout pol-traps"><h3>命题陷阱</h3>${l.traps.map((t) => `<p>${red(t, "blue")}</p>`).join("")}</div>
        ${comparison(l.comparison, false)}
        ${pitfalls(l.pitfalls, true)}
        ${q.legalBasis ? `<p class="pol-guide">${esc(q.legalBasis)}</p>` : ""}
        <details><summary>核对原文与出处</summary><p>${esc(q.source)}</p>${links(l.refs.map((id) => pack.sources[id]))}</details>
        <div class="pol-row pol-bottom">${action("tab", stats ? "回看原题" : "重做原题", 0, "pol-link")}
        ${action("tab", "逐句判断 →", 2, "btn primary")}</div>`;
    }
    function binary(key, value, labels, disabled = false) {
      return `<div class="pol-binary">${labels
        .map((label, i) =>
          action(key, label, i, "pol-btn", selected(value === i) + (disabled ? " disabled" : "")),
        )
        .join("")}</div>`;
    }
    function judgment(l, s) {
      const material = l.mode === "material";
      const done = s.judged.filter(Number.isInteger).length;
      const isRight = (i) => s.judged[i] === Number(!!l.points[i].fix);
      const right = l.points.filter((p, i) => isRight(i)).length;
      const i = s.index,
        current = l.points[i],
        answered = Number.isInteger(s.judged[i]);
      return `<div class="pol-row"><h3>${material ? "材料能否支持这句话？" : "单独判断这句话"}</h3>
          <small>已判 ${done} / 4　答对 ${right} 句</small></div>
        <div class="pol-index">${l.points
          .map((p, j) =>
            action(
              "index",
              p.label + (Number.isInteger(s.judged[j]) ? (isRight(j) ? " ✓" : " ×") : ""),
              j,
              "pol-btn",
              selected(i === j),
            ),
          )
          .join("")}</div>
        <p class="pol-context">${esc(l.prompt)}</p>
        ${l.mode === "negative" ? "<small>原题要求选非，这里只判断句子本身的正误。</small>" : ""}
        <p class="pol-callout">${current.label}　${esc(current.text)}</p>
        ${binary("judge", s.judged[i], material ? ["符合材料", "不符合材料"] : ["正确", "错误"], answered)}
        ${answered ? `<strong>${isRight(i) ? "答对了" : "这句判断有误"}</strong>${pair(current)}` : ""}
        <div class="pol-row pol-bottom">${action("again", "再练四句", "", "pol-link")}
        ${
          done === 4
            ? action("tab", "复习必背内容 →", 3, "btn primary")
            : action("next", "下一句 →", "", "btn primary")
        }</div>`;
    }
    function recite(l, s) {
      return `<div class="pol-row"><h3 class="pol-red">必背内容</h3>
        ${action("all", s.hidden.size ? "显示全部关键词" : "遮住关键词", "", "pol-link")}</div>
        <div class="pol-cards">${l.cards
          .map((line, i) => {
            const hide = s.hidden.has(i);
            const content = line
              .split("*")
              .map((part, j) =>
                j % 2
                  ? hide
                    ? '<span class="pol-blank">揭晓关键词</span>'
                    : `<b class="pol-red">${esc(part)}</b>`
                  : esc(part),
              )
              .join("");
            const columns = content.split("——");
            const text = columns.map((part) => `<span>${part}</span>`).join("");
            return action(
              "card",
              text,
              i,
              columns.length === 2 ? "pol-card pol-columns" : "pol-card",
              `aria-expanded="${!hide}"`,
            );
          })
          .join("")}</div>
        ${comparison(l.comparison, !s.hidden.size)}
        ${pitfalls(l.pitfalls, false)}
        ${l.more
          .map(
            (
              section,
              i,
            ) => `<details class="pol-more" ${i || s.hidden.size || l.comparison ? "" : "open"}><summary>${esc(section.title)}</summary>
          ${section.lines.map((line) => `<p>${red(line)}</p>`).join("")}</details>`,
          )
          .join("")}
        <div class="pol-row pol-bottom"><small>点击任意一条可单独遮挡或揭晓</small>
        ${action("tab", "练广西变式 →", 4, "pol-link")}</div>`;
    }
    function matching(gx, s) {
      const pairs = gx.pairs;
      if (!pairs) return `<details><summary>查看参考答案与思路</summary><p>${red(gx.solution)}</p></details>`;
      const count = pairs.filter((pair, i) => s.pairs[i] === String(i)).length;
      return `<div class="pol-matches">${pairs
        .map(
          ([item], i) =>
            `<label>${esc(item)}<select data-pair="${i}" aria-label="${esc(item)}对应什么"><option value="">选择对应表述</option>
          ${pairs
            .map((_, j) => {
              const k = (j + pairs.length - 1) % pairs.length;
              return `<option value="${k}" ${s.pairs[i] === String(k) ? "selected" : ""}>${esc(pairs[k][1])}</option>`;
            })
            .join("")}</select></label>`,
        )
        .join("")}</div>
      ${action("check", "核对配对", "", "btn primary")}
      <div class="pol-callout pol-match-result" ${s.checked ? "" : "hidden"}>
        <b>配对正确 ${count} / ${pairs.length}</b>
        ${pairs.map(([item, key], i) => `<p>${!s.pairs[i] ? "未选" : s.pairs[i] === String(i) ? "✓" : "×"}　${esc(item)} → <b class="pol-red">${esc(key)}</b></p>`).join("")}
        <p>${red(gx.solution)}</p>
      </div>`;
    }
    function guangxi({ gx, refs, pitfalls: rows }, s) {
      return `<div class="pol-row"><h3>广西可能怎么考</h3><small>2 道自拟题</small></div>
        ${links(gx.history)}<p class="pol-guide">${esc(gx.observation)}</p>
        <h3 class="pol-task">01　判断正误</h3><p>${esc(gx.test)}</p>
        ${binary("local", s.local, ["正确", "错误"])}
        ${
          s.local === null
            ? ""
            : `<div class="pol-callout">
          <strong>${s.local === Number(!gx.correct) ? "答对了" : "判断有误"}，原句${gx.correct ? "正确" : "错误"}。</strong>
          <p>${red(gx.reason)}</p></div>`
        }
        <h3 class="pol-task">02　${esc(gx.kind)}</h3><p>${esc(gx.prompt)}</p>
        ${matching(gx, s)}${pitfalls(rows, false)}
        <details><summary>参考资料</summary>${links(refs.map((id) => pack.sources[id]))}</details>`;
    }

    function sheet(q, session, choices, stats) {
      const l = lessons.get(q.id),
        s = stateFor(l, session);
      const locked = !!session && !stats;
      if (stats && (!s.graded || s.review !== !!session.finished)) {
        s.page = 1;
        s.graded = true;
        s.review = !!session.finished;
      }
      const tabs = [session ? "原题回看" : "原题重做", "逐项解析", "判断练习", "背诵卡片", "广西变式"];
      const active = locked ? 0 : s.page;
      const parts = [
        () => original(l, choices),
        () => analysis(l, s, stats, session),
        () => judgment(l, s),
        () => recite(l, s),
        () => guangxi(l, s),
      ];
      return `<div class="pol-study" data-lesson="${q.id}">
        <div class="pol-head">
          ${session ? "" : `<small>行测　›　${esc(q.subject)}　›　${esc(q.chapter)}</small>`}
          ${
            locked
              ? ""
              : `<div class="pol-title">${session ? "" : `<b>${String(l.number).padStart(2, "0")}</b>`}
          <h2>${esc(l.title)}</h2><span>${kinds[l.mode]}</span></div>`
          }
          <small>2027 国考 · 行政执法卷 · 第 ${l.number} 题　粉笔网友回忆版</small>
        </div>
        ${
          locked
            ? ""
            : `<div class="pol-tabs" role="group" aria-label="本题学习内容">${tabs
                .map((name, i) =>
                  action(
                    "tab",
                    `<span>${name}</span><span>${["原题", "解析", "判断", "背诵", "广西"][i]}</span>`,
                    i,
                    "pol-tab",
                    selected(active === i),
                  ),
                )
                .join("")}</div>`
        }
        <section class="pol-body" aria-label="${locked ? "原题" : tabs[active]}" aria-live="polite">${parts[active]()}</section>
      </div>`;
    }
    const nav = (number, label, attrs = "") => action("open", label, number, "btn plain", attrs);
    function view() {
      const l = current(),
        n = l.number,
        i = list.indexOf(l);
      return `<div class="pol-view">
        <div class="pol-row pol-top">
          ${button("home", "‹ 返回行测", "quiet")}
          <h1>2027 国考 · 政治理论</h1>
          ${action("start", "整套计分练习", "", "btn primary")}
        </div>
        <div class="pol-row pol-jump">
          <select aria-label="切换原题" id="pol-number">${list
            .map(
              (entry) =>
                `<option value="${entry.number}" ${entry === l ? "selected" : ""}>第 ${entry.number} 题　${esc(entry.title)}</option>`,
            )
            .join("")}</select>
          ${controls(l.q.id, true)}
        </div>
        <article class="card question">${sheet(l.q)}</article>
        <div class="pol-row pol-turn">
          ${nav(list[i - 1]?.number, "‹ 上一题", i === 0 ? "disabled" : "")}<small>${n} / ${list.length}</small>
          ${nav(list[i + 1]?.number, "下一题 ›", i === list.length - 1 ? "disabled" : "")}
        </div>
      </div>`;
    }

    function open(number) {
      const next = list.find((l) => l.number === number) || list[0];
      // 换题时保留当前学习方式，方便连续背诵或做判断。
      const from = location.hash.startsWith("#politics") ? stateFor(current()) : null;
      const tab = from?.page || 0;
      const nextState = stateFor(next);
      nextState.page = tab;
      if (tab === 0) nextState.pick = "";
      if (tab === 3 && from.hidden.size) nextState.hidden = new Set(next.cards.map((_, i) => i));
      go("politics", String(next.number));
    }
    function change(menu, session) {
      if (menu.id === "pol-number") open(Number(menu.value));
      else if (menu.matches("select[data-pair]")) {
        const box = menu.closest("[data-lesson]");
        const s = stateFor(lessons.get(box.dataset.lesson), session);
        s.pairs[Number(menu.dataset.pair)] = menu.value;
        s.checked = false;
        box.querySelector(".pol-match-result").hidden = true;
      }
    }
    function handle(b, session, refresh) {
      const type = b.dataset.action.slice(2),
        value = b.dataset.value,
        n = Number(value);
      if (type === "open") return open(n);
      if (type === "start") return setup(items, "2027 国考行政执法卷 · 政治理论");
      const box = b.closest("[data-lesson]"),
        l = lessons.get(box.dataset.lesson);
      const s = stateFor(l, session);
      const oldPage = s.page;
      switch (type) {
        case "tab":
          s.page = n;
          if (!n) s.pick = "";
          break;
        case "pick":
          s.pick = value;
          s.page = 1;
          break;
        case "index":
          s.index = n;
          break;
        case "judge":
          s.judged[s.index] = n;
          break;
        case "again":
          s.judged = [];
          s.index = 0;
          break;
        case "next":
          for (let i = 1; i <= 4; i++) {
            const j = (s.index + i) % 4;
            if (s.judged[j] === undefined) {
              s.index = j;
              break;
            }
          }
          break;
        case "all":
          s.hidden = new Set(s.hidden.size ? [] : l.cards.map((_, i) => i));
          break;
        case "card":
          if (s.hidden.has(n)) s.hidden.delete(n);
          else s.hidden.add(n);
          break;
        case "local":
          s.local = n;
          break;
        case "check":
          s.checked = true;
          break;
        default:
          return;
      }
      const move = oldPage !== s.page && box.getBoundingClientRect().top < 0;
      refresh(l.q.id);
      const updated = document.querySelector(`[data-lesson="${l.q.id}"]`);
      if (move) updated?.scrollIntoView({ block: "start" });
      const focus =
        oldPage === s.page
          ? `[data-action="p-${type}"][data-value="${value}"]`
          : '.pol-tab[aria-pressed="true"]';
      updated?.querySelector(focus)?.focus({ preventScroll: true });
    }
    return { items, lessons, view, sheet, handle, change };
  }
  return { create, lesson };
})();
if (typeof module !== "undefined") module.exports = Politics;
