"use strict";
// Assembles game.js from src/part-*.txt (the game source is stored in parts).
const fs = require("fs");
const path = require("path");
const dir = path.join(__dirname, "src");
const parts = fs.readdirSync(dir).filter(f => /^part-\d+\.txt$/.test(f)).sort();
if (!parts.length) { console.error("No source parts found in src/"); process.exit(1); }
const body = parts.map(f => fs.readFileSync(path.join(dir, f), "utf8")).join("\n");
const out = "(function () {\n  \"use strict\";\n" + body + "\n})();\n";
fs.writeFileSync(path.join(__dirname, "game.js"), out);
console.log("game.js built from", parts.length, "parts:", out.length, "bytes");
