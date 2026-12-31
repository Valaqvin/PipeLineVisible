// Generated from encoding.mjs, engine.mjs, app.mjs; run node build.mjs after editing source modules.
(()=>{
// Y86-64 instruction encoding used for the program listing.
const REG_NAMES = ["%rax","%rcx","%rdx","%rbx","%rsp","%rbp","%rsi","%rdi","%r8","%r9","%r10","%r11","%r12","%r13","%r14"];
const regCode = r => r === "—" ? 15 : REG_NAMES.indexOf(r);
const fn = {rrmovq:0,cmovle:1,cmovl:2,cmove:3,cmovne:4,cmovge:5,cmovg:6,addq:0,subq:1,andq:2,xorq:3,jmp:0,jle:1,jl:2,je:3,jne:4,jge:5,jg:6};
const families = {halt:0,nop:1,rrmovq:2,cmovle:2,cmovl:2,cmove:2,cmovne:2,cmovge:2,cmovg:2,irmovq:3,rmmovq:4,mrmovq:5,addq:6,subq:6,andq:6,xorq:6,jmp:7,jle:7,jl:7,je:7,jne:7,jge:7,jg:7,call:8,ret:9,pushq:10,popq:11};
function littleEndian(value, width) {
  const bytes=[];const v=BigInt.asUintN(width*8,BigInt(value));
  for(let i=0;i<width;i++)bytes.push(Number((v>>BigInt(i*8))&255n));
  return bytes;
}
function encodeInstruction(ins) {
  const {op,rA,rB,valC}=ins;
  const result=[(families[op]<<4)|(fn[op]||0)];
  if(["rrmovq","cmovle","cmovl","cmove","cmovne","cmovge","cmovg","irmovq","rmmovq","mrmovq","addq","subq","andq","xorq","pushq","popq"].includes(op))result.push((regCode(rA)<<4)|regCode(rB));
  if(["irmovq","rmmovq","mrmovq","jmp","jle","jl","je","jne","jge","jg","call"].includes(op))result.push(...littleEndian(valC,8));
  return result;
}
function bytesHex(bytes){return bytes.map(b=>b.toString(16).padStart(2,"0")).join(" ");}


// Standalone teaching implementation of the CS:APP-style Y86-64 PIPE.
// No external simulator, assembler, or course-lab files are used.

const SIGN = 1n << 63n;
const MAX_ADDR = 0xffffn;
const REGS = ["%rax", "%rcx", "%rdx", "%rbx", "%rsp", "%rbp", "%rsi", "%rdi", "%r8", "%r9", "%r10", "%r11", "%r12", "%r13", "%r14"];
const NONE = "—";
const bits = x => BigInt.asUintN(64, x);
const signed = x => BigInt.asIntN(64, x);
const hex = x => "0x" + bits(x).toString(16).padStart(16, "0");

const SIZES = {halt:1,nop:1,rrmovq:2,irmovq:10,rmmovq:10,mrmovq:10,addq:2,subq:2,andq:2,xorq:2,jmp:9,jle:9,jl:9,je:9,jne:9,jge:9,jg:9,cmovle:2,cmovl:2,cmove:2,cmovne:2,cmovge:2,cmovg:2,call:9,ret:1,pushq:2,popq:2};
const OPS = new Set(["addq","subq","andq","xorq"]);
const JUMPS = new Set(["jmp","jle","jl","je","jne","jge","jg"]);
const CMOVS = new Set(["rrmovq","cmovle","cmovl","cmove","cmovne","cmovge","cmovg"]);
const reg = (name,line) => { const v=name?.trim().toLowerCase(); if(!REGS.includes(v)) throw Error(`第 ${line} 行：无效寄存器 ${name}`); return v; };
function value(text, labels, line) {
  const s=text.trim().replace(/^\$/, "");
  const m=/^([A-Za-z_]\w*|-?(?:0x[0-9a-f]+|\d+))(?:\s*([+-])\s*(0x[0-9a-f]+|\d+))?$/i.exec(s);
  if(!m)throw Error(`第 ${line} 行：无法解析常量或标签 ${text}`);
  const first=labels.has(m[1])?labels.get(m[1]):/^-(?:0x|\d)/i.test(m[1])?-BigInt(m[1].slice(1)):/^(?:0x|\d)/i.test(m[1])?BigInt(m[1]):null;
  if(first===null)throw Error(`第 ${line} 行：未定义标签 ${m[1]}`);
  if(m[2])return first+(m[2]==="+"?1n:-1n)*BigInt(m[3]);
  return first;
}
function splitOperands(text) { return text.split(",").map(x=>x.trim()).filter(Boolean); }
function parseInstruction(row, labels) {
  const {op,args,line,pc,source}=row;
  const a=splitOperands(args), expect=n=>{if(a.length!==n) throw Error(`第 ${line} 行：${op} 需要 ${n} 个操作数`);};
  const out={pc,op,text:source,size:SIZES[op],rA:NONE,rB:NONE,valC:0n,valP:pc+BigInt(SIZES[op]),line};
  if (op==="halt"||op==="nop"||op==="ret") expect(0);
  else if (CMOVS.has(op)||OPS.has(op)) {expect(2);out.rA=reg(a[0],line);out.rB=reg(a[1],line);}
  else if(op==="irmovq") {expect(2);out.valC=value(a[0],labels,line);out.rB=reg(a[1],line);}
  else if(op==="rmmovq"||op==="mrmovq") {
    expect(2);const mem=op==="rmmovq"?a[1]:a[0];const m=/^([^()]*)\((%[a-z0-9]+)\)$/i.exec(mem);
    if(!m) throw Error(`第 ${line} 行：内存操作数应为 D(%寄存器)`);
    out.valC=m[1].trim()?value(m[1],labels,line):0n;out.rB=reg(m[2],line);out.rA=reg(op==="rmmovq"?a[0]:a[1],line);
  } else if(JUMPS.has(op)||op==="call") {expect(1);out.valC=value(a[0],labels,line);}
  else if(op==="pushq"||op==="popq") {expect(1);out.rA=reg(a[0],line);}
  return out;
}
function assemble(source) {
  const rows=[], labels=new Map(), lines=source.replace(/\r/g,"").split("\n");let pc=0n;
  lines.forEach((original,i)=>{
    let s=original.split("#")[0].split("//")[0].trim();if(!s)return;
    while(true){const m=/^([A-Za-z_]\w*):/.exec(s);if(!m)break;if(labels.has(m[1]))throw Error(`第 ${i+1} 行：重复标签 ${m[1]}`);labels.set(m[1],pc);s=s.slice(m[0].length).trim();}
    if(!s)return;const m=/^(\S+)(?:\s+(.*))?$/.exec(s),op=m[1].toLowerCase(),args=m[2]||"";
    if(op===".pos"){pc=value(args,labels,i+1);if(pc<0n||pc>MAX_ADDR)throw Error(`第 ${i+1} 行：地址超出范围`);return;}
    if(op===".align"){const n=value(args,labels,i+1);if(n<=0n||n>4096n)throw Error(`第 ${i+1} 行：无效对齐值`);pc=(pc+n-1n)/n*n;return;}
    const dataSize={".byte":1,".long":4,".quad":8};
    if(!(op in dataSize)&&op!==".zero"&&!SIZES[op])throw Error(`第 ${i+1} 行：不支持的指令或伪指令 ${op}`);
    const size=op===".zero"?value(args,labels,i+1):BigInt(dataSize[op]??SIZES[op]);
    if(size<0n||pc+size-1n>MAX_ADDR)throw Error(`第 ${i+1} 行：程序超出地址范围`);
    rows.push({pc,op,args,line:i+1,source:s});pc+=size;
  });
  const instructions=new Map(), memory=new Map(), image=new Map(), occupied=new Map();
  for(const row of rows){
    const dataWidth={".byte":1,".long":4,".quad":8}[row.op];
    const data=dataWidth?littleEndian(value(row.args,labels,row.line),dataWidth):row.op===".zero"?Array(Number(value(row.args,labels,row.line))).fill(0):null;
    const ins=data===null?parseInstruction(row,labels):null;
    const bytes=data??encodeInstruction(ins);
    if(ins){ins.bytes=bytes;ins.byteText=bytesHex(bytes);}
    for(let i=0;i<bytes.length;i++){const addr=row.pc+BigInt(i);if(occupied.has(addr))throw Error(`第 ${row.line} 行：地址 ${addr.toString(16)} 与第 ${occupied.get(addr)} 行重叠`);occupied.set(addr,row.line);image.set(addr,bytes[i]);if(data!==null)memory.set(addr,bytes[i]);}
    if(ins)instructions.set(row.pc,ins);
  }
  return {instructions,memory,image,listing:[...instructions.values()].sort((a,b)=>a.pc<b.pc?-1:1),labels};
}
const bubble=()=>({stat:"Bub",op:"nop",id:null,pc:null,text:"气泡",rA:NONE,rB:NONE,valC:0n,valP:0n,valA:0n,valB:0n,valE:0n,valM:0n,dstE:NONE,dstM:NONE,srcA:NONE,srcB:NONE,cnd:false});
const clone=x=>({...x});
const bad=s=>["Hlt","Adr","Ins"].includes(s);
const address=a=>a>=0n&&a+7n<=MAX_ADDR;
function condition(op,cc){const v=cc.SF!==cc.OF;switch(op){case "jmp":case "rrmovq":return true;case "jle":case "cmovle":return v||cc.ZF;case "jl":case "cmovl":return v;case "je":case "cmove":return cc.ZF;case "jne":case "cmovne":return !cc.ZF;case "jge":case "cmovge":return !v;case "jg":case "cmovg":return !v&&!cc.ZF;default:return true;}}
function sources(i){const op=i.op;return {
  srcA:CMOVS.has(op)||OPS.has(op)||["rmmovq","pushq"].includes(op)?i.rA:["popq","ret"].includes(op)?"%rsp":NONE,
  srcB:OPS.has(op)||["rmmovq","mrmovq"].includes(op)?i.rB:["pushq","popq","call","ret"].includes(op)?"%rsp":NONE,
  dstE:CMOVS.has(op)||op==="irmovq"||OPS.has(op)?i.rB:["pushq","popq","call","ret"].includes(op)?"%rsp":NONE,
  dstM:op==="mrmovq"||op==="popq"?i.rA:NONE
};}
function alu(op,a,b){let result,of=false;if(op==="subq") {result=bits(b-a);of=((signed(a)<0n)!==(signed(b)<0n))&&((signed(result)<0n)!==(signed(b)<0n));}
  else if(op==="andq")result=bits(a&b);else if(op==="xorq")result=bits(a^b);else {result=bits(a+b);of=((signed(a)<0n)===(signed(b)<0n))&&((signed(result)<0n)!==(signed(a)<0n));}
  return {result,cc:{ZF:result===0n,SF:(result&SIGN)!==0n,OF:of}};}
class PipeMachine {
  constructor(source,mode="PIPE"){this.mode=mode;this.program=assemble(source);this.reset();}
  reset(){this.regs=Object.fromEntries(REGS.map(r=>[r,0n]));this.memory=new Map(this.program.memory);this.cc={ZF:false,SF:false,OF:false};this.F={predPC:0n};this.D=bubble();this.E=bubble();this.M=bubble();this.W=bubble();this.cycle=0;this.nextId=1;this.done=false;this.status="Aok";this.history=[];}
  read(addr){if(!address(addr))return {error:true,value:0n};let v=0n;for(let k=0;k<8;k++)v|=BigInt(this.memory.get(addr+BigInt(k))||0)<<BigInt(8*k);return {error:false,value:v};}
  write(addr,v){if(!address(addr))return false;v=bits(v);for(let k=0;k<8;k++)this.memory.set(addr+BigInt(k),Number((v>>BigInt(8*k))&255n));return true;}
  step(){if(this.done)return null;
    const before={F:clone(this.F),D:clone(this.D),E:clone(this.E),M:clone(this.M),W:clone(this.W),regs:{...this.regs},cc:{...this.cc}};
    const reasons=[],writes=[],signals={};
    // The current W stage writes before D reads. Forwarding still records its source.
    if(!bad(this.W.stat)&&this.W.stat!=="Bub"){
      for(const [dst,val,port] of [[this.W.dstE,this.W.valE,"E"],[this.W.dstM,this.W.valM,"M"]])if(dst!==NONE){this.regs[dst]=bits(val);writes.push({kind:"reg",target:dst,value:hex(val),port});}
    }
    const dsrc=sources(this.D);
    // Execute stage, using values latched at the previous cycle boundary.
    let a=0n,b=0n;const eop=this.E.op;
    if(CMOVS.has(eop)||OPS.has(eop))a=this.E.valA;
    else if(["irmovq","rmmovq","mrmovq"].includes(eop))a=this.E.valC;
    else if(["call","pushq"].includes(eop))a=bits(-8n);
    else if(["ret","popq"].includes(eop))a=8n;
    if(OPS.has(eop)||["rmmovq","mrmovq","call","pushq","ret","popq"].includes(eop))b=this.E.valB;
    const result=alu(OPS.has(eop)?eop:"addq",a,b),eCnd=condition(eop,this.cc),eDstE=CMOVS.has(eop)&&!eCnd?NONE:this.E.dstE;
    const eValE=result.result;
    // Memory stage: an invalid address cannot commit a write.
    let mAddr=0n,mValM=0n,mStat=this.M.stat;
    if(["rmmovq","pushq","call","mrmovq"].includes(this.M.op))mAddr=this.M.valE;
    else if(["popq","ret"].includes(this.M.op))mAddr=this.M.valA;
    if(["mrmovq","popq","ret"].includes(this.M.op)){const read=this.read(mAddr);if(read.error)mStat="Adr";else mValM=read.value;}
    if(["rmmovq","pushq","call"].includes(this.M.op)){if(!address(mAddr))mStat="Adr";else if(!bad(this.W.stat)){this.write(mAddr,this.M.valA);writes.push({kind:"memory",target:hex(mAddr),value:hex(this.M.valA)});}}
    if(OPS.has(eop)&&!bad(mStat)&&!bad(this.W.stat)){this.cc=result.cc;writes.push({kind:"cc",value:{...this.cc}});}
    const forward=(src,side)=>{if(src===NONE)return {value:0n,from:"无源寄存器"};let from="寄存器文件",v=this.regs[src];
      if(this.mode==="PIPE-")return {value:v,from};
      if(src===eDstE){v=eValE;from="E.valE";}
      else if(src===this.M.dstM){v=mValM;from="M.valM";}
      else if(src===this.M.dstE){v=this.M.valE;from="M.valE";}
      else if(src===this.W.dstM){v=this.W.valM;from="W.valM";}
      else if(src===this.W.dstE){v=this.W.valE;from="W.valE";}
      if(from!=="寄存器文件")reasons.push({type:"forward",title:`${side} 源转发`,detail:`${src} ← ${from} = ${hex(v)}`});return {value:v,from};};
    const fwdA=forward(dsrc.srcA,"A"),fwdB=forward(dsrc.srcB,"B");
    const dValA=["call",...JUMPS].includes(this.D.op)?this.D.valP:fwdA.value,dValB=fwdB.value;
    const predictedFail=JUMPS.has(this.E.op)&&!eCnd;
    let fPC=this.F.predPC,pcReason="预测 PC";
    if(JUMPS.has(this.M.op)&&!this.M.cnd){fPC=this.M.valA;pcReason="M 阶段分支纠正";}
    else if(this.W.op==="ret"){fPC=this.W.valM;pcReason="W 阶段返回地址";}
    const fetched=this.program.instructions.get(fPC);
    const fetch=fetched?{...fetched,stat:fetched.op==="halt"?"Hlt":"Aok",id:this.nextId}: {pc:fPC,op:"nop",text:"无效取指地址",rA:NONE,rB:NONE,valC:0n,valP:fPC+1n,stat:"Adr",id:this.nextId};
    const predPC=JUMPS.has(fetch.op)||fetch.op==="call"?fetch.valC:fetch.valP;
    const needed=[dsrc.srcA,dsrc.srcB].filter(x=>x!==NONE);
    const loadUse=["mrmovq","popq"].includes(eop)&&this.E.dstM!==NONE&&needed.includes(this.E.dstM);
    const rawHazard=this.mode==="PIPE-"&&needed.some(src=>[eDstE,this.E.dstM,this.M.dstE,this.M.dstM].includes(src));
    const dataHazard=this.mode==="PIPE-"?rawHazard:loadUse;
    const retInFlight=[this.D.op,this.E.op,this.M.op].includes("ret");
    const control={F_stall:retInFlight||(!predictedFail&&dataHazard),D_stall:!predictedFail&&dataHazard,D_bubble:predictedFail||(!dataHazard&&retInFlight),E_bubble:predictedFail||dataHazard,M_bubble:bad(mStat)||bad(this.W.stat),W_stall:bad(this.W.stat)};
    if(this.mode==="PIPE-"&&rawHazard)reasons.push({type:"hazard",title:"RAW 数据冒险",detail:`D 需要 ${needed.join("、")}，E/M 阶段尚未写回；PIPE− 不转发，保持 F、D 并在 E 插入气泡。`});
    else if(loadUse)reasons.push({type:"hazard",title:"load/use 冒险",detail:`E.${eop} 的 dstM=${this.E.dstM} 与 D 的源寄存器匹配；F、D 暂停，E 插入气泡。`});
    if(predictedFail)reasons.push({type:"branch",title:"分支预测失败",detail:`E.${eop} 条件为假；D、E 插入气泡，下一周期由 M 中的顺序后继恢复取指。${retInFlight?"当前 D 阶段的 ret 属于错误路径，也会被撤销。":""}`});
    if(retInFlight)reasons.push({type:"return",title:"等待 ret",detail:`ret 位于 D/E/M；F 暂停${dataHazard?"，D 优先处理数据冒险暂停":"，D 插入气泡"}。`});
    if(bad(mStat)||bad(this.W.stat))reasons.push({type:"exception",title:"终止状态传播",detail:`M 状态 ${mStat}，W 状态 ${this.W.stat}；阻止较新的指令继续提交。`});
    const nextD={...fetch};
    const nextE={...this.D,...dsrc,valA:dValA,valB:dValB};
    const nextM={...this.E,valE:eValE,valA:this.E.valA,dstE:eDstE,cnd:eCnd};
    const nextW={...this.M,stat:mStat,valM:mValM};
    this.F=control.F_stall?this.F:{predPC};
    this.D=control.D_stall?this.D:control.D_bubble?bubble():nextD;
    this.E=control.E_bubble?bubble():nextE;
    this.M=control.M_bubble?bubble():nextM;
    this.W=control.W_stall?this.W:nextW;
    const squashed=[];
    if(predictedFail){if(before.D.id)squashed.push({id:before.D.id,stage:"D",reason:"分支预测失败"});if(fetch.id)squashed.push({id:fetch.id,stage:"F",reason:"分支预测失败"});}
    // Every fetch attempt gets its own ID, including attempts discarded by a stall.
    this.nextId++;
    const after={F:clone(this.F),D:clone(this.D),E:clone(this.E),M:clone(this.M),W:clone(this.W),regs:{...this.regs},cc:{...this.cc}};
    Object.assign(signals,{fPC,pcReason,predPC,dsrc,dValA,dValB,aluA:a,aluB:b,eValE,eCnd,eDstE,mAddr,mValM,mStat,memRead:["mrmovq","popq","ret"].includes(this.M.op),memWrite:["rmmovq","pushq","call"].includes(this.M.op)&&!bad(this.W.stat),setCC:OPS.has(eop)&&!bad(mStat)&&!bad(this.W.stat),loadUse,rawHazard,predictedFail,retInFlight,control,forwardA:fwdA.from,forwardB:fwdB.from});
    const trace={cycle:this.cycle,before,fetch,signals,reasons,writes,squashed,after};this.history.push(trace);this.cycle++;
    if(bad(this.W.stat)){this.done=true;this.status=this.W.stat;}
    return trace;
  }
  run(limit=300){while(!this.done&&this.cycle<limit)this.step();return this.history;}
}

const ARCHITECTURES={
  SEQ:{name:"SEQ",summary:"顺序处理：每个周期完成一条指令，五个步骤不跨指令重叠。"},
  "SEQ+":{name:"SEQ+",summary:"顺序处理改进：PC 作为时钟寄存器保存，仍每周期完成一条指令。"},
  "PIPE-":{name:"PIPE−",summary:"五级流水线，无数据转发；RAW 依赖等待寄存器写回。"},
  PIPE:{name:"PIPE",summary:"五级流水线，使用数据转发；仅不可立即转发的 load/use 依赖需要暂停。"}
};

class SeqMachine {
  constructor(source,mode="SEQ"){this.mode=mode;this.program=assemble(source);this.reset();}
  reset(){this.regs=Object.fromEntries(REGS.map(r=>[r,0n]));this.memory=new Map(this.program.memory);this.cc={ZF:false,SF:false,OF:false};this.pc=0n;this.cycle=0;this.nextId=1;this.done=false;this.status="Aok";this.history=[];}
  read(addr){if(!address(addr))return {error:true,value:0n};let v=0n;for(let k=0;k<8;k++)v|=BigInt(this.memory.get(addr+BigInt(k))||0)<<BigInt(8*k);return {error:false,value:v};}
  write(addr,v){if(!address(addr))return false;v=bits(v);for(let k=0;k<8;k++)this.memory.set(addr+BigInt(k),Number((v>>BigInt(k*8))&255n));return true;}
  step(){if(this.done)return null;
    const before={regs:{...this.regs},cc:{...this.cc},pc:this.pc};
    const base=this.program.instructions.get(this.pc);
    const ins=base?{...base,id:this.nextId,stat:base.op==="halt"?"Hlt":"Aok"}:{id:this.nextId,pc:this.pc,op:"nop",text:"无效取指地址",rA:NONE,rB:NONE,valC:0n,valP:this.pc+1n,stat:"Adr"};
    const ds=sources(ins),valA=ds.srcA===NONE?0n:this.regs[ds.srcA],valB=ds.srcB===NONE?0n:this.regs[ds.srcB];
    let aluA=0n,aluB=0n;
    if(CMOVS.has(ins.op)||OPS.has(ins.op))aluA=valA;
    else if(["irmovq","rmmovq","mrmovq"].includes(ins.op))aluA=ins.valC;
    else if(["call","pushq"].includes(ins.op))aluA=bits(-8n);
    else if(["ret","popq"].includes(ins.op))aluA=8n;
    if(OPS.has(ins.op)||["rmmovq","mrmovq","call","pushq","ret","popq"].includes(ins.op))aluB=valB;
    const calc=alu(OPS.has(ins.op)?ins.op:"addq",aluA,aluB),valE=calc.result,cnd=condition(ins.op,this.cc),dstE=CMOVS.has(ins.op)&&!cnd?NONE:ds.dstE;
    let memAddr=0n,valM=0n,status=ins.stat;
    if(["rmmovq","pushq","call","mrmovq"].includes(ins.op))memAddr=valE;
    else if(["popq","ret"].includes(ins.op))memAddr=valA;
    const memRead=["mrmovq","popq","ret"].includes(ins.op),memWrite=["rmmovq","pushq","call"].includes(ins.op);
    if(memRead){const result=this.read(memAddr);if(result.error)status="Adr";else valM=result.value;}
    if(memWrite&&!address(memAddr))status="Adr";
    const writes=[];
    if(!bad(status)){
      if(memWrite){this.write(memAddr,ins.op==="call"?ins.valP:valA);writes.push({kind:"memory",target:hex(memAddr),value:hex(ins.op==="call"?ins.valP:valA)});}
      if(dstE!==NONE){this.regs[dstE]=bits(valE);writes.push({kind:"reg",target:dstE,value:hex(valE),port:"E"});}
      if(ds.dstM!==NONE){this.regs[ds.dstM]=bits(valM);writes.push({kind:"reg",target:ds.dstM,value:hex(valM),port:"M"});}
      if(OPS.has(ins.op)){this.cc=calc.cc;writes.push({kind:"cc",value:{...this.cc}});}
    }
    let nextPC=ins.valP,pcReason="顺序后继";
    if(JUMPS.has(ins.op)&&cnd){nextPC=ins.valC;pcReason="分支目标";}
    else if(ins.op==="call"){nextPC=ins.valC;pcReason="调用目标";}
    else if(ins.op==="ret"&&!bad(status)){nextPC=valM;pcReason="返回地址";}
    const reasons=[{type:"normal",title:`${this.mode}：一条指令一个周期`,detail:this.mode==="SEQ+"?"本周期完成五个组合逻辑步骤，下一 PC 在周期边界锁存。":"本周期依次完成取指、译码、执行、访存和写回，再选择下一 PC。"}];
    if(JUMPS.has(ins.op))reasons.push({type:"branch",title:cnd?"分支成立":"分支不成立",detail:`条件结果为 ${Number(cnd)}，下一 PC 为 ${hex(nextPC)}。`});
    if(bad(status))reasons.push({type:"exception",title:"执行结束",detail:`状态 ${status}，停止后续取指。`});
    this.pc=nextPC;this.cycle++;this.nextId++;
    if(bad(status)){this.done=true;this.status=status;}
    const after={regs:{...this.regs},cc:{...this.cc},pc:this.pc};
    const signals={fPC:before.pc,pcReason,predPC:nextPC,dsrc:ds,dValA:valA,dValB:valB,aluA,aluB,eValE:valE,eCnd:cnd,eDstE:dstE,mAddr:memAddr,mValM:valM,mStat:status,memRead,memWrite:memWrite&&!bad(status),setCC:OPS.has(ins.op)&&!bad(status),loadUse:false,rawHazard:false,predictedFail:false,retInFlight:false,control:{F_stall:false,D_stall:false,D_bubble:false,E_bubble:false,M_bubble:false,W_stall:false},forwardA:"无转发",forwardB:"无转发"};
    const trace={cycle:this.cycle-1,sequential:true,before,fetch:ins,signals,reasons,writes,squashed:[],after};this.history.push(trace);return trace;
  }
  run(limit=300){while(!this.done&&this.cycle<limit)this.step();return this.history;}
}

function createMachine(source,mode="PIPE"){
  if(!ARCHITECTURES[mode])throw Error(`未知架构 ${mode}`);
  return mode==="SEQ"||mode==="SEQ+"?new SeqMachine(source,mode):new PipeMachine(source,mode);
}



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

})();
