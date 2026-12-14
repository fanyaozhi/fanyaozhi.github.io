"use strict";
const fs = require("node:fs");
const path = require("node:path");
const IdiomData = require("./idiom-data.js");

function outsideSite(file) {
  const relative = path.relative(fs.realpathSync.native(__dirname), file);
  if (relative !== ".." && !relative.startsWith(".." + path.sep) && !path.isAbsolute(relative)) {
    throw Error("请把输入文件、截图和输出资料包全部放在公开网站目录之外");
  }
  return file;
}
function readJSON(file) {
  const contents = fs.readFileSync(file, "utf8");
  try {
    return JSON.parse(contents);
  } catch {
    throw Error("JSON 格式错误，请检查输入文件");
  }
}
function localImage(file) {
  const real = outsideSite(fs.realpathSync.native(file));
  const types = new Map([
    [".png", "png"],
    [".jpg", "jpeg"],
    [".jpeg", "jpeg"],
    [".webp", "webp"],
  ]);
  const type = types.get(path.extname(real).toLowerCase());
  if (!type) throw Error("截图须使用 PNG、JPEG 或 WebP 文件");
  const stat = fs.statSync(real);
  if (!stat.isFile() || stat.size > IdiomData.maxImageBytes) throw Error("请使用 16 MiB 以内的截图文件");
  return "data:image/" + type + ";base64," + fs.readFileSync(real, "base64");
}

function makePack(source, destination) {
  const input = outsideSite(fs.realpathSync.native(source));
  const output = outsideSite(
    path.join(fs.realpathSync.native(path.dirname(destination)), path.basename(destination)),
  );
  const pack = readJSON(input);
  if (Array.isArray(pack?.originals)) {
    for (const question of pack.originals) {
      if (typeof question?.image === "string" && !question.image.startsWith("data:")) {
        question.image = localImage(path.resolve(path.dirname(input), question.image));
      }
    }
  }
  const groups = readJSON(path.join(__dirname, "idioms.json"));
  const result = IdiomData.merge(groups, IdiomData.empty(), pack);
  fs.writeFileSync(output, JSON.stringify(result) + "\n", { flag: "wx", mode: 0o600 });
  return result;
}

if (require.main === module) {
  try {
    if (process.argv.length !== 4) throw Error("用法：node make-idiom-pack.cjs 输入.json 新资料包.json");
    const pack = makePack(process.argv[2], process.argv[3]);
    console.log(
      `已生成私人资料包，包含 ${pack.groups.length} 个自定义成语组和 ${pack.originals.length} 道原题。`,
    );
  } catch (error) {
    console.error(error.code === "EEXIST" ? "目标已存在，请指定新文件名。" : error.message);
    process.exitCode = 1;
  }
}
module.exports = makePack;
