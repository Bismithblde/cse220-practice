# Writing short CSE 220 coding questions

A useful prompt tells you what your code receives, what it must change, and what the grader checks. For a supplied function, start with its arguments and return value. For a full program, start with the input and expected output.

## Six LeetCode statements worth studying

I read the English statements and examples in the Doocs archive. Each row links to the original problem and the text I reviewed.

| Problem | Writing choice | Application to CSE 220 |
| --- | --- | --- |
| [26. Remove Duplicates from Sorted Array](https://leetcode.com/problems/remove-duplicates-from-sorted-array/) · [text](https://github.com/doocs/leetcode/blob/main/solution/0000-0099/0026.Remove%20Duplicates%20from%20Sorted%20Array/README_EN.md) | The example shows the return value alongside the changed array. | Show both for compact. Its input can be unsorted, so a repeated value can survive later in the array. |
| [27. Remove Element](https://leetcode.com/problems/remove-element/) · [text](https://github.com/doocs/leetcode/blob/main/solution/0000-0099/0027.Remove%20Element/README_EN.md) | The judge checks only a prefix. The statement explicitly says whether reordering is allowed. | Say where the kept values go, whether their order matters, and which slots the grader ignores. |
| [283. Move Zeroes](https://leetcode.com/problems/move-zeroes/) · [text](https://github.com/doocs/leetcode/blob/main/solution/0200-0299/0283.Move%20Zeroes/README_EN.md) | A before-and-after pair shows the effect of preserving order. Every output position matters here. | Use a complete result for array swaps and sorting. Reserve underscores for genuinely ignored positions. |
| [20. Valid Parentheses](https://leetcode.com/problems/valid-parentheses/) · [text](https://github.com/doocs/leetcode/blob/main/solution/0000-0099/0020.Valid%20Parentheses/README_EN.md) | Small examples distinguish matching types from correct nesting. | Pair a nested input with a crossed one. Keep the CSE 220 alphabet and integer return values. |
| [121. Best Time to Buy and Sell Stock](https://leetcode.com/problems/best-time-to-buy-and-sell-stock/) · [text](https://github.com/doocs/leetcode/blob/main/solution/0100-0199/0121.Best%20Time%20to%20Buy%20and%20Sell%20Stock/README_EN.md) | The no-profit case has an explicit numeric answer. | State the empty choice for nonadjacent sums and the no-match result for balance indices. |
| [150. Evaluate Reverse Polish Notation](https://leetcode.com/problems/evaluate-reverse-polish-notation/) · [text](https://github.com/doocs/leetcode/blob/main/solution/0100-0199/0150.Evaluate%20Reverse%20Polish%20Notation/README_EN.md) | An arithmetic expression makes operand order visible. | Show subtraction using our numeric operator tokens. Define ERROR because our inputs may be malformed. |

## Worked rewrite

### Compact Valid Readings

Keep readings from 0 through 100 in their original order. Then replace each group of adjacent duplicates with one copy.

Write the result into the first k slots of a and return k. The remaining slots are ignored.

| Input | Array after compact | Return |
| --- | --- | --- |
| [4, -1, 4, 6, 4] | [4, 6, 4, _, _] | 3 |
| [101, -5] | [_, _] | 0 |

Removing −1 brings the first two 4s together. The final 4 survives because 6 separates it from the others. An underscore means any value is acceptable there.

The starter prints the length and kept values. For the first row, its output is `3 4 6 4`. The function itself returns only `3`.

## Editing checklist

1. Read the starter first. Use the actual names of arguments, buffers and result registers.
2. Put one decision per sentence. Give error rules in the order they apply.
3. Pick a small example that distinguishes two plausible readings.
4. Keep required algorithms and memory limits visible. Save optional strategies for hints.
5. Check the prompt against the reference code and tests, especially empty inputs, ties, invalid data and output formatting.
