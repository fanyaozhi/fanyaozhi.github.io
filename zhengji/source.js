"use strict";
const ReadingSource = (() => {
  // 教育部官网转载自《求是》。只在浏览器内使用经核对的正文与落款。
  const url = "https://hudong.moe.gov.cn/jyb_xwfb/moe_176/202603/t20260331_1432584.html";
  const store = "zhengji.article.2026-07.v1";
  const key = "zhengji27.mine";
  const checksum = (text) => Array.from(text).reduce((sum, ch) => (sum * 31 + ch.charCodeAt(0)) >>> 0, 0);
  function extract(html) {
    // 使用惰性模板读取段落，不把外部脚本、图片或 HTML 插入当前文档。
    const t = document.createElement("template");
    t.innerHTML = html;
    const scope = t.content.querySelector(".clipboard_text .highlight") || t.content;
    return Array.from(scope.querySelectorAll("p"), (p) => p.textContent.trim()).join("\n");
  }
  function parse(raw, meta) {
    const lines = raw
      .normalize("NFC")
      .replace(/[\u200b\ufeff]/g, "")
      .split(/\r?\n/)
      .map((t) => t.trim())
      .filter(Boolean);
    let last = -1;
    return meta.map((r) => {
      const label = "第" + r.n + "则";
      const start = lines.findIndex((text, i) => i > last && text.replace(/\s/g, "") === r.n);
      if (start < 0) throw Error("没有找到" + label + "。请保留单独一行的中文序号。");
      const end = lines.findIndex((text, i) => i > start && /^[（(]20\d{2}年/.test(text));
      if (end < 0 || !lines[end].includes(r.date) || !/[)）]$/.test(lines[end]))
        throw Error(label + "的日期或落款不完整。");
      const content = lines
        .slice(start + 1, end)
        .join("")
        .replace(/\s/g, "");
      if (content.length !== r.lens.reduce((a, b) => a + b, 0) || checksum(content) !== r.check)
        throw Error(label + "与原刊不一致，已停止载入，避免旁批错位。");
      last = end;
      let pos = 0;
      const paras = r.lens.map((size) => {
        const s = content.slice(pos, pos + size);
        pos += size;
        return s;
      });
      return { paras, date: lines[end] };
    });
  }
  async function get(meta) {
    try {
      const raw = localStorage.getItem(key);
      if (raw) return { sections: parse(raw, meta), via: "本机导入的原文", manual: true };
    } catch {}
    // 不通过站点代理或转存原文。网络不稳时可复用本机上次校验成功的响应。
    let cache;
    try {
      cache = await caches.open(store);
      const cached = await cache.match(url);
      if (cached)
        return { sections: parse(extract(await cached.text()), meta), via: "教育部官网转载 · 本机缓存" };
    } catch {}
    for (const delay of [4500, 7000]) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), delay);
      try {
        const response = await fetch(url, {
          signal: controller.signal,
          credentials: "omit",
          referrerPolicy: "no-referrer",
        });
        if (!response.ok) continue;
        const saved = cache && response.clone();
        const sections = parse(extract(await response.text()), meta);
        if (cache && !/no-store/i.test(response.headers.get("cache-control") || ""))
          cache.put(url, saved).catch(() => {});
        return { sections, via: "教育部官网转载" };
      } catch {
      } finally {
        clearTimeout(timeout);
      }
    }
    return { sections: null, via: "背诵提要" };
  }
  return { url, key, checksum, extract, parse, get };
})();
if (typeof module !== "undefined") module.exports = ReadingSource;
