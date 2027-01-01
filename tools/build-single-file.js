/* build-single-file.js — inline game/ (css + js) into one preview HTML.
   Usage: node tools/build-single-file.js [outputPath]
   Default output: ~/workspace/proactivity/2027-01-01-curling/curling.html */
"use strict";
const fs = require("fs");
const path = require("path");
const os = require("os");

const root = path.join(__dirname, "..", "game");
const out = process.argv[2] ||
  path.join(os.homedir(), "workspace/proactivity/2027-01-01-curling/curling.html");

let html = fs.readFileSync(path.join(root, "index.html"), "utf8");

html = html.replace(/<link rel="stylesheet" href="css\/style\.css">/, () => {
  const css = fs.readFileSync(path.join(root, "css/style.css"), "utf8");
  return "<style>\n" + css + "\n</style>";
});

html = html.replace(/<script src="js\/([\w-]+)\.js"><\/script>/g, (m, name) => {
  const js = fs.readFileSync(path.join(root, "js", name + ".js"), "utf8");
  return "<script>\n/* ===== js/" + name + ".js ===== */\n" + js + "\n</script>";
});

if (/(?:src|href)="https?:\/\//.test(html)) throw new Error("external reference leaked into build");
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, html);
console.log("built", out, html.length, "bytes");
