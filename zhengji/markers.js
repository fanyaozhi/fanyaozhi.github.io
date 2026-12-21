"use strict";
const Markers = (() => {
  // 半开区间，位置相对于一则的正文，忽略旁批、标题和日期。
  const validColor = (c) => typeof c === "string" && /^#[0-9a-f]{6}$/i.test(c);
  function edit(previous, from, to, color) {
    if (
      !Number.isInteger(from) ||
      !Number.isInteger(to) ||
      from < 0 ||
      from >= to ||
      (color !== null && !validColor(color))
    )
      return previous;
    const pieces = [];
    for (const [a, b, c] of previous) {
      if (b <= from || a >= to) pieces.push([a, b, c]);
      else {
        if (a < from) pieces.push([a, from, c]);
        if (b > to) pieces.push([to, b, c]);
      }
    }
    if (color) pieces.push([from, to, color]);
    const out = [];
    for (const piece of pieces.sort((a, b) => a[0] - b[0])) {
      const last = out.at(-1);
      if (last && last[1] === piece[0] && last[2] === piece[2]) last[1] = piece[1];
      else out.push(piece);
    }
    return out;
  }
  function validRanges(ranges, length) {
    return (
      Array.isArray(ranges) &&
      ranges.every(
        (entry, k) =>
          Array.isArray(entry) &&
          entry.length === 3 &&
          Number.isInteger(entry[0]) &&
          Number.isInteger(entry[1]) &&
          entry[0] >= 0 &&
          entry[0] < entry[1] &&
          entry[1] <= length &&
          validColor(entry[2]) &&
          (k === 0 || entry[0] >= ranges[k - 1][1]),
      )
    );
  }
  function create({
    rows,
    sourceText,
    isFull,
    read,
    save,
    mode,
    openPop,
    close,
    escape: e,
    go,
    resize,
    writable,
  }) {
    const $ = (s) => document.getElementById(s),
      book = document.querySelector(".book"),
      toolbar = document.querySelector(".inkbar");
    const palette = [
      ["黄", "#ffdc38"],
      ["绿", "#64dba2"],
      ["蓝", "#73bfff"],
      ["紫", "#bf98ff"],
      ["粉", "#ff91a1"],
    ];
    const key = isFull ? "ink.original.1" : "ink.outline.1",
      previous = read(key, []);
    const marks = sourceText.map((t, i) => (validRanges(previous?.[i], t.length) ? previous[i] : []));
    const undoStack = [];
    const paragraphs = rows.map((row) => Array.from(row.querySelectorAll(".passage")));
    let selectedColor = validColor(read("color")) ? read("color") : palette[0][1];
    let painting = false,
      anchor = null,
      pending = null,
      noticeTimer;
    const press = (btn, v) => btn.setAttribute("aria-pressed", String(v));
    const count = () => marks.reduce((n, row) => n + row.length, 0);
    const controls = () => {
      $("undoInk").disabled = !undoStack.length;
      $("inkCount").textContent = count();
      $("cancelInk").hidden = !anchor && !pending;
      for (const b of toolbar.querySelectorAll("button[data-color]"))
        press(b, b.dataset.color === selectedColor);
      press($("eraser"), selectedColor === null);
      const custom = selectedColor && !palette.some((p) => p[1] === selectedColor);
      document.querySelector(".custom").classList.toggle("chosen", !!custom);
      if (custom) $("picker").value = selectedColor;
    };
    function hint(text, temporary = false) {
      clearTimeout(noticeTimer);
      $("inkInfo").textContent =
        text ||
        (selectedColor ? "点首字、末字上色，或选词后点色块。" : "点已标色的字擦除整段，或选词后点擦除。");
      if (temporary) noticeTimer = setTimeout(() => hint(), 2800);
      controls();
    }
    // 只包裹可见的文本节点，保留原有的红字、各组跳转和自测事件。
    function unwrap(i) {
      for (const p of paragraphs[i]) {
        for (const n of p.querySelectorAll("[data-char],mark[data-note]"))
          n.replaceWith(document.createTextNode(n.textContent));
        p.normalize();
      }
    }
    const background = (node, c) => {
      if (c) node.style.backgroundColor = c + "75";
    };
    function draw(i) {
      unwrap(i);
      if (mode() !== "mark" || (!painting && !marks[i].length)) return;
      let offset = 0;
      for (const p of paragraphs[i]) {
        p.dataset.offset = offset;
        const nodes = [],
          walker = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
        let n;
        while ((n = walker.nextNode())) nodes.push(n);
        for (const t of nodes) {
          const start = offset,
            end = offset + t.length,
            fragment = document.createDocumentFragment();
          offset = end;
          if (painting) {
            let at = start;
            for (const ch of t.data) {
              const span = document.createElement("span");
              span.dataset.char = at;
              span.textContent = ch;
              const range = marks[i].find(([a, b]) => a <= at && b > at);
              if (range) {
                span.dataset.note = range[0];
                background(span, range[2]);
              }
              fragment.append(span);
              at += ch.length;
            }
          } else {
            let last = start;
            for (const [a, b, c] of marks[i]) {
              if (a >= end) break;
              if (start >= b) continue;
              const from = Math.max(start, a),
                to = Math.min(end, b);
              fragment.append(t.data.slice(last - start, from - start));
              const mark = document.createElement("mark");
              mark.dataset.note = a;
              mark.textContent = t.data.slice(from - start, to - start);
              background(mark, c);
              fragment.append(mark);
              last = to;
            }
            if (last === start) continue;
            fragment.append(t.data.slice(last - start));
          }
          t.replaceWith(fragment);
        }
      }
    }
    function cancel() {
      if (anchor) anchor.node.classList.remove("beginMark");
      anchor = null;
      pending = null;
      if (painting) hint();
    }
    function persist(i) {
      save(key, marks);
      draw(i);
      hint(writable() ? "已保存到当前浏览器。" : "浏览器限制存储，本次标色只能在本页显示。", true);
    }
    function apply(i, from, to, color) {
      if (from > to) [from, to] = [to, from];
      const next = edit(marks[i], from, to, color);
      cancel();
      window.getSelection()?.removeAllRanges();
      if (JSON.stringify(next) === JSON.stringify(marks[i])) {
        hint(color ? "已是这个颜色。" : "选中的文字没有个人标色。", true);
        return;
      }
      undoStack.push([i, marks[i]]);
      if (undoStack.length > 80) undoStack.shift();
      marks[i] = next;
      persist(i);
    }
    function selection() {
      const sel = window.getSelection();
      if (!sel || !sel.rangeCount || sel.isCollapsed) return null;
      const range = sel.getRangeAt(0);
      function pos(node, offset) {
        const p = (node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement)?.closest(".passage");
        if (!p) return null;
        const i = Number(p.closest(".spread").dataset.ix) - 1;
        const part = paragraphs[i].indexOf(p);
        const prefix = paragraphs[i].slice(0, part).reduce((a, x) => a + x.textContent.length, 0);
        const lead = document.createRange();
        lead.selectNodeContents(p);
        lead.setEnd(node, offset);
        return [i, prefix + lead.toString().length];
      }
      const a = pos(range.startContainer, range.startOffset),
        b = pos(range.endContainer, range.endOffset);
      if (!a || !b || a[0] !== b[0] || a[1] >= b[1]) return null;
      return [a[0], a[1], b[1]];
    }
    function remember() {
      if (!painting) return;
      const s = selection();
      if (s) {
        cancel();
        pending = s;
        hint("已选 " + (s[2] - s[1]) + " 字，请点色块或擦除。");
      }
    }
    function choose(color) {
      const s = pending || selection();
      selectedColor = color;
      if (color) save("color", color);
      if (s) apply(...s, color);
      else {
        cancel();
        hint();
      }
    }
    document.addEventListener("selectionchange", remember);
    toolbar.addEventListener("pointerdown", remember, { capture: true });
    for (const [label, color] of palette) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.title = label + "色";
      btn.setAttribute("aria-label", btn.title);
      btn.dataset.color = color;
      btn.style.setProperty("--paint", color);
      btn.onclick = () => choose(color);
      toolbar.querySelector(".swatches").append(btn);
    }
    $("picker").onchange = () => choose($("picker").value);
    $("eraser").onclick = () => choose(null);
    $("cancelInk").onclick = () => {
      cancel();
      window.getSelection()?.removeAllRanges();
    };
    $("undoInk").onclick = () => {
      if (!undoStack.length) return;
      const [i, v] = undoStack.pop();
      marks[i] = v;
      cancel();
      persist(i);
      const r = rows[i].getBoundingClientRect();
      if (r.bottom < 200 || r.top > innerHeight) go(i + 1);
      hint(writable() ? "已撤销上一次操作。" : "本次操作仅在本页有效。", true);
    };
    const inkBtn = $("ink");
    function setState(on) {
      painting = on;
      cancel();
      if (on && !selectedColor) selectedColor = validColor(read("color")) ? read("color") : palette[0][1];
      press(inkBtn, on);
      inkBtn.textContent = on ? "完成" : "标色";
      inkBtn.setAttribute("aria-label", on ? "完成标色" : "自行标色");
      toolbar.hidden = !on;
      book.classList.toggle("painting", on);
      if (on) {
        hint();
        window.getSelection()?.removeAllRanges();
      }
      resize();
    }
    inkBtn.onclick = () => {
      const captured = selection(),
        bar = document.querySelector(".bar");
      const ref = rows.find((r) => r.getBoundingClientRect().bottom > bar.offsetHeight + 30);
      const delta = ref ? ref.getBoundingClientRect().top - bar.offsetHeight : 0;
      const hold = scrollY > 5;
      setState(!painting);
      rows.forEach((_, i) => draw(i));
      if (hold && ref) window.scrollBy(0, ref.getBoundingClientRect().top - bar.offsetHeight - delta);
      if (painting && captured) {
        pending = captured;
        hint("已选 " + (captured[2] - captured[1]) + " 字，请点颜色。");
      }
    };
    $("sheets").addEventListener(
      "click",
      (ev) => {
        if (!painting) return;
        const char = ev.target.closest("[data-char]");
        if (!char) return;
        ev.stopPropagation();
        ev.preventDefault();
        const s = selection();
        if (s) {
          remember();
          return;
        }
        pending = null;
        const i = Number(char.closest(".spread").dataset.ix) - 1;
        const at = Number(char.dataset.char),
          end = at + char.textContent.length;
        if (!selectedColor) {
          const pick = marks[i].find(([a, b]) => a <= at && at < b);
          if (pick) apply(i, pick[0], pick[1], null);
          else hint("这里没有个人标色，原有红字会保留。", true);
          return;
        }
        if (!anchor || anchor.i !== i) {
          cancel();
          anchor = { node: char, at, end, i };
          char.classList.add("beginMark");
          hint("已选“" + char.textContent + "”，再点同一则的末字。");
        } else apply(i, Math.min(anchor.at, at), Math.max(anchor.end, end), selectedColor);
      },
      true,
    );
    $("inkList").onclick = () => {
      cancel();
      const buttons = marks.flatMap((ranges, i) =>
        ranges.map(
          ([a, b, c]) =>
            '<button class="ink-link" data-at="' +
            a +
            '" data-id="' +
            i +
            '"><span style="background:' +
            c +
            '75">第 ' +
            (i + 1) +
            " 则</span> " +
            e(sourceText[i].slice(a, b)) +
            "</button>",
        ),
      );
      openPop(
        "我的标色 · " + buttons.length + " 处",
        '<p class="subdued">仅保存在当前设备和浏览器。点一条回到正文，原文和提要的标色分开保存。</p>' +
          (buttons.join("") || "<p>点两个字选定范围，就能在这里看到自己的标色。</p>"),
      );
      for (const b of document.querySelectorAll(".ink-link"))
        b.onclick = () => {
          close();
          const i = Number(b.dataset.id);
          go(i + 1);
          const target = rows[i].querySelector('[data-note="' + b.dataset.at + '"]');
          if (target) target.scrollIntoView({ block: "center" });
        };
    };
    return {
      active: () => painting,
      cancel,
      beforeRender() {
        if (painting) setState(false);
        rows.forEach((_, i) => unwrap(i));
      },
      afterRender() {
        inkBtn.hidden = mode() !== "mark";
        if (mode() === "mark")
          rows.forEach((_, i) => {
            if (marks[i].length) draw(i);
          });
      },
    };
  }
  return { create, edit, validRanges };
})();
if (typeof module !== "undefined") module.exports = Markers;
