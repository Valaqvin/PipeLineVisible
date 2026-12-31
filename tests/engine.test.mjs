import assert from "node:assert/strict";
import {PipeMachine,assemble} from "../src/engine.mjs";

function run(source){const m=new PipeMachine(source);m.run(150);assert.equal(m.done,true,"program did not terminate");return m;}

{
  const m=run(`irmovq $10, %rax
irmovq $3, %rbx
addq %rbx, %rax
halt`);
  assert.equal(m.status,"Hlt");assert.equal(m.regs["%rax"],13n);
}
{
  const m=run(`irmovq data, %rbx
mrmovq 0(%rbx), %rax
addq %rax, %rcx
halt
.pos 0x300
data: .quad 42`);
  assert.equal(m.regs["%rcx"],42n);
  assert.equal(m.history.filter(t=>t.signals.loadUse).length,1);
}
{
  const m=run(`irmovq $1, %rax
irmovq $2, %rbx
subq %rax, %rbx
je wrong
irmovq $9, %rcx
halt
wrong:
irmovq $99, %rcx
halt`);
  assert.equal(m.regs["%rcx"],9n);
  assert.equal(m.history.filter(t=>t.signals.predictedFail).length,1);
}
{
  const m=run(`irmovq stack, %rsp
call fn
irmovq $7, %rbx
halt
fn:
irmovq $5, %rax
ret
.pos 0x400
stack:`);
  assert.equal(m.regs["%rax"],5n);assert.equal(m.regs["%rbx"],7n);
  assert.ok(m.history.some(t=>t.signals.retInFlight));
}
{
  const m=run(`irmovq stack, %rsp
irmovq $0x3f3f, %rax
pushq %rax
popq %rsp
rrmovq %rsp, %rbx
halt
.pos 0x300
stack:`);
  assert.equal(m.regs["%rsp"],0x3f3fn);assert.equal(m.regs["%rbx"],0x3f3fn);
}
{
  assert.throws(()=>assemble("unknown %rax"),/不支持的指令/);
  const m=run("halt");assert.equal(m.status,"Hlt");
}
{
  const m=run(`irmovq $1, %rax
irmovq $1, %rbx
subq %rax, %rbx
je yes
irmovq $99, %rcx
yes:
irmovq $5, %rcx
halt`);
  assert.equal(m.regs["%rcx"],5n);assert.equal(m.history.filter(t=>t.signals.predictedFail).length,0);
}
{
  const m=run(`irmovq data, %rbx
irmovq $17, %rax
rmmovq %rax, 0(%rbx)
mrmovq 0(%rbx), %rcx
halt
.pos 0x300
data: .quad 0`);
  assert.equal(m.regs["%rcx"],17n);assert.equal(m.read(0x300n).value,17n);
}
{
  const m=run(`irmovq $2, %rax
irmovq $1, %rbx
loop:
subq %rbx, %rax
jne loop
halt`);
  assert.equal(m.regs["%rax"],0n);assert.ok(m.cycle<40);
}
{
  const m=run(`irmovq $0, %rax
irmovq $11, %rbx
andq %rax, %rax
cmovne %rbx, %rcx
cmove %rbx, %rdx
halt`);
  assert.equal(m.regs["%rcx"],0n);assert.equal(m.regs["%rdx"],11n);
}
{
  const m=run(`irmovq $65534, %rbx
mrmovq 0(%rbx), %rax
halt`);
  assert.equal(m.status,"Adr");
}
{
  const p=assemble(`irmovq $0x1234, %rax
pushq %rax
halt
.pos 0x300
x: .byte 0x7f
.align 4
y: .long x+2
z: .quad -0x10
.zero 3`);
  assert.equal(p.listing[0].byteText,"30 f0 34 12 00 00 00 00 00 00");
  assert.equal(p.listing[1].byteText,"a0 0f");
  assert.equal(p.image.get(0n),0x30);assert.equal(p.memory.get(0x300n),0x7f);
  assert.equal(p.memory.get(0x304n),0x02);assert.equal(p.memory.get(0x305n),0x03);
  assert.equal(p.memory.get(0x308n),0xf0);assert.equal(p.memory.get(0x30cn),0xff);
}
{
  const m=run(`irmovq $1, %rax
irmovq $2, %rbx
subq %rax, %rbx
je wrong
irmovq $9, %rcx
halt
wrong:
irmovq $99, %rcx
halt`);
  const t=m.history.find(x=>x.signals.predictedFail);
  assert.equal(t.squashed.length,2);
  assert.notEqual(t.squashed[0].id,t.squashed[1].id);
  assert.equal(t.squashed[0].stage,"D");assert.equal(t.squashed[1].stage,"F");
  assert.ok(m.history.every(x=>x.before.E.id!==t.squashed[0].id));
  assert.equal(new Set(m.history.map(x=>x.fetch.id)).size,m.history.length);
}
{
  assert.throws(()=>assemble(".pos 0\n.quad 1\n.pos 4\n.quad 2"),/重叠/);
  assert.throws(()=>assemble("irmovq missing, %rax"),/未定义标签/);
}
console.log("14 standalone PIPE scenarios passed");
