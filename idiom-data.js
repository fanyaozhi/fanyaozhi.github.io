"use strict";
const IdiomData = (() => {
  const empty = () => ({ version: 1, kind: "idiom-pack", groups: [], originals: [] });
  // 仅用于读取旧版个人记录，保留编号，不再提供这些组的词条和练习。
  const retired = new Set([
    "zhong-wang",
    "yi-wei",
    "fei-yi",
    "yu-fang",
    "zhi-yi",
    "zhi-ben",
    "tan-tu",
    "qu-yi",
    "zhi-hui",
    "yi-ci",
    "geng-xin",
    "bu-bian",
  ]);
  const isRetired = (id) => retired.has(id);

  function check(ok, message) {
    if (!ok) throw Error(message);
  }
  function fields(row, keys, label) {
    check(
      row &&
        Object.getPrototypeOf(row) === Object.prototype &&
        Object.keys(row).every((key) => keys.includes(key)),
      label + " 的字段不正确",
    );
  }
  function id(value, label) {
    check(
      typeof value === "string" &&
        /^[a-zA-Z0-9][a-zA-Z0-9-]{0,79}$/.test(value) &&
        !(value in Object.prototype) &&
        value !== "prototype",
      label + " 编号无效",
    );
    return value;
  }
  function text(value, label) {
    check(typeof value === "string" && value.trim(), label + " 需要填写文字");
    return value.trim();
  }
  function names(list, terms, min, label) {
    check(
      Array.isArray(list) &&
        list.length >= min &&
        new Set(list).size === list.length &&
        list.every((term) => terms.includes(term)),
      label + " 应选用本组内不重复的成语",
    );
    return [...list];
  }

  const wordKeys = ["term", "meaning", "tone", "usage", "collocation", "example", "trap"];
  function group(row, i) {
    const label = "第 " + (i + 1) + " 组成语";
    fields(row, ["id", "category", "contrast", "words", "drills"], label);
    const groupId = id(row.id, label);
    check(
      Array.isArray(row.words) && row.words.length >= 2 && row.words.length <= 8,
      label + " 需要 2 至 8 个成语",
    );
    const words = row.words.map((word, j) => {
      const title = label + " 第 " + (j + 1) + " 个词";
      fields(word, wordKeys, title);
      return Object.fromEntries(wordKeys.map((k) => [k, text(word[k], title + " " + k)]));
    });
    const terms = words.map((w) => w.term);
    check(new Set(terms).size === terms.length, label + " 有重复的成语");
    check(Array.isArray(row.drills) && row.drills.length, label + " 缺少练习题");
    const sentences = new Set();
    const drills = row.drills.map((drill, j) => {
      const title = label + " 第 " + (j + 1) + " 道练习";
      fields(drill, ["sentence", "answer", "reason", "options"], title);
      const sentence = text(drill.sentence, title + " 题干");
      check(/^[^＿]*＿＿＿＿[^＿]*$/u.test(sentence), title + " 须含一处四个全角下划线");
      check(!sentences.has(sentence), title + " 题干重复");
      sentences.add(sentence);
      const result = { sentence, answer: drill.answer, reason: text(drill.reason, title + " 解析") };
      if (Object.hasOwn(drill, "options")) result.options = names(drill.options, terms, 2, title + " 选项");
      check((result.options || terms).includes(drill.answer), title + " 答案不在选项中");
      return result;
    });
    return {
      id: groupId,
      category: text(row.category, label + " 分类"),
      contrast: text(row.contrast, label + " 辨析"),
      words,
      drills,
    };
  }
  function validateGroups(rows) {
    check(Array.isArray(rows), "成语组应为数组");
    const groups = rows.map(group);
    check(new Set(groups.map((g) => g.id)).size === groups.length, "成语组编号重复");
    return groups;
  }

  const maxImageBytes = 16 * 1024 * 1024;
  function validateImage(url, label) {
    const prefix = typeof url === "string" && /^data:image\/(png|jpeg|webp);base64,/.exec(url);
    check(prefix, label + " 请使用 PNG、JPEG 或 WebP 截图");
    const data = url.slice(prefix[0].length);
    const padding = data.endsWith("==") ? 2 : data.endsWith("=") ? 1 : 0;
    check((data.length * 3) / 4 - padding <= maxImageBytes, label + " 截图超过 16 MiB");
    check(
      data.length >= 16 && data.length % 4 === 0 && /^[a-zA-Z0-9+/]+={0,2}$/.test(data),
      label + " 截图编码无效",
    );
    const bytes = atob(data.slice(0, 16));
    const matches = {
      png: bytes.startsWith("\x89PNG\r\n\x1a\n"),
      jpeg: bytes.startsWith("\xff\xd8\xff"),
      webp: bytes.startsWith("RIFF") && bytes.slice(8, 12) === "WEBP",
    };
    check(matches[prefix[1]], label + " 截图文件与格式不符");
  }

  function original(row, i, groups, saved) {
    const label = "第 " + (i + 1) + " 道原题";
    fields(row, ["id", "groupId", "text", "image", "answer", "picked", "focus"], label);
    const result = { id: id(row.id, label), groupId: id(row.groupId, label + " 对应成语组") };
    const target = groups.get(result.groupId);
    check(target || (saved && isRetired(result.groupId)), label + " 引用了不存在的成语组");
    if (Object.hasOwn(row, "text")) result.text = text(row.text, label + " 原文");
    if (Object.hasOwn(row, "image")) {
      validateImage(row.image, label);
      result.image = row.image;
    }
    check(result.text || result.image, label + " 缺少原文或截图");
    for (const key of ["answer", "picked"]) {
      if (Object.hasOwn(row, key)) result[key] = text(row[key], label + " " + key);
    }
    const terms = target?.words.map((w) => w.term) || [];
    if (Object.hasOwn(row, "focus")) {
      if (!target) {
        check(Array.isArray(row.focus) && row.focus.length <= 8, label + " 重点词无效");
        for (const word of row.focus) terms.push(text(word, label + " 重点词"));
      }
      result.focus = names(row.focus, terms, 1, label + " 重点词");
    } else {
      const focus = [...new Set([result.answer, result.picked].filter((word) => terms.includes(word)))];
      if (focus.length) result.focus = focus;
    }
    return result;
  }

  // 按固定顺序重建字段，再比较内容。合并失败时不改变两份输入中的任何记录。
  function insert(map, item, label) {
    if (!map.has(item.id)) {
      map.set(item.id, item);
      return true;
    }
    check(
      JSON.stringify(map.get(item.id)) === JSON.stringify(item),
      label + " " + item.id + " 与已有内容冲突，请核对编号",
    );
    return false;
  }
  function merge(publicGroups, oldPack, newPack) {
    const groups = new Map(validateGroups(publicGroups).map((g) => [g.id, g]));
    const originals = new Map();
    const result = empty();
    for (const pack of [oldPack, newPack]) {
      fields(pack, ["version", "kind", "groups", "originals"], "资料包");
      check(
        pack.version === 1 && pack.kind === "idiom-pack" && Array.isArray(pack.originals),
        "请选择成语本私人资料包",
      );
      for (const row of validateGroups(pack.groups)) {
        if (insert(groups, row, "成语组")) result.groups.push(row);
      }
    }
    oldPack.originals.forEach((row, i) => insert(originals, original(row, i, groups, true), "原题"));
    newPack.originals.forEach((row, i) => insert(originals, original(row, i, groups, false), "原题"));
    result.originals = [...originals.values()];
    return result;
  }

  const restore = (publicGroups, saved) => merge(publicGroups, saved, empty());
  return { validateGroups, empty, merge, restore, isRetired, maxImageBytes };
})();
if (typeof module !== "undefined") module.exports = IdiomData;
