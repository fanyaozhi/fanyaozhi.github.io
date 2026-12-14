"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { empty, validateGroups, merge } = require("./idiom-data.js");
const makePack = require("./make-idiom-pack.cjs");

const terms = ["未雨绸缪", "防微杜渐", "亡羊补牢", "临渴掘井"];
const group = {
  id: "test-1",
  category: "时机",
  contrast: "比较采取措施的时间。",
  words: terms.map((term) => ({
    term,
    meaning: "释义",
    tone: "色彩",
    usage: "用法",
    collocation: "搭配",
    example: "例句",
    trap: "误区",
  })),
  drills: [
    {
      sentence: "汛期尚未到来，我们就要＿＿＿＿，提前储备物资。",
      answer: terms[0],
      reason: "强调提前准备。",
    },
  ],
};
const question = {
  id: "private-1",
  groupId: group.id,
  text: "自编测试用题",
  answer: terms[0],
  picked: terms[1],
};
const withOriginal = (extra) => ({ ...empty(), originals: [{ ...question, ...extra }] });
const png = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";

test("拒绝题干空缺、选项与答案不匹配、重复词、重复编号和缺失字段", () => {
  assert.deepEqual(validateGroups([group]), [group]);
  const drill = group.drills[0];
  const pair = { ...drill, options: terms.slice(0, 2) };
  assert.deepEqual(validateGroups([{ ...group, drills: [pair] }])[0].drills[0], pair);
  for (const invalid of [
    { ...drill, sentence: "＿＿＿＿＿" },
    { ...drill, sentence: "＿＿＿＿与＿＿＿＿" },
    { ...drill, options: terms.slice(1) },
    { ...drill, options: [terms[0], terms[0]] },
    { ...drill, answer: "叶公好龙" },
    { ...drill, reason: null },
  ])
    assert.throws(() => validateGroups([{ ...group, drills: [invalid] }]));
  assert.throws(() => validateGroups([{ ...group, words: [group.words[0], group.words[0]] }]));
  assert.throws(() => validateGroups([{ ...group, words: [group.words[0], {}] }]));
  assert.throws(() => validateGroups([group, group]));
});

test("原题可关联公开组，从正确项和错选项推导重点，手动指定优先", () => {
  const add = (extra) => merge([group], empty(), withOriginal(extra)).originals[0];
  assert.deepEqual(add().focus, terms.slice(0, 2));
  assert.deepEqual(add({ picked: terms[0] }).focus, [terms[0]]);
  assert.deepEqual(add({ focus: [terms[2]] }).focus, [terms[2]]);
  assert.equal(add({ answer: "A", picked: "B" }).focus, undefined);
  assert.throws(() => add({ groupId: "missing" }));
  assert.throws(() => add({ focus: ["陌生词"] }));
  assert.throws(() => add({ focus: [] }));
  assert.throws(() => add({ text: " " }));
});

test("增量合并可引用先前的私有组，重复导入幂等，冲突不修改已有数据", () => {
  const initial = { ...withOriginal(), groups: [group] };
  const existing = merge([], empty(), initial);
  const extra = withOriginal({ id: "extra", text: "另一道自编题" });
  const both = merge([], existing, extra);
  assert.equal(both.groups.length, 1);
  assert.equal(both.originals.length, 2);
  assert.deepEqual(merge([], both, initial), both);
  assert.deepEqual(merge([group], empty(), initial).groups, []);
  assert.throws(() => merge([], existing, withOriginal({ text: "不同内容" })), /冲突/);
  const conflict = { ...empty(), groups: [{ ...group, category: "不同分类" }] };
  assert.throws(() => merge([group], empty(), conflict), /冲突/);
  assert.deepEqual(existing, merge([], empty(), initial));
  assert.equal(initial.originals[0].focus, undefined);
});

test("只接收白名单图片格式和字段，拒绝错误版本、原型属性及危险编号", () => {
  for (const image of [
    "https://example.org/test.png",
    "data:image/svg+xml;base64," + png,
    "data:image/jpeg;base64," + png,
    "data:image/png;base64,PGh0bWw+PC9odG1sPg==",
    "data:image/png;base64," + png + '"',
    123,
  ])
    assert.throws(() => merge([group], empty(), withOriginal({ image })));
  const badKey = JSON.parse('{"__proto__":{"x":true}}');
  for (const pack of [
    withOriginal({ id: "constructor" }),
    withOriginal({ id: "__proto__" }),
    withOriginal(badKey),
    { ...empty(), version: 2 },
    { ...empty(), kind: "wrong" },
    { ...empty(), ...badKey },
    { ...empty(), originals: null },
  ])
    assert.throws(() => merge([group], empty(), pack));
  assert.equal(Object.prototype.x, undefined);
});

test("资料包命令按输入文件解析截图，不覆盖文件，也不能借助软链接写入公开目录", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "idiom-pack-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const input = path.join(dir, "input.json");
  const output = path.join(dir, "output.json");
  const link = path.join(dir, "site");
  fs.symlinkSync(__dirname, link, "dir");
  fs.writeFileSync(path.join(dir, "test.png"), Buffer.from(png, "base64"));
  fs.writeFileSync(
    input,
    JSON.stringify({
      ...empty(),
      groups: [group],
      originals: [{ id: "only-image", groupId: group.id, image: "test.png" }],
    }),
  );
  assert.throws(() => makePack(input, path.join(link, "idiom-data.js")), /公开网站/);
  assert.throws(() => makePack(__filename, output), /公开网站/);
  const pack = makePack(input, output);
  assert.equal(pack.originals[0].image, "data:image/png;base64," + png);
  assert.throws(() => makePack(input, output), { code: "EEXIST" });
  assert.deepEqual(JSON.parse(fs.readFileSync(output, "utf8")), pack);
});
