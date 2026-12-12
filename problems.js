// Each program reads stdin in main and prints the integer returned by solve.
function integers(...names) {
  return {
    params: names.map(name => 'int ' + name).join(', '),
    args: names.join(', '),
    readC: names.map(name => `    int ${name};
    if (scanf("%d", &${name}) != 1) return 1;`).join('\n'),
    registers: names.map((name, i) => `$a${i} = ${name}`).join(', '),
    readMips: names.map((name, i) => `    li $v0, 5
    syscall
    move $a${i}, $v0    # ${name}`).join('\n'),
  };
}

function problem({ io, task, c, mips, ...metadata }) {
  const programs = (bodyC, bodyMips) => ({
    c: `#include <stdio.h>

int solve(${io.params}) {
${bodyC}
}

int main(void) {
${io.readC}
    printf("%d\\n", solve(${io.args}));
    return 0;
}
`,
    mips: `${io.data ?? ''}.text
.globl main
main:
${io.readMips}
    jal solve
    move $a0, $v0
    li $v0, 1
    syscall
    li $a0, 10
    li $v0, 11
    syscall
    li $v0, 10
    syscall

# ${io.registers}
# Return the result in $v0.
solve:
${bodyMips}
`,
  });
  return {
    ...metadata,
    starter: programs(`    // TODO: ${task}
    return 0;`, `    # TODO: ${task}
    move $v0, $zero
    jr $ra`),
    solution: programs(c, mips),
  };
}

function sample(values, answer, explanation) {
  const input = [values].flat().join('\n') + '\n';
  const output = answer + '\n';
  return explanation ? { input, output, explanation } : { input, output };
}

const arrayIO = {
  params: 'const int *a, int n',
  args: 'a, n',
  readC: `    int a[64], n;
    if (scanf("%d", &n) != 1 || n < 1 || n > 64) return 1;
    for (int i = 0; i < n; ++i) {
        if (scanf("%d", &a[i]) != 1) return 1;
    }`,
  data: `.data
values: .space 256
`,
  registers: '$a0 = address of a, $a1 = n',
  readMips: `    li $v0, 5
    syscall
    move $a1, $v0
    la $a0, values
    move $t0, $a0
    move $t1, $a1
read_value:
    li $v0, 5
    syscall
    sw $v0, 0($t0)
    addiu $t0, $t0, 4
    addiu $t1, $t1, -1
    bgtz $t1, read_value`,
};

const stringIO = {
  params: 'const char *s',
  args: 's',
  readC: `    char s[130];
    if (!fgets(s, sizeof s, stdin)) return 1;
    for (int i = 0; s[i]; ++i) {
        if (s[i] == '\\n') s[i] = 0;
    }`,
  data: `.data
buffer: .space 130
`,
  registers: '$a0 = address of null-terminated s (newline removed)',
  readMips: `    la $a0, buffer
    li $a1, 130
    li $v0, 8
    syscall
    move $t0, $a0
strip_newline:
    lbu $t1, 0($t0)
    beqz $t1, end_line
    beq $t1, 10, end_line
    addiu $t0, $t0, 1
    j strip_newline
end_line:
    sb $zero, 0($t0)`,
};

const arrayLimits = ['1 ≤ n ≤ 64', 'Each value is between -10,000 and 10,000.'];
const arrayInput = 'Read the number of values n on the first line. Then read n integers, one per line.';
const sequence = (a, ...rest) => sample([a.length, ...a], ...rest);

export default [
  problem({
    id: 1,
    title: 'Count Set Bits',
    difficulty: 'Easy',
    topic: 'Bit Manipulation',
    description: 'Count the 1s in the binary form of n.\n\nRead one nonnegative decimal integer n. Print the count, which is 0 when n is 0.',
    constraints: ['0 ≤ n ≤ 2,147,483,647'],
    examples: [
      sample(13, 3, '13 is 1101 in binary. The first, second and last digits are 1, so the count is 3.'),
      sample(32, 1, '32 is 100000 in binary. Only the first digit is 1.'),
    ],
    tests: [sample(0, 0), sample(1, 1), sample(1431655765, 16), sample(2147483647, 31)],
    hints: [
      'Look at the rightmost bit first. What happens to the count when n is odd?',
      'In C, n & 1 gives either 0 or 1. In MIPS, use andi with a mask of 1.',
      'Add that bit to a counter, then shift n right by one using >>= in C or srl in MIPS. Stop when n reaches zero.',
    ],
    io: integers('n'),
    task: 'Count the 1 bits in n.',
    c: `    int count = 0;
    while (n != 0) {
        count += n & 1;
        n >>= 1;
    }
    return count;`,
    mips: `    move $v0, $zero
next_bit:
    beqz $a0, done
    andi $t0, $a0, 1
    addu $v0, $v0, $t0
    srl $a0, $a0, 1
    j next_bit
done:
    jr $ra`,
  }),
  problem({
    id: 2,
    title: 'Decode a Signed Byte',
    difficulty: 'Easy',
    topic: 'Data Representation',
    description: 'A sensor stores its reading in the last 8 bits of a number.\n\nRead one nonnegative decimal integer called word. Ignore the flags in the higher bits and print the reading in decimal.\n\nThe last 8 bits use two’s complement. If their unsigned value is below 128, keep it. Otherwise, subtract 256.',
    constraints: ['0 ≤ word ≤ 65,535', 'The result is between -128 and 127.'],
    examples: [
      sample(510, -2, '510 = 256 + 254, so the last 8 bits hold 254. Since 254 is at least 128, the reading is 254 − 256 = −2.'),
      sample(1031, 7, '1031 = 4 × 256 + 7. The last 8 bits hold 7, which is below 128, so the reading stays 7.'),
    ],
    tests: [sample(128, -128), sample(65535, -1), sample(383, 127), sample(256, 0)],
    hints: [
      'Which bit gives the sign of the reading?',
      'Isolate bits 0 through 7 with word & 255 in C or andi in MIPS.',
      'If the byte is at least 128, subtract 256. In MIPS, another option is to shift left 24 bits with sll and back with sra.',
    ],
    io: integers('word'),
    task: 'Interpret the low byte as a signed value.',
    c: `    int byte = word & 255;
    return byte >= 128 ? byte - 256 : byte;`,
    mips: `    sll $v0, $a0, 24
    sra $v0, $v0, 24
    jr $ra`,
  }),
  problem({
    id: 3,
    title: 'Count Strict Peaks',
    difficulty: 'Easy',
    topic: 'Arrays',
    description: 'A peak is a value larger than both of its immediate neighbors.\n\n' + arrayInput + '\n\nPrint the number of peaks. A tie with either neighbor rules out a peak. The first and last values never count, so fewer than three values always give 0.',
    constraints: arrayLimits,
    examples: [
      sequence([1, 4, 2, 5, 3], 2, '4 is larger than 1 and 2, and 5 is larger than 2 and 3. That makes 2 peaks.'),
      sequence([1, 3, 3, 1], 0, 'Each 3 has another 3 beside it. Neither is larger than both neighbors, so there are 0 peaks.'),
    ],
    tests: [sequence([5], 0), sequence([9, 7], 0), sequence([-5, -2, -3], 1), sequence([9, 1, 8, 0, 7, 9], 1)],
    hints: [
      'How many peaks are possible with fewer than three values?',
      'In C, start at index 1 and check i + 1 < n before reading the next neighbor.',
      'In MIPS, point at the center word. Use lw at offsets -4, 0 and 4, then advance by four bytes. Use signed comparisons.',
    ],
    io: arrayIO,
    task: 'Count interior values above both neighbors.',
    c: `    int count = 0;
    for (int i = 1; i + 1 < n; ++i) {
        if (a[i] > a[i-1] && a[i] > a[i+1]) ++count;
    }
    return count;`,
    mips: `    move $v0, $zero
    addiu $a1, $a1, -2
    addiu $a0, $a0, 4
scan:
    blez $a1, done
    lw $t0, -4($a0)
    lw $t1, 0($a0)
    lw $t2, 4($a0)
    ble $t1, $t0, advance
    ble $t1, $t2, advance
    addiu $v0, $v0, 1
advance:
    addiu $a0, $a0, 4
    addiu $a1, $a1, -1
    j scan
done:
    jr $ra`,
  }),
  problem({
    id: 4,
    title: 'Find Word Boundaries',
    difficulty: 'Easy',
    topic: 'Strings',
    description: 'Count the words in one line of text.\n\nRead a line containing only ASCII letters and ordinary spaces. Each group of letters with no spaces between them counts as one word.\n\nPrint the word count. Ignore extra spaces before, between or after words. A line of only spaces gives 0.',
    constraints: ['1 to 128 characters, excluding the newline.', 'Only A–Z, a–z and ordinary spaces occur.'],
    examples: [
      sample('one  two three', 3, 'The two spaces after “one” leave a single gap. The words are “one”, “two” and “three”, for a total of 3.'),
      sample('  Hi  ', 1, 'The spaces on either side of “Hi” contain no letters, so “Hi” is the only word.'),
    ],
    tests: [sample('   ', 0), sample('X', 1), sample('a b C d E', 5), sample('z'.repeat(128), 1)],
    hints: [
      'Count the first letter of each word. What can precede that letter?',
      'In C, keep an integer flag for whether the previous character was a letter. Begin with the flag cleared.',
      'In MIPS, use lbu. Stop on byte 0, clear the flag on 32, and count a letter only when the flag was clear.',
    ],
    io: stringIO,
    task: 'Count starts of words in s.',
    c: `    int words = 0, inside = 0;
    while (*s) {
        int letter = *s++ != ' ';
        if (letter && !inside) ++words;
        inside = letter;
    }
    return words;`,
    mips: `    move $v0, $zero
    move $t0, $zero
scan:
    lbu $t1, 0($a0)
    beqz $t1, done
    addiu $a0, $a0, 1
    beq $t1, 32, gap
    bnez $t0, scan
    addiu $v0, $v0, 1
    li $t0, 1
    j scan
gap:
    move $t0, $zero
    j scan
done:
    jr $ra`,
  }),
  problem({
    id: 5,
    title: 'Longest Run of Ones',
    difficulty: 'Medium',
    topic: 'Bit Manipulation',
    description: 'Find the longest stretch of 1s in a 32-bit number.\n\nRead a signed decimal integer n and use its 32-bit two’s complement representation. Print the number of 1s in the longest unbroken stretch.\n\nA 0 breaks a stretch. Do not join a stretch at the end to one at the start. If all bits are 0, print 0.',
    constraints: ['-2,147,483,648 ≤ n ≤ 2,147,483,647'],
    examples: [
      sample(119, 3, '119 ends in 1110111 in binary. All earlier bits are 0. The middle 0 separates two groups of 3 ones, so the longest length is 3.'),
      sample(-2, 31, 'In 32-bit two’s complement, −2 is 31 ones followed by a single 0. All 31 ones are together.'),
    ],
    tests: [sample(0, 0), sample(-1, 32), sample(-2147483647, 1), sample(60, 4), sample(455, 3)],
    hints: [
      'Track the current run and the longest run seen so far. A zero ends the current run.',
      'In C, copy n into an unsigned int before shifting. In MIPS, srl shifts zeros into the high end.',
      'Inspect the low bit with & 1 or andi. Update the best length after each 1 so a run at the top of the word counts too.',
    ],
    io: integers('n'),
    task: 'Find the longest run in the 32-bit word.',
    c: `    int best = 0, run = 0;
    for (unsigned int bits = n; bits; bits >>= 1) {
        run = (bits & 1) ? run + 1 : 0;
        if (run > best) best = run;
    }
    return best;`,
    mips: `    move $v0, $zero
    move $t0, $zero
scan:
    beqz $a0, done
    andi $t1, $a0, 1
    srl $a0, $a0, 1
    beqz $t1, reset_run
    addiu $t0, $t0, 1
    ble $t0, $v0, scan
    move $v0, $t0
    j scan
reset_run:
    move $t0, $zero
    j scan
done:
    jr $ra`,
  }),
  problem({
    id: 6,
    title: 'First Balance Index',
    difficulty: 'Medium',
    topic: 'Arrays',
    description: 'Find the first position where the values on each side add up to the same total.\n\n' + arrayInput + '\n\nLeave out the value at the position you are checking. An empty side has a sum of 0.\n\nPrint the first matching index, counting from 0. If no position works, print -1.',
    constraints: arrayLimits,
    examples: [
      sequence([2, -1, 8, 4, -3], 2, 'At index 2, leave out 8. The left sum is 2 + (−1) = 1 and the right sum is 4 + (−3) = 1. This is the first match.'),
      sequence([1, 2, 3], -1, 'At indices 0, 1 and 2, the left and right sums are 0 and 5, 1 and 3, then 3 and 0. No pair matches, so print -1.'),
    ],
    tests: [sequence([42], 0), sequence([0, 0, 0], 0), sequence([3, -3, 9], 2), sequence([-3, 4, -2, -1], 1)],
    hints: [
      'If you know the total, can you avoid adding up the entire right side at every position?',
      'In C, sum the array once. Start the second pass with left = 0 and right = total.',
      'In MIPS, preserve the base address during the first pass. In the second pass subtract the current word from right, compare, then add it to left.',
    ],
    io: arrayIO,
    task: 'Return the first balance index or -1.',
    c: `    int left = 0, right = 0;
    for (int i = 0; i < n; ++i) right += a[i];
    for (int i = 0; i < n; ++i) {
        right -= a[i];
        if (left == right) return i;
        left += a[i];
    }
    return -1;`,
    mips: `    move $t0, $a0
    move $t1, $a1
    move $t2, $zero    # right
sum_loop:
    lw $t3, 0($t0)
    addu $t2, $t2, $t3
    addiu $t0, $t0, 4
    addiu $t1, $t1, -1
    bgtz $t1, sum_loop

    move $t4, $zero    # left
    move $v0, $zero    # index
scan:
    lw $t3, 0($a0)
    subu $t2, $t2, $t3
    beq $t4, $t2, done
    addu $t4, $t4, $t3
    addiu $a0, $a0, 4
    addiu $v0, $v0, 1
    blt $v0, $a1, scan
    li $v0, -1
done:
    jr $ra`,
  }),
  problem({
    id: 7,
    title: 'Parse a Hex Field',
    difficulty: 'Medium',
    topic: 'Strings',
    description: 'Convert a hexadecimal number to decimal.\n\nRead one line without a prefix. The digits 0–9 keep their usual values. A–F and a–f stand for 10 through 15. Leading zeros are allowed.\n\nRead one character at a time without using a library conversion routine. Print the decimal value, or print -1 if any character is invalid.',
    constraints: ['1 to 7 ASCII letters or digits.', 'Leading zeros are allowed.'],
    examples: [
      sample('01aF', 431, 'The leading 0 adds nothing. With a worth 10 and F worth 15, the value is 1 × 256 + 10 × 16 + 15 = 431.'),
      sample('0x20', -1, 'The x in 0x20 is not a hexadecimal digit. It makes the whole input invalid, so print -1.'),
    ],
    tests: [sample('0', 0), sample('FFFFFFF', 268435455), sample('aG', -1), sample('9b0', 2480), sample('g', -1)],
    hints: [
      'Appending a hex digit shifts the previous value by four bits. How much does each letter contribute?',
      'In C, check both ends of each range. Subtract the first character of the range and add 10 for letters.',
      'In MIPS, load bytes with lbu. The ranges begin at 48, 65 and 97. Use sll by 4 and or to append a valid digit.',
    ],
    io: stringIO,
    task: 'Decode s as hex or return -1.',
    c: `    int value = 0;
    while (*s) {
        char ch = *s++;
        int digit;
        if (ch >= '0' && ch <= '9') digit = ch - '0';
        else if (ch >= 'A' && ch <= 'F') digit = ch - 'A' + 10;
        else if (ch >= 'a' && ch <= 'f') digit = ch - 'a' + 10;
        else return -1;
        value = (value << 4) | digit;
    }
    return value;`,
    mips: `    move $v0, $zero
scan:
    lbu $t0, 0($a0)
    beqz $t0, done
    blt $t0, 48, invalid
    ble $t0, 57, numeric
    blt $t0, 65, invalid
    ble $t0, 70, upper
    blt $t0, 97, invalid
    bgt $t0, 102, invalid
    addiu $t1, $t0, -87
    j append_digit
upper:
    addiu $t1, $t0, -55
    j append_digit
numeric:
    addiu $t1, $t0, -48
append_digit:
    sll $v0, $v0, 4
    or $v0, $v0, $t1
    addiu $a0, $a0, 1
    j scan
invalid:
    li $v0, -1
done:
    jr $ra`,
  }),
  problem({
    id: 8,
    title: 'Recursive Common Divisor',
    difficulty: 'Medium',
    topic: 'Recursion',
    description: 'Find the largest positive integer that divides both inputs evenly.\n\nRead two nonnegative integers a and b, one per line. At least one is positive. Print their greatest common divisor.\n\nWhen b is positive, have solve call itself with a smaller second argument. When b is 0, return a because every positive integer divides 0.',
    constraints: ['0 ≤ a, b ≤ 1,000,000', 'At least one input is positive.'],
    examples: [
      sample([48, 18], 6, 'The positive divisors shared by 48 and 18 are 1, 2, 3 and 6. The largest is 6.'),
      sample([0, 25], 25, '25 divides 0 and 25 evenly. No larger positive integer divides 25, so the answer is 25.'),
    ],
    tests: [sample([17, 0], 17), sample([99, 99], 99), sample([13, 21], 1), sample([1000000, 375000], 125000)],
    hints: [
      'When b is zero, which divisor of a is largest?',
      'Any common divisor of a and b also divides the remainder. In C, recurse on b and a % b.',
      'In MIPS, use div and mfhi for the remainder. Save $ra on the stack before jal solve and restore it before returning.',
    ],
    io: integers('a', 'b'),
    task: 'Compute the greatest common divisor recursively.',
    c: `    if (b == 0) return a;
    return solve(b, a % b);`,
    mips: `    beqz $a1, base_case
    addiu $sp, $sp, -8
    sw $ra, 4($sp)
    div $a0, $a1
    move $a0, $a1
    mfhi $a1
    jal solve
    lw $ra, 4($sp)
    addiu $sp, $sp, 8
    jr $ra
base_case:
    move $v0, $a0
    jr $ra`,
  }),
  problem({
    id: 9,
    title: 'Check Nested Delimiters',
    difficulty: 'Hard',
    topic: 'Stacks',
    description: 'Check whether the brackets close in the right order.\n\nRead one line containing only round and square brackets. Each closing bracket must match the most recent opening bracket that is still open.\n\nPrint 1 if every closing bracket matches and no brackets remain open. Otherwise, print 0. Complete pairs can sit side by side or inside other pairs.',
    constraints: ['1 to 128 characters.', 'Each character is one of ( ) [ ].'],
    examples: [
      sample('([])[]', 1, 'The first [] closes inside (). The final [] forms a separate pair. Every bracket matches, so print 1.'),
      sample('([)]', 0, 'The square bracket opened last, so it must close first. The closing parenthesis comes too soon, so print 0.'),
    ],
    tests: [sample('][', 0), sample('(()', 0), sample('[)', 0), sample('()[]]', 0), sample('['.repeat(64) + ']'.repeat(64), 1)],
    hints: [
      'Equal counts can still hide crossed pairs. What order should the closing brackets follow?',
      'In C, use a char array as a stack. Push the expected closer for each opener. Before popping, check that the stack contains an entry.',
      'In MIPS, reserve 128 bytes below $sp and use a separate top pointer with sb and lbu. Restore $sp on both success and failure.',
    ],
    io: stringIO,
    task: 'Return 1 for properly nested pairs, otherwise 0.',
    c: `    char stack[128];
    int top = 0;
    while (*s) {
        char ch = *s++;
        if (ch == '(') stack[top++] = ')';
        else if (ch == '[') stack[top++] = ']';
        else if (top == 0 || stack[--top] != ch) return 0;
    }
    return top == 0;`,
    mips: `    addiu $sp, $sp, -128
    move $t0, $sp
scan:
    lbu $t1, 0($a0)
    beqz $t1, finish
    addiu $a0, $a0, 1
    li $t2, 41         # expect )
    beq $t1, 40, push_byte
    li $t2, 93         # expect ]
    beq $t1, 91, push_byte
    beq $t0, $sp, invalid
    addiu $t0, $t0, -1
    lbu $t2, 0($t0)
    bne $t1, $t2, invalid
    j scan
push_byte:
    sb $t2, 0($t0)
    addiu $t0, $t0, 1
    j scan
finish:
    bne $t0, $sp, invalid
    li $v0, 1
    j cleanup
invalid:
    move $v0, $zero
cleanup:
    addiu $sp, $sp, 128
    jr $ra`,
  }),
  problem({
    id: 10,
    title: 'Best Nonadjacent Sum',
    difficulty: 'Hard',
    topic: 'Recursion',
    description: 'Choose values with the largest possible sum without taking two neighboring positions.\n\n' + arrayInput + '\n\nPrint the largest sum. You may choose nothing for a sum of 0, so an all-negative list gives 0.\n\nUse recursion to compare two choices for the last value. If you skip it, solve for the remaining list. If you take it, add it to the best sum after removing both it and its left neighbor, if any.',
    constraints: ['1 ≤ n ≤ 12', arrayLimits[1]],
    examples: [
      sequence([6, 10, 6], 12, 'Taking 10 rules out both 6s. Skipping 10 lets you take both for 6 + 6 = 12, which is larger.'),
      sequence([4, -3, 2, 8, 1], 12, 'Taking 8 rules out 2 and 1 but leaves 4 available, giving 4 + 8 = 12. Skipping 8 gives at most 4 + 2 + 1 = 7.'),
    ],
    tests: [sequence([-4, -7, -1], 0), sequence([8], 8), sequence([2, 7, 9, 3, 1], 12), sequence([5, 6], 6), sequence(Array(12).fill(10000), 60000)],
    hints: [
      'If you take the last value, which position must you skip? If you leave it out, which prefix remains?',
      'In C, return 0 when n ≤ 0. Compare solve(a, n - 1) with a[n - 1] + solve(a, n - 2).',
      'In MIPS, save $ra, the array address and n in the frame. Store the first result there too, since another jal will overwrite $v0.',
    ],
    io: arrayIO,
    task: 'Find the best sum for the first n entries.',
    c: `    if (n <= 0) return 0;
    int skip = solve(a, n - 1);
    int take = a[n - 1] + solve(a, n - 2);
    return take > skip ? take : skip;`,
    mips: `    blez $a1, empty_prefix
    addiu $sp, $sp, -16
    sw $ra, 12($sp)
    sw $a0, 8($sp)
    sw $a1, 4($sp)

    addiu $a1, $a1, -1
    jal solve
    sw $v0, 0($sp)     # skip

    lw $a0, 8($sp)
    lw $a1, 4($sp)
    addiu $a1, $a1, -2
    jal solve
    lw $t0, 4($sp)
    lw $t1, 8($sp)
    sll $t0, $t0, 2
    addu $t1, $t1, $t0
    lw $t2, -4($t1)    # a[n - 1]
    addu $v0, $v0, $t2 # take
    lw $t3, 0($sp)
    bge $v0, $t3, done
    move $v0, $t3
done:
    lw $ra, 12($sp)
    addiu $sp, $sp, 16
    jr $ra
empty_prefix:
    move $v0, $zero
    jr $ra`,
  }),
];
