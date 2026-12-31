import {createMachine,ARCHITECTURES,REGS,hex} from "./engine.mjs";

const examples={
  "基础流动":`# 两个立即数相加
  irmovq $10, %rax
  irmovq $3, %rbx
  addq %rbx, %rax
  halt`,
  "数据转发":`# 连续依赖，无需暂停
  irmovq $7, %rax
  irmovq $5, %rbx
  addq %rax, %rbx
  subq %rax, %rbx
  halt`,
  "load/use 暂停":`# 内存取数后立即使用
  irmovq data, %rbx
  mrmovq 0(%rbx), %rax
  addq %rax, %rcx
  halt
.pos 0x300
data: .quad 42`,
  "分支预测失败":`# je 被预测跳转，实际不跳转
  irmovq $1, %rax
  irmovq $2, %rbx
  subq %rax, %rbx
  je wrong
  irmovq $9, %rcx
  halt
wrong:
  irmovq $99, %rcx
  halt`,
  "调用与返回":`  irmovq stack, %rsp
  call fn
  irmovq $7, %rbx
  halt
fn:
  irmovq $5, %rax
  ret
.pos 0x400
stack:`,
  "栈指针转发":`  irmovq stack, %rsp
  irmovq $0x3f3f, %rax
  pushq %rax
  popq %rsp
  rrmovq %rsp, %rbx
  halt
.pos 0x300
stack:`,
  "组合 A：预测失败 + ret":`# 预测跳转到 ret，但条件不成立；ret 应被撤销
  irmovq $1, %rax
  irmovq $2, %rbx
  subq %rax, %rbx
  je wrong
  irmovq $9, %rcx
  halt
wrong:
  ret`,
  "组合 B：load/use + ret":`# 先把新栈指针装入 %rsp，再执行 ret
  irmovq data, %rbx
  mrmovq 0(%rbx), %rsp
  ret
target:
  irmovq $7, %rax
  halt
.pos 0x300
data: .quad stack
.pos 0x400
stack: .quad target`
};
const $=id=>document.getElementById(id);
let machine=null, selected=-1, timer=null, decimal=false, comparison=[];
let liveMachines=new Map(), selectedByMode=new Map();
const fmt=v=>decimal?BigInt.asIntN(64,v).toString():hex(v);
const short=v=>v===null||v===undefined?"—":`0x${BigInt(v).toString(16)}`;
const escape=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"})[c]);
const stageNames={F:"取指",D:"译码",E:"执行",M:"访存",W:"写回"};

function load(){stop();try{
  const source=$("source").value;
  const nextMachines=new Map(Object.keys(ARCHITECTURES).map(mode=>[mode,createMachine(source,mode)]));
  liveMachines=nextMachines;selectedByMode=new Map(Object.keys(ARCHITECTURES).map(mode=>[mode,-1]));
  machine=liveMachines.get($("architecture").value);selected=-1;$("error").textContent="";
  buildComparison();render();
}catch(e){$("error").textContent=e.message;}}
function switchArchitecture(mode){if(!ARCHITECTURES[mode]||!liveMachines.has(mode))return;
  stop();if(machine)selectedByMode.set(machine.mode,selected);
  $("architecture").value=mode;machine=liveMachines.get(mode);selected=selectedByMode.get(mode)??-1;
  renderComparison();render();}
function buildComparison(){const modes=Object.keys(ARCHITECTURES);comparison=modes.map(mode=>{const model=createMachine($("source").value,mode);model.run(300);const stalls=model.history.filter(t=>t.signals.control.D_stall).length;const squashes=model.history.reduce((n,t)=>n+t.squashed.length,0);return {mode,model,stalls,squashes};});renderComparison();}
function renderComparison(){const reference=comparison.find(x=>x.mode==="SEQ")?.model;const instructionCount=reference?.history.length||0;const signature=m=>JSON.stringify({status:m.status,regs:Object.entries(m.regs).map(([k,v])=>[k,v.toString()]),memory:[...m.memory.entries()].filter(([k,v])=>v!==m.program.memory.get(k)).map(([k,v])=>[k.toString(),v]).sort()});const expected=reference?signature(reference):"";
  $("comparison").innerHTML=comparison.map(({mode,model,stalls,squashes})=>{const complete=model.done,match=complete&&signature(model)===expected,active=mode===$("architecture").value,cycles=model.cycle,cpi=instructionCount?(cycles/instructionCount).toFixed(2):"—";const position=active?selected:(selectedByMode.get(mode)??-1);return `<button type="button" class="comparison-item ${active?"active":""}" data-arch="${escape(mode)}"><span class="comparison-heading"><strong>${escape(ARCHITECTURES[mode].name)}</strong><small>${complete?escape(model.status):"超过 300 周期"}</small></span><span class="comparison-number">${complete?cycles:"≥300"}<small>周期</small></span><span class="comparison-detail">CPI ${cpi} · 暂停 ${stalls} · 撤销 ${squashes}</span><span class="comparison-progress">当前进度：${position+1} 周期</span><span class="comparison-match ${match?"ok":"warning"}">${match?"最终状态一致":"最终状态待核对"}</span></button>`;}).join("");
  $("comparison").querySelectorAll("[data-arch]").forEach(el=>el.addEventListener("click",()=>switchArchitecture(el.dataset.arch)));}
function stop(){if(timer){clearInterval(timer);timer=null;}$("play").innerHTML="▶ <span>播放</span>";}
function next(){if(!machine)return;if(selected<machine.history.length-1)selected++;else if(!machine.done){machine.step();selected=machine.history.length-1;}render();if(machine.done&&selected>=machine.history.length-1)stop();}
function prev(){stop();if(selected>=0)selected--;render();}
function reset(){stop();if(machine){machine.reset();selected=-1;selectedByMode.set(machine.mode,-1);render();}}
function play(){if(timer){stop();return;}$("play").innerHTML="Ⅱ <span>暂停</span>";timer=setInterval(()=>{if(machine?.done&&selected>=machine.history.length-1){stop();return;}next();},650);}
function current(){return selected>=0?machine.history[selected]:null;}
function stageItem(trace,key){if(machine?.mode==="SEQ"||machine?.mode==="SEQ+")return trace?.fetch??null;if(!trace)return key==="F"?null:machine[key];return key==="F"?trace.fetch:trace.before[key];}
function actionFor(trace,key){if(!trace)return "";const c=trace.signals.control;if(key==="F")return c.F_stall?"stall":"";if(key==="D")return c.D_stall?"stall":c.D_bubble?"bubble":"";if(key==="E")return c.E_bubble?"bubble":"";if(key==="M")return c.M_bubble?"bubble":"";if(key==="W")return c.W_stall?"stall":"";return "";}
function renderStages(trace){const content=["F","D","E","M","W"].map(key=>{
  const item=stageItem(trace,key),squashed=trace?.squashed?.some(x=>x.id===item?.id&&x.stage===key),action=squashed?"squash":actionFor(trace,key),isBub=item?.stat==="Bub",bad=["Hlt","Adr","Ins"].includes(item?.stat),body=!item?"等待装入":isBub?"气泡":item.text||item.op;
  let meta="";if(key==="F")meta=`PC ${trace?short(trace.signals.fPC):"—"}`;
  else if(item&&!isBub)meta=`PC ${short(item.pc)} · ${item.stat}`;
  return `<div class="stage ${isBub?"bubbled":""} ${action==="stall"?"stalled":""} ${squashed?"squashed":""} ${bad?"bad":""}"><div class="stage-top"><div><span class="stage-letter">${key}</span><span class="stage-name">${stageNames[key]}</span></div>${action?`<span class="action ${action}">${action==="stall"?"暂停":action==="squash"?"撤销":"气泡"}</span>`:""}</div><div class="stage-body"><div class="stage-inst">${escape(body)}</div><div class="stage-id">${item?.id?`#${item.id}`:""}</div><div class="stage-meta">${escape(meta)}</div></div></div>`;
}).join("");$("stage-grid").innerHTML=content;
  $("pc-line").textContent=trace?`取指 PC：${short(trace.signals.fPC)} · ${trace.signals.pcReason} · 预测下一 PC：${short(trace.signals.predPC)}`:"取指 PC：等待开始";
}
function renderListing(trace){const pc=trace?.signals.fPC;$("listing").innerHTML=machine.program.listing.map(i=>`<div class="listing-row ${pc===i.pc?"current":""}"><span class="listing-pc">${escape(short(i.pc))}</span><span class="listing-byte">${escape(i.byteText)}</span><span class="listing-text">${escape(i.text)}</span></div>`).join("");}
function renderSignals(trace){const stages=["F","D","E","M","W"],c=trace?.signals.control;
  $("datapath").innerHTML=stages.map(k=>{const act=actionFor(trace,k),sq=trace?.squashed?.some(x=>x.id===stageItem(trace,k)?.id&&x.stage===k);return `<div class="path-node ${act==="stall"?"stalled":act==="bubble"||sq?"bubbled":trace?"active":""}"><strong>${k}</strong><span>${stageNames[k]}</span></div>`;}).join("");
  if(!trace){$("signal-grid").innerHTML='<div class="muted">执行后显示周期内计算得到的关键信号。</div>';return;}
  const s=trace.signals,items=[
    ["f_pc",short(s.fPC)],["f_predPC",short(s.predPC)],["d_srcA",s.dsrc.srcA],["d_srcB",s.dsrc.srcB],
    ["d_valA",short(s.dValA)],["d_valB",short(s.dValB)],["forward A",s.forwardA],["forward B",s.forwardB],
    ["aluA",short(s.aluA)],["aluB",short(s.aluB)],["e_valE",short(s.eValE)],["e_Cnd",Number(s.eCnd)],
    ["mem_addr",short(s.mAddr)],["m_valM",short(s.mValM)],["mem_read",Number(s.memRead)],["mem_write",Number(s.memWrite)],
    ["set_cc",Number(s.setCC)],["load/use",Number(s.loadUse)],["RAW stall",Number(s.rawHazard)],["branch miss",Number(s.predictedFail)],["ret waiting",Number(s.retInFlight)],
    ["F_stall",Number(c.F_stall)],["D_stall",Number(c.D_stall)],["D_bubble",Number(c.D_bubble)],["E_bubble",Number(c.E_bubble)],
    ["M_bubble",Number(c.M_bubble)],["W_stall",Number(c.W_stall)]
  ];
  $("signal-grid").innerHTML=items.map(([key,val])=>`<div class="signal-item ${val===1||val==="1"?"active":""}"><span class="signal-key">${escape(key)}</span><span class="signal-value" title="${escape(val)}">${escape(val)}</span></div>`).join("");
}
function renderReasons(trace){if(!trace){$("reasons").innerHTML='<div class="reason"><strong>准备就绪</strong><p>点击“下一步”，观察第一条指令进入流水线。</p></div>';return;}
  const arr=trace.reasons.length?trace.reasons:[{type:"normal",title:"正常推进",detail:"本周期没有需要暂停或清空的冒险，流水线寄存器在周期末正常更新。"}];
  $("reasons").innerHTML=arr.map(r=>`<div class="reason ${escape(r.type)}"><strong>${escape(r.title)}</strong><p>${escape(r.detail)}</p></div>`).join("");
}
function renderTimeline(){const hist=machine?.history||[];if(!hist.length){$("timeline").innerHTML='<p class="muted" style="padding:15px">执行后显示动态指令在各周期的位置。</p>';return;}
  if(machine.mode==="SEQ"||machine.mode==="SEQ+"){const columns=hist.map((t,j)=>`<th class="${selected===j?"selected-col":""}" data-cycle="${j}">${j}</th>`).join("");const rows=hist.map(t=>`<tr><td>#${t.fetch.id} ${escape(t.fetch.text)}</td>${hist.map((_,j)=>`<td class="${j===t.cycle?"t-stage":""} ${selected===j?"selected-col":""}">${j===t.cycle?"F·D·E·M·W":""}</td>`).join("")}</tr>`).join("");$("timeline").innerHTML=`<table><thead><tr><th>指令 / 周期</th>${columns}</tr></thead><tbody>${rows}</tbody></table>`;$("timeline").querySelectorAll("th[data-cycle]").forEach(th=>th.addEventListener("click",()=>{stop();selected=Number(th.dataset.cycle);render();}));return;}
  const ids=new Map();for(const t of hist){for(const key of ["D","E","M","W"]){const i=t.before[key];if(i?.id&&!ids.has(i.id))ids.set(i.id,{id:i.id,text:i.text,pc:i.pc});}if(t.fetch?.id&&!ids.has(t.fetch.id))ids.set(t.fetch.id,{id:t.fetch.id,text:t.fetch.text,pc:t.fetch.pc});}
  const columns=hist.map((t,j)=>`<th class="${selected===j?"selected-col":""}" data-cycle="${j}" title="跳到周期 ${j}">${j}</th>`).join("");
  const rows=[...ids.values()].sort((a,b)=>a.id-b.id).map(inst=>{
    const cells=hist.map((t,j)=>{let label="",cls="";for(const key of ["D","E","M","W"]){const i=t.before[key];if(i?.id===inst.id){label=key;const action=actionFor(t,key);cls=action?`t-${action}`:"t-stage";}}
      if(t.fetch?.id===inst.id&&(!label||t.before.D?.id!==inst.id)){label=label||"F";cls=cls||"t-stage";}
      if(t.squashed?.some(x=>x.id===inst.id)){label=`${label}×`;cls="t-squash";}
      return `<td class="${cls} ${selected===j?"selected-col":""}">${label}</td>`;}).join("");
    return `<tr><td title="${escape(inst.text)}">#${inst.id} ${escape(inst.text)}</td>${cells}</tr>`;
  }).join("");
  $("timeline").innerHTML=`<table><thead><tr><th>指令 / 周期</th>${columns}</tr></thead><tbody>${rows}</tbody></table>`;
  $("timeline").querySelectorAll("th[data-cycle]").forEach(th=>th.addEventListener("click",()=>{stop();selected=Number(th.dataset.cycle);render();}));
}
function readMemoryFromTrace(trace,address){const mem=new Map(machine.program.memory);if(trace){for(let i=0;i<=selected;i++)for(const w of machine.history[i].writes)if(w.kind==="memory"){const a=BigInt(w.target),v=BigInt(w.value);for(let k=0;k<8;k++)mem.set(a+BigInt(k),Number((v>>BigInt(k*8))&255n));}}
  if(address<0n||address+7n>0xffffn)return null;let v=0n;for(let k=0;k<8;k++)v|=BigInt(mem.get(address+BigInt(k))||0)<<BigInt(k*8);return v;}
function renderState(trace){const state=trace?trace.after:{regs:Object.fromEntries(REGS.map(r=>[r,0n])),cc:{ZF:false,SF:false,OF:false}};const changed=new Set(trace?.writes.filter(w=>w.kind==="reg").map(w=>w.target)||[]);
  $("flags").innerHTML=["ZF","SF","OF"].map(k=>`<div class="flag ${state.cc[k]?"on":""}">${k} ${Number(state.cc[k])}</div>`).join("");
  $("registers").innerHTML=REGS.map(r=>`<div class="register ${changed.has(r)?"changed":""}"><span>${r}</span><b title="${fmt(state.regs[r])}">${fmt(state.regs[r])}</b></div>`).join("");readMemory();}
function readMemory(){if(!machine)return;try{const addr=BigInt($("mem-address").value.trim());const val=readMemoryFromTrace(current(),addr);$("memory-value").textContent=val===null?"地址超出范围":`${short(addr)} → ${fmt(val)}`;}catch{$("memory-value").textContent="请输入十进制或 0x 开头的地址";}}
function render(){if(!machine)return;const trace=current(),cycle=selected+1;$("cycle").textContent=cycle;$("hero-cycle").textContent=cycle;
  $("architecture-name").textContent=ARCHITECTURES[machine.mode].name;$("architecture-summary").textContent=ARCHITECTURES[machine.mode].summary;
  $("stage-heading").textContent=machine.mode==="SEQ"||machine.mode==="SEQ+"?"当前指令的五个步骤":"当前流水线";
  const done=machine.done&&selected===machine.history.length-1;$("run-status").textContent=done?`结束 · ${machine.status}`:trace?"执行中":"就绪";$("run-status").classList.toggle("done",done);
  $("prev").disabled=selected<0;$("next").disabled=done;renderStages(trace);renderSignals(trace);renderReasons(trace);renderTimeline();renderState(trace);renderListing(trace);renderComparison();}

const select=$("example");for(const name of Object.keys(examples)){if([...select.options].some(o=>o.value===name))continue;const o=document.createElement("option");o.value=name;o.textContent=name;select.append(o);}select.addEventListener("change",()=>{$("source").value=examples[select.value]??"";load();});$("architecture").addEventListener("change",()=>switchArchitecture($("architecture").value));
$("source").value=examples[select.value]??examples[Object.keys(examples)[0]];$("load").onclick=load;$("next").onclick=next;$("prev").onclick=prev;$("reset").onclick=reset;$("play").onclick=play;$("format").onclick=()=>{decimal=!decimal;$("format").textContent=decimal?"显示十六进制":"显示十进制";renderState(current());};$("mem-read").onclick=readMemory;$("mem-address").addEventListener("keydown",e=>{if(e.key==="Enter")readMemory();});
document.addEventListener("keydown",e=>{if(e.target instanceof HTMLTextAreaElement||e.target instanceof HTMLInputElement||e.target instanceof HTMLSelectElement)return;if(e.key==="ArrowRight")next();if(e.key==="ArrowLeft")prev();if(e.key===" "){e.preventDefault();play();}});
load();
