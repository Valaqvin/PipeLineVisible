// Y86-64 instruction encoding used for the program listing.
const REG_NAMES = ["%rax","%rcx","%rdx","%rbx","%rsp","%rbp","%rsi","%rdi","%r8","%r9","%r10","%r11","%r12","%r13","%r14"];
const regCode = r => r === "—" ? 15 : REG_NAMES.indexOf(r);
const fn = {rrmovq:0,cmovle:1,cmovl:2,cmove:3,cmovne:4,cmovge:5,cmovg:6,addq:0,subq:1,andq:2,xorq:3,jmp:0,jle:1,jl:2,je:3,jne:4,jge:5,jg:6};
const families = {halt:0,nop:1,rrmovq:2,cmovle:2,cmovl:2,cmove:2,cmovne:2,cmovge:2,cmovg:2,irmovq:3,rmmovq:4,mrmovq:5,addq:6,subq:6,andq:6,xorq:6,jmp:7,jle:7,jl:7,je:7,jne:7,jge:7,jg:7,call:8,ret:9,pushq:10,popq:11};
export function littleEndian(value, width) {
  const bytes=[];const v=BigInt.asUintN(width*8,BigInt(value));
  for(let i=0;i<width;i++)bytes.push(Number((v>>BigInt(i*8))&255n));
  return bytes;
}
export function encodeInstruction(ins) {
  const {op,rA,rB,valC}=ins;
  const result=[(families[op]<<4)|(fn[op]||0)];
  if(["rrmovq","cmovle","cmovl","cmove","cmovne","cmovge","cmovg","irmovq","rmmovq","mrmovq","addq","subq","andq","xorq","pushq","popq"].includes(op))result.push((regCode(rA)<<4)|regCode(rB));
  if(["irmovq","rmmovq","mrmovq","jmp","jle","jl","je","jne","jge","jg","call"].includes(op))result.push(...littleEndian(valC,8));
  return result;
}
export function bytesHex(bytes){return bytes.map(b=>b.toString(16).padStart(2,"0")).join(" ");}
