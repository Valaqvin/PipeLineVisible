import {readFileSync,writeFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
import {dirname,join} from "node:path";

const dir=dirname(fileURLToPath(import.meta.url));
const files=["encoding.mjs","engine.mjs","app.mjs"];
const parts=files.map(name=>readFileSync(join(dir,"src",name),"utf8")
  .replace(/^import .*?;\s*$/gm,"")
  .replace(/^export\s+(?=(?:const|function|class)\b)/gm,"")
  .replace(/^export\s*\{[^}]*\};\s*$/gm,""));
const bundle=`// Generated from ${files.join(", ")}; run node build.mjs after editing source modules.\n(()=>{\n${parts.join("\n\n")}\n})();\n`;
writeFileSync(join(dir,"app.bundle.js"),bundle,"utf8");
console.log(`Wrote app.bundle.js (${bundle.length} chars)`);
