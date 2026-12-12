export default [
  {
    lang: 'c',
    title: 'Structs, linked lists and ownership',
    body: `typedef struct Node { int value; struct Node *next; } Node;
For an object use node.value. For a pointer use p->value, equivalent to (*p).value. Struct assignment copies pointer values, so both copies may refer to the same allocation.
A pointer to the incoming link lets you update the head and interior nodes in the same loop.
Node **link = &head;
while (*link && (*link)->value != key) link = &(*link)->next;
if (*link) {
    Node *old = *link;
    *link = old->next;
    free(old);
}
Only free nodes you own. Read the successor before releasing the node.`
  },
  {
    lang: 'mips',
    title: 'Floating-point registers and conversions',
    body: `mtc1 $t0, $f0 copies the integer bits. cvt.s.w $f0, $f0 converts the signed word to a single-precision number.
lwc1 and swc1 move a word between memory and a floating-point register.
add.s, sub.s, mul.s and div.s take a destination and two source registers.
c.lt.s $f0, $f2 tests whether the first value is smaller. bc1t label branches on true and bc1f label branches on false.
trunc.w.s $f4, $f0 truncates toward zero. Use mfc1 $t1, $f4 to retrieve the resulting word.`
  },
  {
    lang: 'c',
    title: 'C17 program structure and compilation',
    body: String.raw`Program entry: int main(void) { ... return 0; }
Command-line form: int main(int argc, char *argv[])
Include declarations from standard headers: <stdio.h>, <stdlib.h>, <stdint.h>, <inttypes.h>, <string.h>, <errno.h>, <limits.h>.
Compile as C17, for example: gcc -std=c17 -Wall -Wextra -Wpedantic main.c -o main
Use a prototype before a function is called when its definition comes later: int sum(int a, int b);
Each declaration has a type. Initialize local variables before reading them; an uninitialized automatic object has an indeterminate value.
Return 0 from main for success and a nonzero status for failure. Print only the output the problem requests.`
  },
  {
    lang: 'c',
    title: 'C integer types, conversions, and overflow',
    body: String.raw`Use int for ordinary counts when the range is known. Use int32_t/uint32_t for exact 32-bit values; include <stdint.h>. Use size_t for object sizes and array indices.
Signed integer overflow is undefined behavior in C. Unsigned arithmetic wraps modulo 2^N. Convert to unsigned before relying on bit patterns.
Integer promotions apply to char and short operands. Usual arithmetic conversions can turn a comparison such as signed < unsigned into an unsigned comparison; check operand types.
Use matching format specifiers: %d for int, %u for unsigned int, %ld for long, %zu for size_t. For int32_t, use PRId32 from <inttypes.h> with a format such as "%" PRId32.
Division of signed integers truncates toward zero. Division by zero is undefined; the minimum signed value divided by -1 is also not representable.
Do not assume char is signed. Use unsigned char when treating bytes as values 0..UCHAR_MAX.`
  },
  {
    lang: 'c',
    title: 'C input, output, and parsing',
    body: String.raw`Check every input function before using its output. scanf("%d", &x) returns the number of successful assignments; require 1 for one integer. Pass addresses for scanf conversions: &x, not x.
fgets(buf, sizeof buf, stdin) reads at most capacity-1 characters, keeps a newline if read, and appends '\0'. It returns NULL on failure/EOF. Remove a newline when needed with buf[strcspn(buf, "\n")] = '\0'.
Mixing scanf and fgets: scanf usually leaves the line-ending newline in stdin. Consume the rest of that line before calling fgets, or read all input with fgets and parse it.
For robust integer parsing, use strtol: set errno=0; call strtol(text, &end, 10); reject no digits (end == text), trailing non-whitespace (*end), ERANGE, or values outside the destination type's range.
printf writes formatted output. Match each conversion specifier to the exact promoted argument type. End required output lines with \n. Check printf/fprintf results when output failure matters.
Never use an input string as the printf format: use printf("%s", text). Bound string input to the destination buffer.`
  },
  {
    lang: 'c',
    title: 'C conditions, loops, and boundary cases',
    body: String.raw`C treats zero as false and any nonzero scalar as true. Use == for comparison and = for assignment. && and || short-circuit; & and | are bitwise operations.
for (size_t i = 0; i < n; ++i) visits indices 0 through n-1. It visits none when n is 0. Do not evaluate a[0] unless n > 0.
Use braces for multi-statement branches and loops. In a while loop, ensure each iteration changes a value toward termination; check that loop counters cannot overflow.
Array bounds are not checked by C. A valid index satisfies 0 <= i < length. Avoid forming or dereferencing pointers outside the array object (one-past is permitted only as an end sentinel, not to dereference).
For extrema or reductions, initialize from the first element only after checking n > 0; initializing a maximum to 0 fails when every input is negative.`
  },
  {
    lang: 'c',
    title: 'C arrays, strings, and buffer sizes',
    body: String.raw`A C string is a char array terminated by '\0'. A buffer for at most n visible characters needs at least n+1 bytes. strlen counts characters before the terminator, not the full capacity.
String literals have static storage and must not be modified. Use const char * for a pointer to literal text.
Array indexing is pointer-based: a[i] means *(a+i). For a 2D row-major array with cols columns, element [r][c] is at flattened index r*cols+c.
In most expressions an array converts to a pointer to its first element. sizeof array is the whole array size only in the scope where it is an actual array; sizeof a function parameter gives pointer size.
When passing an array to a function, pass its length or capacity separately: void process(int *a, size_t n). A pointer alone does not encode the array length.
Use fgets for a bounded line. Ensure copied or constructed strings have room for the terminating '\0'; strncpy does not always terminate its destination.`
  },
  {
    lang: 'c',
    title: 'C pointers and pass-by-address',
    body: String.raw`A pointer stores an object's address. &x obtains an address; *p accesses the pointed-to object. Initialize pointers before use and check nullable pointers before dereferencing.
C passes every argument by value. To let a function change a caller's object, pass its address: void set(int *p) { *p = 7; } then set(&x).
Pointer arithmetic advances in elements: p+1 points one object past p, not one byte. Cast only when a well-defined byte-level view is intended; alignment and effective-type rules still apply.
Do not return the address of a non-static local variable. Its lifetime ends when the function returns. A pointer to freed memory is dangling; never dereference or free it again.
For a read-only pointee use const T *p. For a pointer that cannot be redirected use T * const p. These qualifiers constrain different things.
For an array of pointers or a function that must change the caller's pointer, use a pointer-to-pointer such as char **argv or int **out.`
  },
  {
    lang: 'c',
    title: 'C functions, scope, and recursion',
    body: String.raw`A function prototype declares return and parameter types. A definition supplies the body. C has no overloads; choose distinct function names for different signatures.
Arguments are copied into parameters. Return one value with return; use pointer parameters for additional outputs or caller-visible mutation.
Local automatic variables exist only during their block/function call. A static local retains its value between calls; a global has static storage duration. Minimize global state.
Recursion needs a base case that returns without another recursive call and a progress step that moves toward it. Each call has its own automatic locals and consumes stack space.
Check preconditions such as non-null pointers and valid lengths at the function boundary. Document whether a function borrows, modifies, allocates, or frees pointed-to storage.`
  },
  {
    lang: 'c',
    title: 'C dynamic memory: malloc, calloc, realloc, free',
    body: String.raw`malloc(bytes) allocates uninitialized storage and returns NULL on failure. calloc(count, size) allocates and zeroes the bytes. Include <stdlib.h>.
Prefer T *p = malloc(n * sizeof *p); sizeof *p follows the pointed-to type if it changes. Check multiplication overflow before computing count*size, then check p != NULL before use.
realloc may move the allocation. For a positive new size, keep the old pointer until success: T *tmp = realloc(p, new_count * sizeof *p); if (tmp != NULL) p = tmp; else handle failure. Assigning realloc directly to p can lose the original block on failure.
free(p) releases a live allocation; free(NULL) is safe. Free each owned allocation exactly once. A leak is unfreed owned memory; use-after-free and double-free are errors.
Do not read malloc storage before initializing it. calloc zeroes bytes, which is not a portable substitute for every possible typed initialization. Do not use a pointer after its allocation's lifetime ends.`
  },
  {
    lang: 'c',
    title: 'C file input and output',
    body: String.raw`FILE *fp = fopen(path, "r"); returns NULL if opening fails. Common modes: "r" read, "w" create/truncate for writing, "a" append; add "b" for binary mode where needed.
Always check fopen before using the stream and fclose when finished. If fclose returns EOF, a buffered write may have failed.
Read a text line with fgets(line, sizeof line, fp). Loop while it returns non-NULL; after the loop, use ferror(fp) to distinguish an I/O error from ordinary EOF.
For formatted records, require the expected assignment count: if (fscanf(fp, "%d", &x) != 1) handle malformed input or EOF. A failed conversion may leave the offending input unread, so avoid retrying without consuming it.
Use fprintf for formatted output and fputs/fputc for plain text. Check return values if output errors matter. For binary I/O, fread/fwrite return item counts; compare against the requested count.
Keep ownership clear: the stream returned by fopen must be closed once, including on early error paths.`
  },
  {
    lang: 'c',
    title: 'C command-line arguments: argc and argv',
    body: String.raw`Use int main(int argc, char *argv[]). argc is the number of arguments; argv[0] is conventionally the program name. User-supplied arguments are argv[1] through argv[argc-1]. argv[argc] is a null pointer.
Check argc before accessing argv[i]. Each argument is a NUL-terminated string; an argument may contain spaces if the shell passed it as one quoted argument.
Parse numbers with strtol(argv[i], &end, 10), not atoi, when invalid or out-of-range text must be detected. Check that digits were consumed, no unwanted trailing characters remain, errno is not ERANGE, and the result fits the target type.
Example shape: if (argc != 2) { fprintf(stderr, "usage: %s N\\n", argv[0]); return 2; }
Do not modify argv strings unless the program owns writable storage. Treat them as input text.`
  },
  {
    lang: 'c',
    title: 'C bit masks, shifts, and byte extraction',
    body: String.raw`Use unsigned fixed-width types for bit patterns. For a 32-bit value and bit k in 0..31, mask = UINT32_C(1) << k. Ensure the shift count is nonnegative and smaller than the promoted left operand width.
Test bits: (x & mask) != 0. Set: x |= mask. Clear: x &= ~mask. Toggle: x ^= mask.
Extract the low byte: uint32_t b = x & UINT32_C(0xFF). Extract byte j: (x >> (8*j)) & UINT32_C(0xFF), with j in 0..3.
Left- or right-shifting a negative signed value is not portable; signed left shift can be undefined. Right shift of a negative signed value is implementation-defined. Use unsigned for logical shifts.
Do not shift by the type width, such as 32 for uint32_t. Use parentheses: x & (UINT32_C(1) << k). Bitwise operators &, |, ^, ~ are distinct from logical &&, ||, !.`
  },
  {
    lang: 'mips',
    title: 'MIPS registers and calling conventions',
    body: String.raw`MIPS has 32 general-purpose 32-bit registers. $zero ($0) is always 0; writes are discarded. $at is reserved for assembler expansion. $k0-$k1 are reserved for the OS.
$v0-$v1: return values; $a0-$a3: first four arguments; $t0-$t9: caller-saved temporaries; $s0-$s7: callee-saved values; $sp: stack pointer; $fp: frame pointer; $ra: return address; $gp: global pointer. HI and LO are separate special registers.
Use $t registers for short-lived intermediates and $s registers for values that must survive calls. A callee that changes an $s register must restore it. A caller saves any live $t, $a, or $v values that it still needs after a call.
Assembler syntax: mnemonic destination, source1, source2. R-type arithmetic generally has two sources and a destination: add $s0, $s1, $s2.
Initialize every register you depend on. Simulator startup values are not a program guarantee.`
  },
  {
    lang: 'mips',
    title: 'MIPS instruction formats, labels, and directives',
    body: String.raw`Instructions are 32 bits. R-type: opcode[31:26], rs[25:21], rt[20:16], rd[15:11], shamt[10:6], funct[5:0]. R-type opcode is 0; funct selects the operation.
I-type: opcode[31:26], rs[25:21], rt[20:16], immediate[15:0]. J-type: opcode[31:26], target[25:0]. Register fields are 5 bits; immediates are 16 bits.
Common forms: add rd, rs, rt; addi rt, rs, imm; lw rt, offset(rs); sw rt, offset(rs); beq rs, rt, label; j label.
.text holds instructions; .data holds static data; .globl main exports the entry label. .word reserves/initializes words, .byte bytes, .space reserves bytes, .asciiz appends NUL, .ascii does not. .align 2 aligns the next datum to a 4-byte boundary.
Labels name instruction or data addresses. # begins a comment. Pseudoinstructions such as li, la, move, and many relational branches are assembler conveniences and may expand into multiple real instructions; expansion can use $at.
MARS 4.5 is the target in this course. Delayed branching is disabled in the course setup.`
  },
  {
    lang: 'mips',
    title: 'MIPS arithmetic, immediates, and HI/LO',
    body: String.raw`add/sub/addi perform signed arithmetic and can trap on signed overflow. addu/subu/addiu keep the low 32 bits without an overflow trap. Despite its name, addiu sign-extends its 16-bit immediate.
I-type arithmetic immediates are sign-extended. andi/ori/xori instead zero-extend their 16-bit immediate. Load a wider mask into a register with li, then use and/or/xor.
For a 32-bit constant, li is a pseudoinstruction. The assembler may expand it to lui plus ori/addiu. lui places an immediate in the upper 16 bits; ori can fill low bits.
mult rs, rt writes a 64-bit product to HI:LO; mfhi rd and mflo rd copy those halves out. div rs, rt places quotient in LO and remainder in HI; read them with mflo and mfhi before another multiply/divide overwrites them.
Signed div truncates toward zero: -7 / 2 gives quotient -3 and remainder -1. srl shifts in zeros; sra replicates the sign bit. Shift counts are 0..31.`
  },
  {
    lang: 'mips',
    title: 'MIPS comparisons, branches, and control flow',
    body: String.raw`slt rd, rs, rt sets rd to 1 when signed Reg[rs] < Reg[rt], otherwise 0. sltu compares as unsigned. slti/sltiu compare a register with an immediate; check signedness.
beq rs, rt, label branches when values are equal; bne branches when different. Pseudoinstructions include blt, ble, bgt, bge, bltz, bgez, and their zero variants; they can expand to multiple instructions.
For a branch, target address = PC+4 + (sign-extended 16-bit immediate << 2). The encoded immediate is a signed count of 4-byte instruction words from PC+4, not an absolute byte address.
j uses a 26-bit word address combined with the high four bits of PC+4. Use labels so the assembler computes the encoding.
jump unconditionally transfers control. jal calls and records a return address; jr $ra returns. In course MARS settings with delayed branching disabled, control transfers to the next instruction/label without a manually supplied delay-slot instruction.`
  },
  {
    lang: 'mips',
    title: 'MIPS memory, alignment, arrays, and strings',
    body: String.raw`Memory is byte-addressed. lw/sw move 32-bit words at effective address Reg[base] + signExtend(offset); word addresses must be multiples of 4. Halfwords require even alignment; bytes can use any address.
MIPS/MARS data memory is little-endian in the course setup: the least-significant byte is at the lowest address. lb sign-extends a loaded byte; lbu zero-extends. sb stores the low 8 bits. Use lbu for ASCII characters and unsigned bytes.
For a word array, element i is at base + 4*i. For a row-major word matrix with cols columns, [r][c] is at base + 4*(r*cols+c). Check indices in the loop; assembly has no automatic bounds check.
Use la to load a label's address. For a string, increment the byte pointer by 1 and stop at NUL (zero). .asciiz adds that terminator; .ascii does not. A string buffer needs capacity for visible characters plus NUL.
.space counts bytes, not array elements. Align word arrays with .align 2; initialize every element before reading it.`
  },
  {
    lang: 'mips',
    title: 'MARS syscalls for console input and output',
    body: String.raw`Set the service number in $v0, arguments in the documented registers, then execute syscall. Copy a returned $v0 value before loading another service number.
1 print signed integer: $a0=value. 4 print NUL-terminated string: $a0=address. 5 read integer: result in $v0. 8 read string: $a0=buffer address, $a1=total capacity. 9 allocate heap bytes: $a0=size, returned address in $v0. 10 exit. 11 print low byte of $a0 as a character; 10 is newline.
For service 8, capacity includes the terminating NUL, so at most capacity-1 input characters fit. MARS may include the newline when it fits; handle both newline (10) and NUL (0) when scanning.
To fit m visible characters plus a possible newline plus NUL, reserve m+2 bytes. Always reserve enough space and stop string processing at NUL.
Example integer read: li $v0, 5; syscall; move $t0, $v0. Example newline: li $a0, 10; li $v0, 11; syscall.`
  },
  {
    lang: 'mips',
    title: 'MIPS functions, stack frames, and register saving',
    body: String.raw`Put up to four arguments in $a0-$a3 and return one value in $v0. jal function_label saves the return address in $ra; jr $ra returns to it.
The stack grows toward lower addresses. Allocate a frame by subtracting its byte size from $sp; store saved registers at fixed offsets from the new $sp. Restore saved values, then add the same size back before returning.
A leaf function that does not call another function does not need to save its incoming $ra. A non-leaf function must save $ra before its first jal because jal overwrites it.
Save and restore each $s register the callee modifies. The caller preserves any live caller-saved $t, $a, or $v registers across a call. Do not save registers that the convention says your function does not need to preserve.
Typical non-leaf frame shape:
addi $sp, $sp, -8
sw   $s0, 0($sp)
sw   $ra, 4($sp)
... function body; result in $v0 ...
lw   $s0, 0($sp)
lw   $ra, 4($sp)
addi $sp, $sp, 8
jr   $ra
Every return path must restore the frame. Keep stack adjustments and offsets consistent.`
  },
  {
    lang: 'mips',
    title: 'MIPS heap allocation and runtime memory',
    body: String.raw`MARS syscall 9 (sbrk) requests a byte count in $a0 and returns the allocated address in $v0. Save that address before another syscall changes $v0.
For n words, request 4*n bytes and address element i at base+4*i. For bytes, use base+i. Ensure the size calculation fits and align multi-byte data before lw/sw.
The stack holds call frames and grows down as $sp decreases. The heap is separate dynamically allocated storage and generally grows upward. Do not confuse a value with its address: la loads an address; lw loads the word stored there.
Track allocation size and initialize every requested element before reading. sbrk has no matching free service in the basic MARS syscall set used for these exercises.`
  },
  {
    lang: 'mips',
    title: 'MIPS single-cycle datapath and control signals',
    body: String.raw`A single-cycle CPU completes fetch, decode/register read, execute, memory access, and write-back within one clock cycle. Every instruction uses the same cycle time, set by the longest critical path.
lw rt, imm(rs): Reg[rt] = Mem[Reg[rs] + SignImm]. sw rt, imm(rs): Mem[Reg[rs] + SignImm] = Reg[rt]. R-type: Reg[rd] = ALU(Reg[rs], Reg[rt]). addi rt, rs, imm: Reg[rt] = Reg[rs] + SignImm. beq compares two registers and may select the branch target; j selects the jump target.
Key muxes: RegDst selects rt vs rd as write destination; ALUSrc selects register rt vs extended immediate; MemtoReg selects ALU vs memory data for register write-back. RegWrite enables register write; MemWrite enables data-memory write; Branch/Jump select next PC.
Typical control rows (RegDst, ALUSrc, MemtoReg, RegWrite, MemWrite, Branch, ALUOp, Jump):
R-type: 1,0,0,1,0,0,10,0
lw: 0,1,1,1,0,0,00,0
sw: X,1,X,0,1,0,00,0
beq: X,0,X,0,0,1,01,0
addi: 0,1,0,1,0,0,00,0
j: X,X,X,0,0,X,XX,1
X means don't-care because that mux/output is unused for the instruction. ALUOp 00 selects add, 01 subtract/compare for beq, 10 uses the R-type funct field.
The lw critical path goes through instruction fetch, register read, address ALU, data memory, and the write-back mux. PC normally advances by 4.`
  },
  {
    lang: 'mips',
    title: 'MIPS instruction encoding and address calculations',
    body: String.raw`R-type fields: opcode=0, rs, rt, rd, shamt, funct. For add rd,rs,rt the ALU reads rs/rt and writes rd. Shift instructions use shamt; variable shifts read the shift count from a register.
I-type fields: opcode, rs, rt, 16-bit immediate. lw/sw and addi use a sign-extended immediate. andi/ori/xori zero-extend it. Register numbers are encoded in 5-bit fields.
Branch immediate = (target - (PC+4))/4. It is signed and must fit 16 bits; instruction addresses and branch targets are word-aligned.
J-type stores the 26-bit word target. Reconstruct the address as {PC+4[31:28], target[25:0], 2'b00}; the low two address bits are zero.
To trace an instruction, decode opcode first, identify registers and immediate extension, calculate the effective or next PC address, then determine which register or memory location is written. Pseudoinstructions must be expanded before counting actual machine instructions or addresses.`
  },
  {
    lang: 'mips',
    title: 'MIPS pipeline stages, hazards, forwarding, and stalls',
    body: String.raw`Classic five stages: IF fetch instruction; ID decode/read registers; EX ALU or effective-address work; MEM data-memory access; WB write result to register file.
A pipeline overlaps different instructions across stages. Ideal steady-state throughput is about one instruction per cycle after filling the pipeline; each instruction still passes through all stages. Real speedup is limited by stage imbalance, pipeline overhead, and hazards.
RAW (read-after-write) is a true data dependency: a later instruction reads a register an earlier one writes. Forwarding/bypassing sends a computed value directly to a later stage instead of waiting for register write-back.
Load-use hazard: lw data arrives after the load's memory stage, so an immediately dependent instruction commonly needs one bubble even with forwarding. Without forwarding, stall until the producer writes back; exact cycles depend on register-file timing and the stated datapath.
Stalling holds younger instructions/PC and inserts a bubble. A structural hazard is a resource conflict. A control hazard comes from a branch or jump changing the PC.
With predict-not-taken, a taken branch makes fetched fall-through instructions wrong-path work; flush them when the branch resolves. Branch penalty depends on the resolution stage and whether a comparator/forwarding path exists.
RAR is not a write-read dependency. In a simple in-order five-stage pipeline, WAR is avoided because register reads occur before later writes in program order. Identify source/destination registers first, then draw stage timing and only add forwarding or stalls supported by the given hardware.`
  },
];
