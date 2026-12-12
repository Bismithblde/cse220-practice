// CSE 220 Midterm 3 reference, December 2025, pp. 13–14.
export const instructions = [
  'abs rd, rs',
  'add rd, rs, rt',
  'addi rt, rs, imm',
  'addiu rt, rs, imm',
  'addu rd, rs, rt',
  'and rd, rs, rt',
  'andi rt, rs, imm',
  'beq rs, rt, label',
  'bgez rs, label',
  'bgt rs, rt, label',
  'bgtz rs, label',
  'ble rs, rt, label',
  'blez rs, label',
  'blt rs, rt, label',
  'bltz rs, label',
  'bne rs, rt, label',
  'div rs, rt',
  'divu rs, rt',
  'j label',
  'jal label',
  'jalr rd, rs',
  'jr rs',
  'la rd, label',
  'lb rt, imm(rs)',
  'lbu rt, imm(rs)',
  'lh rt, imm(rs)',
  'lhu rt, imm(rs)',
  'li rd, imm',
  'lui rt, imm',
  'lw rt, imm(rs)',
  'mfhi rd',
  'mflo rd',
  'move rd, rs',
  'mthi rs',
  'mtlo rs',
  'mult rs, rt',
  'multu rs, rt',
  'nor rd, rs, rt',
  'not rd, rs',
  'or rd, rs, rt',
  'ori rt, rs, imm',
  'sb rt, imm(rs)',
  'sh rt, imm(rs)',
  'sll rd, rt, sa',
  'sllv rd, rt, rs',
  'slt rd, rs, rt',
  'slti rt, rs, imm',
  'sltiu rt, rs, imm',
  'sltu rd, rs, rt',
  'sra rd, rt, sa',
  'srav rd, rt, rs',
  'srl rd, rt, sa',
  'srlv rd, rt, rs',
  'sub rd, rs, rt',
  'subu rd, rs, rt',
  'sw rt, imm(rs)',
  'swc1 rt, imm(rs)',
  'syscall',
  'xor rd, rs, rt',
  'xori rt, rs, imm',
]

export const ascii = Array.from({length:95}, (_,i)=>{
  const code=i+32
  return [String(code),'0x'+code.toString(16).toUpperCase(),code===32?'Space':String.fromCharCode(code)]
})

export const calls = [
  ['print integer','1','$a0 = integer to print'],
  ['print float','2','$f12 = float to print'],
  ['print double','3','$f12 = double to print'],
  ['print string','4','$a0 = address of null-terminated string to print'],
  ['read integer','5','$v0 contains integer read'],
  ['read float','6','$f0 contains float read'],
  ['read double','7','$f0 contains double read'],
  ['read string','8','$a0 = address of input buffer\n$a1 = maximum number of characters to read'],
  ['exit','10',''],
  ['print character','11','$a0 = character to print']
]

export const registers = [
  ['$0','0'],['$at','1'],['$v0-v1','2–3'],['$a0-a3','4–7'],
  ['$t0-t7','8–15'],['$s0-s7','16–23'],['$t8-t9','24–25'],
  ['$k0-k1','26–27'],['$gp','28'],['$sp','29'],['$fp','30'],['$ra','31']
]

export const formats = [
  ['R-type',[['opcode',6],['rs',5],['rt',5],['rd',5],['shamt',5],['funct',6]],'opcode always = 0'],
  ['I-type',[['opcode',6],['rs',5],['rt',5],['immed',16]]],
  ['J-type',[['Opcode',6],['Pseudo-address',26]]]
]
