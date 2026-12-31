import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
import {dirname,join} from "node:path";
import vm from "node:vm";

const dir=dirname(fileURLToPath(import.meta.url));
const root=join(dir,"..");
const html=readFileSync(join(root,"index.html"),"utf8");
for(const mode of ["SEQ","SEQ+","PIPE-","PIPE"])assert.ok(html.includes(`<option value="${mode}"`),`missing ${mode} selector option`);
const selectMarkup=html.match(/<select id="example">([\s\S]*?)<\/select>/)?.[1]||"";
const names=[...selectMarkup.matchAll(/<option value="([^"]+)">/g)].map(x=>x[1]);
assert.equal(names.length,8,"built-in cases must exist before JavaScript runs");
assert.ok(names.includes("组合 A：预测失败 + ret"));
assert.ok(names.includes("组合 B：load/use + ret"));

const elements=new Map();
function element(id){if(!elements.has(id))elements.set(id,{
  value:"",textContent:"",innerHTML:"",disabled:false,options:[],dataset:{},
  listeners:{},classList:{toggle(){}},addEventListener(event,handler){this.listeners[event]=handler},querySelectorAll(){return []},append(option){this.options.push(option)}
});return elements.get(id);}
const select=element("example");select.options=names.map(value=>({value,textContent:value}));select.value=names[0];
element("architecture").value="PIPE";
const document={getElementById:element,createElement:()=>({value:"",textContent:""}),addEventListener(){}};
const context={document,console,setInterval,clearInterval,HTMLTextAreaElement:class{},HTMLInputElement:class{},HTMLSelectElement:class{}};
vm.runInNewContext(readFileSync(join(root,"app.bundle.js"),"utf8"),context,{filename:"app.bundle.js"});
assert.equal(select.options.length,8,"startup should not duplicate built-in cases");
assert.match(element("source").value,/irmovq \$10, %rax/);
assert.equal(element("error").textContent,"");
assert.match(element("listing").innerHTML,/30 f0/);
for(const mode of ["SEQ","SEQ+","PIPE-","PIPE"])assert.ok(element("comparison").innerHTML.includes(`data-arch="${mode}"`),`missing ${mode} comparison`);
for(const mode of ["SEQ","SEQ+","PIPE-","PIPE"]){element("architecture").value=mode;element("architecture").listeners.change();assert.match(element("architecture-name").textContent,/SEQ|PIPE/);assert.equal(element("architecture-name").textContent,mode==="PIPE-"?"PIPE−":mode);}
element("architecture").value="PIPE-";element("architecture").listeners.change();
for(let i=0;i<5;i++)element("next").onclick();
assert.equal(element("cycle").textContent,5);
assert.match(element("comparison").innerHTML,/当前进度：5 周期/);
element("architecture").value="PIPE";element("architecture").listeners.change();
for(let i=0;i<2;i++)element("next").onclick();
assert.equal(element("cycle").textContent,2);
element("architecture").value="PIPE-";element("architecture").listeners.change();
assert.equal(element("cycle").textContent,5,"PIPE- should resume at its saved position");
element("next").onclick();assert.equal(element("cycle").textContent,6);
element("architecture").value="PIPE";element("architecture").listeners.change();
assert.equal(element("cycle").textContent,2,"PIPE should retain its separate position");
element("reset").onclick();assert.equal(element("cycle").textContent,0);
element("architecture").value="PIPE-";element("architecture").listeners.change();
assert.equal(element("cycle").textContent,6,"resetting PIPE must not reset PIPE-");
element("load").onclick();assert.equal(element("cycle").textContent,0);
element("architecture").value="PIPE";element("architecture").listeners.change();
assert.equal(element("cycle").textContent,0,"loading a program resets all architectures");
console.log("UI startup and eight built-in options passed");
