import assert from "node:assert/strict";
import {createMachine,ARCHITECTURES,REGS} from "../src/engine.mjs";

const cases=[
  {name:"ALU dependency",source:["irmovq 10, %rax","irmovq 3, %rbx","addq %rbx, %rax","subq %rbx, %rax","halt"].join("\n"),expect:{"%rax":10n}},
  {name:"load/use",source:["irmovq data, %rbx","mrmovq 0(%rbx), %rax","addq %rax, %rcx","halt",".pos 0x300","data: .quad 42"].join("\n"),expect:{"%rcx":42n}},
  {name:"branch recovery",source:["irmovq 1, %rax","irmovq 2, %rbx","subq %rax, %rbx","je wrong","irmovq 9, %rcx","halt","wrong:","irmovq 99, %rcx","halt"].join("\n"),expect:{"%rcx":9n}},
  {name:"call and return",source:["irmovq stack, %rsp","call fn","irmovq 7, %rbx","halt","fn:","irmovq 5, %rax","ret",".pos 0x400","stack:"].join("\n"),expect:{"%rax":5n,"%rbx":7n}},
  {name:"conditional move",source:["irmovq 0, %rax","irmovq 11, %rbx","andq %rax, %rax","cmovne %rbx, %rcx","cmove %rbx, %rdx","halt"].join("\n"),expect:{"%rcx":0n,"%rdx":11n}},
  {name:"loop",source:["irmovq 2, %rax","irmovq 1, %rbx","loop:","subq %rbx, %rax","jne loop","halt"].join("\n"),expect:{"%rax":0n}},
  {name:"address error",source:["irmovq 65534, %rbx","mrmovq 0(%rbx), %rax","halt"].join("\n"),status:"Adr"}
];
const signature=m=>JSON.stringify({status:m.status,regs:REGS.map(r=>m.regs[r].toString()),memory:[...m.memory.entries()].sort((a,b)=>a[0]<b[0]?-1:1).map(([a,v])=>[a.toString(),v])});
for(const c of cases){const results=Object.keys(ARCHITECTURES).map(mode=>{const m=createMachine(c.source,mode);m.run(150);assert.ok(m.done,`${c.name} ${mode} did not terminate`);assert.equal(m.status,c.status??"Hlt");for(const [r,v] of Object.entries(c.expect??{}))assert.equal(m.regs[r],v,`${c.name} ${mode} ${r}`);return m;});
  for(const m of results.slice(1))assert.equal(signature(m),signature(results[0]),`${c.name} ${m.mode} state differs`);
  assert.equal(results[0].cycle,results[1].cycle,`${c.name}: SEQ and SEQ+ should have same logical cycle count`);
  if(["ALU dependency","load/use"].includes(c.name))assert.ok(results[2].history.filter(t=>t.signals.control.D_stall).length>results[3].history.filter(t=>t.signals.control.D_stall).length);
}
console.log(`${cases.length} programs agree across SEQ, SEQ+, PIPE-, and PIPE`);
