# CSE 220 coding quick reference

Submit a whole program. Read from standard input, print only the requested output, and end output lines with `\n`. Give each input integer its own line and each input string its own line. The judge ignores final whitespace.

## C17

- Check that `scanf("%d", &x)` returns `1` before using `x`. Use `fgets(buf, sizeof buf, stdin)` for strings that may contain spaces. Check its return value and remove the trailing `\n` when the problem asks for the characters on the line. If you switch from `scanf` to `fgets`, consume the remainder of the numeric line first.
- A buffer with room for `n` characters needs at least `n + 1` bytes for the string and its `\0`. Inside a function taking a pointer, pass capacity separately. `sizeof` on that pointer gives its own size in bytes.
- Use `uint32_t` for 32-bit masks and logical right shifts. For a bit index `k` in `0..31`, `UINT32_C(1) << k` builds a mask. `x & mask` tests, `x | mask` sets, `x & ~mask` clears, and `x ^ mask` toggles. Use a wider type when a signed result can exceed its range.
- Walk arrays with `0 <= i < n`. Handle `n == 0` before reading `a[0]`. For a flattened row-major array, `a[r * cols + c]` is the element at row `r`, column `c`.

## MIPS in MARS 4.5

Start with `.text`, `.globl main`, and `main:`. Delayed branching is disabled. `jal` saves the address of the next instruction in `$ra`, and `jr $ra` returns to it. Pseudo-instructions such as `li`, `la`, and `move` are available and may expand to multiple instructions.

| Service in `$v0` | Meaning | Arguments or result |
| --- | --- | --- |
| `1` | Print signed integer | `$a0` holds the value |
| `4` | Print string | `$a0` points to a NUL-terminated string |
| `5` | Read signed decimal integer | Reads an entire line and returns the value in `$v0` |
| `8` | Read string | `$a0` points to the buffer and `$a1` holds its total capacity |
| `9` | Allocate heap storage | `$a0` holds the byte count and `$v0` receives the address |
| `10` | Exit | No arguments |
| `11` | Print character | Low byte of `$a0`. Use `10` for a newline |

- Copy results out of `$v0` before setting up another syscall. For service `8`, a buffer of `n` bytes holds up to `n - 1` input characters. MARS appends a newline if it fits before the NUL, so your string loop may need to handle both `10` and `0`. To allow `m` characters plus the newline and NUL, reserve `m + 2` bytes.
- `la` gets an address. `lw` loads a 32-bit word from an address. A word array uses byte offset `4 * i` and needs 4-byte alignment. Use `.align 2` before a word buffer reserved with `.space`. Row-major word arrays use byte offset `4 * (r * cols + c)`.
- MARS is little-endian. Use `lbu` to load a byte as `0..255`. `lb` sign-extends, so byte `0xFF` becomes `-1`. `.asciiz` adds a NUL terminator, and `sb` stores only the low byte of a register.
- `srl` shifts in zeros and `sra` copies the sign bit. `andi`, `ori`, and `xori` zero-extend their 16-bit immediate. To use a wider mask, load it with `li` and use the register form. `add` and `addi` trap on signed overflow. `addu` and `addiu` keep the low 32 bits without trapping. `addiu` still sign-extends its immediate.
- For two-operand `div`, read the quotient with `mflo` and the remainder with `mfhi` before another multiply or divide overwrites them. Signed division truncates toward zero, so `-7 / 2` gives quotient `-3` and remainder `-1`. `sra` by one gives `-4` for `-7`.
- Pass the first four arguments in `$a0` through `$a3` and return a single value in `$v0`. Save live `$t` registers on the caller side and restore any `$s` registers you modify on the callee side. A function that makes another call must preserve its incoming `$ra` across `jal`. Restore `$sp` before returning.

## Example in both languages

Read one signed 32-bit integer and count the set bits in its low byte. Input `-2` prints `7` because its low byte is `0xFE`. Input `256` prints `0`.

```c
#include <inttypes.h>
#include <stdint.h>
#include <stdio.h>

int main(void) {
    int32_t value;
    if (scanf("%" SCNd32, &value) != 1) {
        return 1;
    }

    uint32_t bits = (uint32_t)value & UINT32_C(0xFF);
    int count = 0;
    while (bits != 0) {
        count += (int)(bits & UINT32_C(1));
        bits >>= 1;
    }
    printf("%d\n", count);
    return 0;
}
```

```asm
.text
.globl main
main:
    li   $v0, 5
    syscall
    andi $t0, $v0, 0xFF  # low byte
    li   $a0, 0          # running count and print argument

count_bits:
    beq  $t0, $zero, print_count
    andi $t1, $t0, 1
    addu $a0, $a0, $t1
    srl  $t0, $t0, 1
    j    count_bits

print_count:
    li   $v0, 1
    syscall
    li   $a0, 10
    li   $v0, 11
    syscall
    li   $v0, 10
    syscall
```
