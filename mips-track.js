const sample = (input, output, explanation) => ({
  input: (Array.isArray(input) ? input.join('\n') : input) + '\n',
  output: output + '\n',
  ...(explanation ? { explanation } : {}),
});

const readInt = `    li $v0, 5
    syscall`;

const printInt = `    li $v0, 1
    syscall
    li $a0, 10
    li $v0, 11
    syscall`;

const readArgs = (...registers) => registers.map(register => `${readInt}
    move ${register}, $v0`).join('\n');

const printArgs = (...registers) => registers.map(register => `    move $a0, ${register}
${printInt}`).join('\n');

function exercise({ data = '', setup, results, task, body, helpers = '', ...metadata }) {
  function program(routine, extra = '') {
    return `${data}.text
.globl main
main:
${setup}
    jal solve
    nop
${printArgs(...results)}
    li $v0, 10
    syscall

${task}
solve:
${routine}
    jr $ra
    nop
${extra}`;
  }
  return {
    ...metadata,
    starter: { mips: program(`    # TODO: Implement solve.
${results.map(register => `    move ${register}, $zero`).join('\n')}`) },
    solution: { mips: program(body, helpers) },
  };
}

const readArray = `    la $a0, records
${readArgs('$a1')}
    move $t0, $a0
    move $t1, $a1
read_record:
    beq $t1, $zero, records_ready
    nop
${readInt}
    sw $v0, 0($t0)
    addiu $t0, $t0, 4
    addiu $t1, $t1, -1
    b read_record
    nop
records_ready:`;

export default [
  exercise({
    id: 30,
    topic: 'Bytes and alignment',
    title: 'Read the Sensor Byte',
    difficulty: 'Easy',
    description: 'A sensor reading arrives as one 32-bit word containing four bytes. Read the word as a signed decimal integer, then read a byte index on the next line. In MARS little-endian memory, index 0 selects the least significant byte. Print the selected byte as a signed decimal value, then as an unsigned decimal value, each on its own line.',
    constraints: ['−2³¹ ≤ word ≤ 2³¹ − 1', '0 ≤ index ≤ 3', 'Store the word in memory and use byte loads.'],
    hints: [
      'A word spans four consecutive byte addresses. What is the address of byte index i?',
      'Store the input with sw at an aligned address and add the byte index to that address.',
      'Read the same address with lb for the signed value and lbu for the unsigned value.',
    ],
    examples: [sample([65408, 0], '-128\n128'), sample([65408, 1], '-1\n255')],
    tests: [sample([-16777216, 3], '-1\n255'), sample([2147483647, 3], '127\n127'), sample([42, 2], '0\n0')],
    data: '.data\n.align 2\npacket: .space 4\n',
    setup: readArgs('$a0', '$a1'),
    results: ['$v0', '$v1'],
    task: '# $a0 = word, $a1 = index. Return signed and unsigned bytes in $v0 and $v1.',
    body: `    la $t0, packet
    sw $a0, 0($t0)
    addu $t0, $t0, $a1
    lb $v0, 0($t0)
    lbu $v1, 0($t0)`,
  }),
  {
    id: 31,
    topic: 'Strings',
    title: 'Clean Up a Radio Callsign',
    difficulty: 'Easy',
    description: 'Read one ASCII line. Count how many lowercase letters it contains, then convert those letters to uppercase in the same buffer. Print the count on the first line and the updated callsign on the second line. Preserve spaces, punctuation, digits, and letters that are already uppercase.',
    constraints: ['0 to 64 printable ASCII characters before the newline', 'Walk the buffer one byte at a time.'],
    hints: [
      'Read-string syscall 8 ends the buffer with a zero byte and can retain the newline.',
      'Stop at either NUL or LF. Check both bounds of the lowercase range, from 97 to 122.',
      'For a lowercase byte, subtract 32, store it with sb, and increment the count. Replace the delimiter with NUL before printing.',
    ],
    examples: [sample('aB-9 z', '2\nAB-9 Z'), sample('', '0\n')],
    tests: [sample(' @AZ[`az{ ! ', '2\n @AZ[`AZ{ ! '), sample('Q7', '0\nQ7'), sample('z'.repeat(64), '64\n' + 'Z'.repeat(64))],
    starter: { mips: callsignProgram(`    # TODO: Count and replace lowercase letters, then remove the input LF.
    move $t8, $zero`) },
    solution: { mips: callsignProgram(`    move $t0, $a0
    move $t8, $zero
scan:
    lbu $t1, 0($t0)
    beq $t1, $zero, end_line
    nop
    li $t2, 10
    beq $t1, $t2, end_line
    nop
    blt $t1, 97, next_char
    nop
    bgt $t1, 122, next_char
    nop
    addiu $t1, $t1, -32
    sb $t1, 0($t0)
    addiu $t8, $t8, 1
next_char:
    addiu $t0, $t0, 1
    b scan
    nop
end_line:
    sb $zero, 0($t0)`) },
  },
  exercise({
    id: 32,
    topic: 'Bit Manipulation',
    title: 'Patch a Telemetry Header',
    difficulty: 'Medium',
    description: 'A 16-bit header packs a channel in bits 15–12, a signed six-bit adjustment in bits 11–6, and flags in bits 5–0. Read the header and a replacement channel, one integer per line. Print the original signed adjustment, followed by the updated header as an unsigned decimal number, each on its own line. Preserve the adjustment and flags.',
    constraints: ['0 ≤ header ≤ 65535', '0 ≤ channel ≤ 15', 'The adjustment uses six-bit two’s complement.'],
    hints: [
      'To sign-extend the adjustment, first shift its sign bit (bit 11) into bit 31.',
      'An arithmetic right shift then brings the six-bit value down while copying the sign.',
      'Clear the high nibble with andi and merge the replacement channel, shifted left by 12, with or.',
    ],
    examples: [sample([4081, 3], '-1\n16369'), sample([2048, 15], '-32\n63488')],
    tests: [sample([65535, 0], '-1\n4095'), sample([1984, 10], '31\n42944'), sample([61441, 0], '0\n1')],
    setup: readArgs('$a0', '$a1'),
    results: ['$v0', '$v1'],
    task: '# $a0 = header, $a1 = new channel. Return the adjustment in $v0 and header in $v1.',
    body: `    sll $v0, $a0, 20
    sra $v0, $v0, 26
    andi $t0, $a0, 0x0fff
    sll $t1, $a1, 12
    or $v1, $t0, $t1`,
  }),
  exercise({
    id: 33,
    topic: 'Calling conventions',
    title: 'Total the Scanner Readings',
    difficulty: 'Medium',
    description: 'A scanner logs an array of packed readings. Each reading is an aligned word with a signed 16-bit measurement in its lower half and an unsigned 16-bit calibration reference in its upper half. Read the record count followed by that many packed words, one integer per line. Print the sum of absolute measurement errors, where each error is the measurement minus the reference. Implement solve as a loop that calls a separate procedure for each record address.',
    constraints: ['0 ≤ record count ≤ 32', 'Input words are signed decimal 32-bit integers.', 'Preserve saved registers and restore the stack pointer when returning.'],
    hints: [
      'Each record occupies four bytes. Within it, the signed measurement is at offset 0 and the unsigned reference is at offset 2 in MARS.',
      'A leaf procedure can use lh and lhu, subtract, and negate a negative result.',
      'The loop calls the leaf repeatedly, so save the return address on the stack and keep the pointer, remaining count, and total in saved registers.',
    ],
    examples: [
      sample([2, 131071, 131077], 5, 'The two errors are −2 and 3.'),
      sample([1, 131074], 0, 'The measurement and reference are both 2.'),
    ],
    tests: [sample([0], 0), sample([1, -32768], 98303), sample([3, 65537, 0, 10], 10)],
    data: '.data\n.align 2\nrecords: .space 128\n',
    setup: readArray,
    results: ['$v0'],
    task: '# $a0 = record base address, $a1 = record count. Return the total in $v0.',
    body: `    addiu $sp, $sp, -16
    sw $ra, 12($sp)
    sw $s0, 8($sp)
    sw $s1, 4($sp)
    sw $s2, 0($sp)
    move $s0, $a0
    move $s1, $a1
    move $s2, $zero
sum_record:
    beq $s1, $zero, sum_done
    nop
    move $a0, $s0
    jal record_error
    nop
    addu $s2, $s2, $v0
    addiu $s0, $s0, 4
    addiu $s1, $s1, -1
    b sum_record
    nop
sum_done:
    move $v0, $s2
    lw $s2, 0($sp)
    lw $s1, 4($sp)
    lw $s0, 8($sp)
    lw $ra, 12($sp)
    addiu $sp, $sp, 16`,
    helpers: `
# $a0 = record address. Return the absolute error in $v0.
record_error:
    lh $t0, 0($a0)
    lhu $t1, 2($a0)
    subu $v0, $t0, $t1
    bgez $v0, error_done
    nop
    subu $v0, $zero, $v0
error_done:
    jr $ra
    nop
`,
  }),
  exercise({
    id: 38,
    title: 'Flag Above-Average Lap Times',
    topic: 'Heap and floating point',
    difficulty: 'Medium',
    description: 'A timing station sends n followed by n lap times in milliseconds, one integer per line. Allocate a heap array with syscall 9, store the readings, and compute their mean using single-precision floating point. Print the number of laps strictly slower than the mean. A larger time is slower.\n\nThe starter passes n in $a0. Read the lap times inside solve and return the count in $v0.',
    constraints: ['1 ≤ n ≤ 64', '1 ≤ time ≤ 10000', 'Use a second pass over the stored array.'],
    hints: [
      'Allocate four bytes per reading. Keep n and the returned address safe while reusing $a0 and $v0 for syscalls.',
      'Accumulate an integer sum. Move the sum and n into FPU registers with mtc1, then convert each with cvt.s.w before using div.s.',
      'For each stored time, convert it to a float and use c.lt.s mean, time. If the comparison is false, skip the increment.',
    ],
    setup: readArgs('$a0'),
    results: ['$v0'],
    task: '# $a0 = n. Read n integers and return the count in $v0.',
    examples: [sample([4,10,12,13,13],2,'The mean is 12. The lap of exactly 12 is excluded.'),sample([3,1,2,2],2)],
    tests: [sample([1,9999],0),sample([3,4,4,4],0),sample([5,10000,1,1,1,1],1),sample([64,...Array(63).fill(10000),9999],63)],
    body: `    move $t0, $a0
    sll $a0, $t0, 2
    li $v0, 9
    syscall
    move $t1, $v0
    move $t2, $t1
    move $t3, $zero
    move $t4, $t0
read_lap:
    li $v0, 5
    syscall
    sw $v0, 0($t2)
    addu $t3, $t3, $v0
    addiu $t2, $t2, 4
    addiu $t4, $t4, -1
    bnez $t4, read_lap
    nop
    mtc1 $t3, $f0
    cvt.s.w $f0, $f0
    mtc1 $t0, $f2
    cvt.s.w $f2, $f2
    div.s $f0, $f0, $f2
    move $v0, $zero
count_lap:
    lwc1 $f4, 0($t1)
    cvt.s.w $f4, $f4
    c.lt.s $f0, $f4
    bc1f next_lap
    nop
    addiu $v0, $v0, 1
next_lap:
    addiu $t1, $t1, 4
    bne $t1, $t2, count_lap
    nop`,
  }),
  exercise({
    id: 34,
    topic: 'Instruction encoding',
    title: 'Encode a Branch Fixup',
    difficulty: 'Medium',
    description: 'Implement the fixup an assembler applies when it learns a branch label’s address. Read the address of a beq instruction, the target address, and the source register numbers rs and rt, one integer per line. Print the encoded beq word in decimal, or print −1 if the signed 16-bit branch displacement cannot reach the target.',
    constraints: ['Both addresses are multiples of four between 0 and 16777216.', 'Register numbers are 0 through 31.', 'The beq opcode is 4.'],
    hints: [
      'The branch displacement is relative to the address after the beq instruction.',
      'Subtract PC + 4 from the target and divide the byte difference by four using an arithmetic shift. Test the signed 16-bit bounds before masking.',
      'Shift opcode, rs, and rt to bits 31–26, 25–21, and 20–16 respectively, then join them with the low 16 bits of the displacement.',
    ],
    examples: [
      sample([4194304, 4194316, 8, 9], iWord(4, 8, 9, 2)),
      sample([4194312, 4194304, 0, 0], iWord(4, 0, 0, -3)),
    ],
    tests: [sample([0, 131072, 31, 31], 335511551), sample([131068, 0, 0, 0], 268468224), sample([0, 131076, 8, 9], -1), sample([131072, 0, 8, 9], -1)],
    setup: readArgs('$a0', '$a1', '$a2', '$a3'),
    results: ['$v0'],
    task: '# $a0 = PC, $a1 = target, $a2 = rs, $a3 = rt. Return the encoding or -1 in $v0.',
    body: `    li $v0, -1
    addiu $t0, $a0, 4
    subu $t0, $a1, $t0
    sra $t0, $t0, 2
    blt $t0, -32768, fixup_done
    nop
    bgt $t0, 32767, fixup_done
    nop
    andi $t0, $t0, 0xffff
    sll $t1, $a2, 21
    sll $t2, $a3, 16
    lui $v0, 0x1000
    or $v0, $v0, $t0
    or $v0, $v0, $t1
    or $v0, $v0, $t2
fixup_done:`,
  }),
  exercise({
    id: 35,
    topic: 'Datapath',
    title: 'Trace the Immediate Datapath',
    difficulty: 'Medium',
    description: 'Trace one instruction through the immediate path of a single-cycle MIPS datapath. Read an encoded addiu or ori instruction as a decimal word, then read the signed decimal value supplied by the rs register. Print the destination register number and then the signed decimal value at the writeback input, one per line. If the destination is register zero, still report the value at the writeback input. The supplied rs value is zero whenever rs is zero.',
    constraints: ['addiu has opcode 9 and ori has opcode 13.', 'The supplied rs value is a signed 32-bit integer.', 'addiu wraps modulo 2³².'],
    hints: [
      'Read the opcode from bits 31–26 and the destination register from bits 20–16.',
      'The addiu path sign-extends the low 16 bits. The ori path zero-extends them.',
      'Use addu with the sign-extended immediate for wrapping addition, or use or with the masked immediate.',
    ],
    examples: [
      sample([iWord(9, 8, 10, -2), 5], '10\n3'),
      sample([iWord(13, 8, 10, 65534), 5], '10\n65535'),
    ],
    tests: [
      sample([iWord(9, 31, 31, 1), 2147483647], '31\n-2147483648'),
      sample([iWord(13, 1, 0, 32768), -2147483648], '0\n-2147450880'),
      sample([iWord(9, 0, 1, -32768), 0], '1\n-32768'),
    ],
    setup: readArgs('$a0', '$a1'),
    results: ['$v0', '$v1'],
    task: '# $a0 = instruction word, $a1 = rs value. Report rt in $v0 and writeback data in $v1.',
    body: `    srl $v0, $a0, 16
    andi $v0, $v0, 31
    srl $t0, $a0, 26
    beq $t0, 13, or_immediate
    nop
    sll $t1, $a0, 16
    sra $t1, $t1, 16
    addu $v1, $a1, $t1
    b writeback_done
    nop
or_immediate:
    andi $t1, $a0, 0xffff
    or $v1, $a1, $t1
writeback_done:`,
  }),
  exercise({
    id: 36,
    topic: 'Pipeline hazards',
    title: 'Count Load-Use Bubbles',
    difficulty: 'Hard',
    description: 'Build a static hazard counter for a five-stage in-order MIPS pipeline with full forwarding. Read the instruction count and that many machine words, one decimal integer per line. Each word encodes lw, addiu, or addu. Print the number of one-cycle load-use stalls. In this stream, the only stall occurs when an instruction reads a nonzero register written by the immediately preceding lw. Count one stall even if both sources match.',
    constraints: ['0 ≤ instruction count ≤ 32', 'Opcodes are 35 for lw, 9 for addiu, and 0 for addu (funct 33).', 'Words are entered as signed decimal 32-bit integers.'],
    hints: [
      'Use a register holding the previous load destination. Use zero when there is no relevant previous load.',
      'All three instructions read rs. Only addu reads rt, since lw and addiu use rt as the destination.',
      'Compare the current sources before replacing the remembered register with the current lw’s rt or zero.',
    ],
    examples: [
      sample([3, iWord(35, 16, 8, 0), adduWord(9, 8, 8), iWord(9, 9, 10, 1)], 1),
      sample([2, iWord(35, 16, 8, 0), iWord(9, 9, 8, 1)], 0, 'The second instruction writes register 8 and reads register 9.'),
    ],
    tests: [
      sample([0], 0),
      sample([2, iWord(35, 16, 0, 0), adduWord(9, 0, 0)], 0),
      sample([4, iWord(35, 16, 8, 0), iWord(35, 8, 9, 0), iWord(9, 9, 10, 1), iWord(9, 9, 11, 1)], 2),
      sample([3, iWord(35, 16, 8, 0), adduWord(10, 9, 8), adduWord(11, 10, 8)], 1),
    ],
    data: '.data\n.align 2\nrecords: .space 128\n',
    setup: readArray,
    results: ['$v0'],
    task: '# $a0 = instruction array, $a1 = instruction count. Return the number of stalls in $v0.',
    body: `    move $v0, $zero
    move $t0, $zero          # previous load destination
next_instruction:
    beq $a1, $zero, hazard_done
    nop
    lw $t1, 0($a0)
    srl $t2, $t1, 26         # opcode
    srl $t3, $t1, 21
    andi $t3, $t3, 31        # rs
    srl $t4, $t1, 16
    andi $t4, $t4, 31        # rt

    beq $t0, $zero, remember_load
    nop
    beq $t0, $t3, add_stall
    nop
    bne $t2, $zero, remember_load
    nop
    bne $t0, $t4, remember_load
    nop
add_stall:
    addiu $v0, $v0, 1
remember_load:
    move $t0, $zero
    bne $t2, 35, advance_instruction
    nop
    move $t0, $t4
advance_instruction:
    addiu $a0, $a0, 4
    addiu $a1, $a1, -1
    b next_instruction
    nop
hazard_done:`,
  }),
  exercise({
    id: 37,
    topic: 'Datapath',
    title: 'Run a Tiny MIPS Datapath',
    difficulty: 'Hard',
    exam: true,
    description: 'Simulate the single-cycle behavior of a tiny MIPS processor. Read n followed by n signed decimal instruction words, one per line. The instruction byte addresses are 0, 4, 8, …, 4(n−1). Start at PC = 0 with all 32 simulated registers and both data words zero. Data addresses 0 and 4 refer to a separate memory from the instruction array.\n\nSupported instructions are addiu (opcode 9), beq (4), lw (35), and sw (43). Decode rs, rt, and the signed 16-bit immediate from each fetched word. addiu writes rs + immediate to rt with 32-bit wrapping. Loads and stores use rs + immediate as a byte address, transferring a word between data memory and rt. Writes to register 0 are discarded. Each instruction normally advances PC by four. A taken beq adds the signed word displacement times four to that next PC. Apply the branch immediately, with no delay slot in the simulated machine.\n\nStop as soon as PC leaves the instruction array or 32 instructions have executed, whichever comes first. Print four signed decimal integers on separate lines, in order: executed instruction count, register 2, data word at address 0, and data word at address 4.',
    constraints: ['0 ≤ n ≤ 24', 'Only the four listed opcodes occur.', 'Every executed load or store uses effective data address 0 or 4.'],
    hints: [
      'Keep the simulated register file and data memory in separate aligned arrays. A register number times four gives its byte offset in the register file.',
      'Represent PC as a byte offset into the instruction array. Advance it at fetch, then adjust it for a taken branch. A signed immediate can be recovered with sll followed by sra.',
      'Centralize register writeback for lw and addiu so both discard writes to register zero. Branch and store update different state and return directly to fetch.',
      'After a store followed by a load, the loaded value should come from simulated data memory. Test a backward branch that exits only because of the 32-instruction limit.',
    ],
    examples: [
      sample([4, iWord(9, 0, 8, -17), iWord(43, 0, 8, 4), iWord(35, 0, 2, 4), iWord(9, 2, 2, 1)], '4\n-16\n0\n-17'),
      sample([4, iWord(4, 0, 0, 2), iWord(9, 0, 2, 9), iWord(43, 0, 2, 4), iWord(9, 0, 2, 3)], '2\n3\n0\n0'),
    ],
    tests: [
      sample([0], '0\n0\n0\n0'),
      sample([3, iWord(9, 0, 2, 1), iWord(9, 2, 2, 2), iWord(4, 0, 0, -2)], '32\n33\n0\n0'),
      sample([5, iWord(9, 0, 1, 4), iWord(9, 0, 2, -7), iWord(4, 1, 2, 1), iWord(43, 1, 2, -4), iWord(35, 1, 2, 0)], '5\n0\n-7\n0'),
      sample([5, iWord(9, 0, 0, 9), iWord(9, 0, 3, 11), iWord(43, 0, 3, 0), iWord(35, 0, 0, 0), iWord(9, 0, 2, 1)], '5\n1\n11\n0'),
      sample([2, iWord(4, 0, 0, -2), iWord(9, 0, 2, 99)], '1\n0\n0\n0'),
    ],
    data: `.data
.align 2
records: .space 96
gpr:     .space 128
memory:  .word 0, 0
`,
    setup: readArray,
    results: ['$t8', '$t9', '$t6', '$t7'],
    task: '# $a0 = instruction base, $a1 = n. Return count, register 2, and data words in $t8/$t9/$t6/$t7.',
    body: `    la $a2, gpr
    la $a3, memory
    sll $a1, $a1, 2          # end of instruction array, in bytes
    move $t0, $zero          # simulated PC in bytes
    move $t8, $zero          # instruction count
fetch:
    sltu $t1, $t0, $a1       # rejects negative PC as well
    beq $t1, $zero, stopped
    nop
    beq $t8, 32, stopped
    nop
    addu $t1, $a0, $t0
    lw $t1, 0($t1)
    addiu $t0, $t0, 4
    addiu $t8, $t8, 1

    srl $t2, $t1, 26         # opcode
    sll $t3, $t1, 16
    sra $t3, $t3, 16         # signed immediate
    srl $t4, $t1, 19
    andi $t4, $t4, 124       # rs * 4
    addu $t4, $a2, $t4
    lw $t4, 0($t4)           # rs value
    srl $t5, $t1, 14
    andi $t5, $t5, 124       # rt * 4
    addu $t5, $a2, $t5       # rt slot address

    beq $t2, 4, branch_equal
    nop
    addu $t6, $t4, $t3       # addiu result or effective address
    beq $t2, 9, writeback
    nop
    addu $t7, $a3, $t6       # effective address in host data memory
    beq $t2, 35, sim_load
    nop
    lw $t6, 0($t5)
    sw $t6, 0($t7)
    b fetch
    nop
sim_load:
    lw $t6, 0($t7)
writeback:
    beq $t5, $a2, fetch      # ignore writes to simulated register zero
    nop
    sw $t6, 0($t5)
    b fetch
    nop
branch_equal:
    lw $t6, 0($t5)
    bne $t4, $t6, fetch
    nop
    sll $t3, $t3, 2
    addu $t0, $t0, $t3
    b fetch
    nop
stopped:
    lw $t9, 8($a2)
    lw $t6, 0($a3)
    lw $t7, 4($a3)`,
  }),
];

function callsignProgram(body) {
  return `.data
callsign: .space 66
.text
.globl main
main:
    la $a0, callsign
    li $a1, 66
    li $v0, 8
    syscall
${body}
${printArgs('$t8')}
    la $a0, callsign
    li $v0, 4
    syscall
    li $a0, 10
    li $v0, 11
    syscall
    li $v0, 10
    syscall
`;
}

function iWord(opcode, rs, rt, immediate) {
  return (opcode << 26) | (rs << 21) | (rt << 16) | (immediate & 0xffff);
}

function adduWord(rd, rs, rt) {
  return (rs << 21) | (rt << 16) | (rd << 11) | 33;
}
