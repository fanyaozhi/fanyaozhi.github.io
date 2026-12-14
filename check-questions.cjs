"use strict";
const fs = require("node:fs");
const path = require("node:path");
const Quiz = require("./core.js");
function load(p) {
  return JSON.parse(fs.readFileSync(path.join(__dirname, p), "utf8"));
}
const files = Quiz.files(load("bank.json"));
const bank = Quiz.validate(
  files.flatMap((file) => {
    const rows = load(file);
    if (!Array.isArray(rows) || !rows.length) throw Error(file + " 需要包含非空题目数组");
    return rows;
  }),
);
const demo = Quiz.validate(load("examples.json"), true);
console.log("题库检查通过。正式 " + bank.length + " 题，示例 " + demo.length + " 题。");
module.exports = { bank, demo };
