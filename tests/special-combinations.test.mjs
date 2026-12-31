import assert from "node:assert/strict";
import {createMachine} from "../src/engine.mjs";

const cases={
  A:["irmovq 1, %rax","irmovq 2, %rbx","subq %rax, %rbx","je wrong","irmovq 9, %rcx","halt","wrong:","ret"].join("\n"),
  B:["irmovq data, %rbx","mrmovq 0(%rbx), %rsp","ret","target:","irmovq 7, %rax","halt",".pos 0x300","data: .quad stack",".pos 0x400","stack: .quad target"].join("\n")
};
for(const mode of ["PIPE-","PIPE"]){
  const a=createMachine(cases.A,mode);a.run(100);
  const ta=a.history.find(t=>t.signals.predictedFail&&t.signals.retInFlight);
  assert.ok(ta,`${mode}: missing branch + ret overlap`);
  assert.deepEqual([ta.signals.control.F_stall,ta.signals.control.D_stall,ta.signals.control.D_bubble,ta.signals.control.E_bubble],[true,false,true,true]);
  assert.ok(ta.squashed.some(i=>i.id===ta.before.D.id&&i.stage==="D"));
  assert.equal(a.status,"Hlt");assert.equal(a.regs["%rcx"],9n);

  const b=createMachine(cases.B,mode);b.run(100);
  const tb=b.history.find(t=>t.signals.loadUse&&t.signals.retInFlight);
  assert.ok(tb,`${mode}: missing load/use + ret overlap`);
  assert.deepEqual([tb.signals.control.F_stall,tb.signals.control.D_stall,tb.signals.control.D_bubble,tb.signals.control.E_bubble],[true,true,false,true]);
  assert.equal(b.status,"Hlt");assert.equal(b.regs["%rax"],7n);
}
console.log("special combinations A and B passed in PIPE- and PIPE");
