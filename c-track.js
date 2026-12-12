function sample(input, output, explanation) {
  return { input: input + '\n', output: output + '\n', ...(explanation && { explanation }) };
}

// Keep the driver identical in both versions of a question.
function exercise({ before, task, body, after, ...problem }) {
  const program = code => ({ c: '#include <stdio.h>\n' + before + '\n' + code + '\n}\n' + after });
  return { ...problem, starter: program('    // TODO: ' + task), solution: program(body) };
}

const readings = String.raw`
    int n, a[64];
    if (scanf("%d", &n) != 1 || n < 0 || n > 64) return 1;
    for (int i = 0; i < n; ++i)
        if (scanf("%d", &a[i]) != 1) return 1;`;

const printValues = String.raw`
static void print_values(const int *a, int n) {
    printf("%d", n);
    for (int i = 0; i < n; ++i) printf(" %d", a[i]);
    putchar('\n');
}
`;

const jobs = String.raw`#include <stdlib.h>

typedef struct Job {
    int id, deadline;
    struct Job *next;
} Job;

static void destroy(Job *job) {
    while (job) {
        Job *next = job->next;
        free(job);
        job = next;
    }
}

static void expire(Job **head, int now) {`;

export default [
  exercise({
    id: 20,
    title: 'Find the Coldest Span',
    topic: 'Pointers',
    difficulty: 'Easy',
    description: 'Read n followed by n temperatures. Implement bounds to find the first and last positions of the lowest temperature. Store pointers to those elements through the two output parameters. The driver prints the minimum and both zero-based indices, separated by spaces. The readings between them may be warmer.',
    constraints: ['1 ≤ n ≤ 64. Temperatures are integers from −100 to 100.', 'Scan once. Leave the array unchanged.'],
    hints: [
      'A new minimum invalidates both positions. A tie changes only the last one.',
      'In C, assigning to first just moves a local pointer. Assign to *first to update the caller.',
      'Initialize both results to a. Compare each later *p with **first and save p itself when updating a position.',
    ],
    before: `
static void bounds(const int *a, int n, const int **first, const int **last) {`,
    task: 'Save both addresses.\n    *first = *last = a;',
    body: `    *first = *last = a;
    for (const int *p = a + 1; p < a + n; ++p) {
        if (*p < **first) *first = *last = p;
        else if (*p == **first) *last = p;
    }`,
    after: String.raw`
int main(void) {${readings}
    if (!n) return 1;
    const int *first, *last;
    bounds(a, n, &first, &last);
    printf("%d %td %td\n", *first, first - a, last - a);
    return 0;
}
`,
    examples: [
      sample('6\n4 -2 0 5 -2 3', '-2 1 4', 'The two readings of −2 are three positions apart.'),
      sample('3\n9 8 7', '7 2 2'),
    ],
    tests: [
      sample('1\n100', '100 0 0'),
      sample('4\n6 6 6 6', '6 0 3'),
      sample('5\n0 0 -1 -1 -2', '-2 4 4'),
      sample('3\n-100 0 -100', '-100 0 2'),
    ],
  }),
  exercise({
    id: 21,
    title: 'Compact Valid Readings',
    topic: 'Arrays',
    difficulty: 'Easy',
    description: 'Read n followed by n readings. Discard values outside 0 through 100 inclusive, then collapse each run of equal surviving values to one copy. Do both steps in place and return the new length. Print that length followed by the retained readings in order, separated by spaces.',
    constraints: ['0 ≤ n ≤ 64. Values range from −999 to 999.', 'Use one pass and constant extra space.'],
    hints: [
      'A discarded reading cannot break a run. Compare with the last value you kept.',
      'Keep a write index that also counts how many readings survived.',
      'Test used == 0 before accessing a[used - 1]. For a new valid value, assign a[used++] = a[i].',
    ],
    before: printValues + '\nstatic int compact(int *a, int n) {',
    task: 'Compact the prefix and return its length.\n    return 0;',
    body: `    int used = 0;
    for (int i = 0; i < n; ++i) {
        if (a[i] < 0 || a[i] > 100) continue;
        if (!used || a[i] != a[used - 1]) a[used++] = a[i];
    }
    return used;`,
    after: `
int main(void) {${readings}
    print_values(a, compact(a, n));
    return 0;
}
`,
    examples: [
      sample('7\n4 -1 4 6 6 101 4', '3 4 6 4', 'Removing −1 joins the first two 4s. The final 4 starts a new run.'),
      sample('2\n101 -5', '0'),
    ],
    tests: [
      sample('0', '0'),
      sample('6\n-1 0 100 101 100 0', '3 0 100 0'),
      sample('4\n8 8 8 8', '1 8'),
      sample('5\n1 2 3 4 5', '5 1 2 3 4 5'),
    ],
  }),
  exercise({
    id: 22,
    title: 'Fit a Display Label',
    topic: 'Strings',
    difficulty: 'Medium',
    description: 'Read a byte capacity on the first line and a label on the second. Remove leading and trailing spaces and replace each internal run of spaces with a single hyphen. Return the full transformed length even when the destination is too small. Print that length, a space and the longest prefix that fits in square brackets. Capacity includes the terminating null byte.',
    constraints: ['1 ≤ capacity ≤ 32. The label contains 0 to 80 printable ASCII characters.', 'Only the ordinary space is a separator. Preserve punctuation and case.'],
    hints: [
      'Delay a separator until you see the next nonspace character. This also handles trailing spaces.',
      'Count every transformed byte, even after you stop copying. The LF read by fgets is outside the label.',
      'Write at index len only if len < cap - 1, then increment len. Terminate at the smaller of len and cap - 1.',
    ],
    before: String.raw`#include <string.h>

static size_t fit(char *dst, size_t cap, const char *src) {`,
    task: "Build a terminated prefix and count the full label.\n    dst[0] = '\\0';\n    return 0;",
    body: String.raw`    size_t len = 0;
    int gap = 0;
    for (; *src; ++src) {
        if (*src == ' ') {
            gap = len != 0;
            continue;
        }
        if (gap) {
            if (len < cap - 1) dst[len] = '-';
            ++len;
            gap = 0;
        }
        if (len < cap - 1) dst[len] = *src;
        ++len;
    }
    dst[len < cap ? len : cap - 1] = '\0';
    return len;`,
    after: String.raw`
int main(void) {
    size_t cap;
    char line[82], dst[32];
    if (scanf("%zu", &cap) != 1 || cap < 1 || cap > sizeof dst) return 1;
    if (getchar() != '\n' || !fgets(line, sizeof line, stdin)) return 1;
    line[strcspn(line, "\n")] = '\0';
    size_t length = fit(dst, cap, line);
    printf("%zu [%s]\n", length, dst);
    return 0;
}
`,
    examples: [
      sample('5\n  Red   Fox ', '7 [Red-]', 'Red-Fox needs eight bytes including the terminator. Four visible bytes fit.'),
      sample('6\na  b c', '5 [a-b-c]'),
    ],
    tests: [
      sample('1\nA B', '3 []'),
      sample('9\n', '0 []'),
      sample('4\n    ', '0 []'),
      sample('7\n %  - X  ', '5 [%---X]'),
      sample('32\n' + 'a'.repeat(80), '80 [' + 'a'.repeat(31) + ']'),
    ],
  }),
  exercise({
    id: 23,
    title: 'Decode a Sensor Grid',
    topic: 'Data Representation',
    difficulty: 'Medium',
    description: 'Read rows and columns, then one decimal byte per cell in row-major order. Bit 7 marks a valid measurement. Bits 6 through 0 hold a signed seven-bit two’s complement reading. For each column from left to right, print the sum of its valid readings on a separate line. Print EMPTY for a column with no valid readings.',
    constraints: ['1 ≤ rows, columns ≤ 8. Bytes range from 0 to 255.', 'Use the flat buffer supplied by main.'],
    hints: [
      'In a rectangular grid, how far apart are two cells in the same column?',
      'Index row * cols + col. Skip bytes with bit 7 clear and track whether any valid byte remains.',
      'Mask with 127. If the result is at least 64, subtract 128 in an int before adding it to the sum.',
    ],
    before: `
static void report(const unsigned char *grid, int rows, int cols) {`,
    task: 'Decode valid bytes and print each column result.',
    body: `    for (int col = 0; col < cols; ++col) {
        int sum = 0, seen = 0;
        for (int row = 0; row < rows; ++row) {
            int byte = grid[row * cols + col];
            if (!(byte & 128)) continue;
            int value = byte & 127;
            sum += value >= 64 ? value - 128 : value;
            seen = 1;
        }
        if (seen) printf("%d\\n", sum);
        else puts("EMPTY");
    }`,
    after: `
int main(void) {
    int rows, cols;
    unsigned char grid[64];
    if (scanf("%d%d", &rows, &cols) != 2) return 1;
    if (rows < 1 || rows > 8 || cols < 1 || cols > 8) return 1;
    for (int i = 0; i < rows * cols; ++i)
        if (scanf("%hhu", &grid[i]) != 1) return 1;
    report(grid, rows, cols);
    return 0;
}
`,
    examples: [
      sample('2 3\n129 127 192\n255 0 191', '0\nEMPTY\n-1', 'The first column adds 1 and −1. The third adds −64 and 63.'),
      sample('1 2\n128 64', '0\nEMPTY'),
    ],
    tests: [
      sample('3 1\n192 192 192', '-192'),
      sample('1 1\n255', '-1'),
      sample('3 2\n0 190\n128 129\n1 130', '0\n65'),
      sample('2 2\n0 1 126 127', 'EMPTY\nEMPTY'),
    ],
  }),
  exercise({
    id: 24,
    title: 'Grow a Sample Log',
    topic: 'Dynamic Allocation',
    difficulty: 'Medium',
    description: 'Read integers until EOF. Append each nonzero sample to a heap array. A zero undoes the latest remaining sample, if any. Start with a null pointer and zero capacity. Allocate two slots on the first append and double capacity whenever full. Never shrink. Print peak capacity, final count and remaining samples in insertion order on one line separated by spaces.',
    constraints: ['At most 256 integers from −999 to 999. Input may contain only whitespace.', 'Use realloc. Free the array on every exit. Assume enough memory for judged inputs.'],
    hints: [
      'Keep the number of live entries separate from the allocated slot count. Undo changes only the former.',
      'In C, realloc(NULL, bytes) can make the first allocation. Multiply the slot count by sizeof *data.',
      'Save realloc’s result in a temporary pointer. If it is null, the old array still belongs to you. Otherwise replace data before appending.',
    ],
    before: '#include <stdlib.h>\n' + printValues + `
int main(void) {
    int *data = NULL;
    int count = 0, capacity = 0;`,
    task: 'Process appends and undos until EOF.\n    printf("%d ", capacity);\n    print_values(data, count);\n    free(data);\n    return 0;',
    body: `    int value;
    while (scanf("%d", &value) == 1) {
        if (!value) {
            if (count) --count;
            continue;
        }
        if (count == capacity) {
            int next = capacity ? 2 * capacity : 2;
            int *grown = realloc(data, next * sizeof *data);
            if (!grown) {
                free(data);
                return 1;
            }
            data = grown;
            capacity = next;
        }
        data[count++] = value;
    }
    printf("%d ", capacity);
    print_values(data, count);
    free(data);
    return 0;`,
    after: '',
    examples: [
      sample('5 7 9 0 -2', '4 3 5 7 -2', 'Appending 9 grows the log to four slots. Undo leaves that space available for −2.'),
      sample('0 1 0 0', '2 0'),
    ],
    tests: [
      sample('', '0 0'),
      sample('0 0 0', '0 0'),
      sample('7 8 0 3', '2 2 7 3'),
      sample('1 2 3\n4 5 0 0 0', '8 2 1 2'),
      sample('1 2 3 4 5 6 7 8 9', '16 9 1 2 3 4 5 6 7 8 9'),
    ],
  }),
  exercise({
    id: 25,
    title: 'Remove Expired Jobs',
    topic: 'Linked Lists',
    difficulty: 'Medium',
    description: 'Read the current time and n, then n job ID and deadline pairs in queue order. The driver builds a singly linked list. Remove and free every job whose deadline is at or before the current time. Preserve the remaining nodes in order. Print their IDs separated by spaces, or EMPTY if none remain.',
    constraints: ['0 ≤ n ≤ 64. All IDs and times are integers from 0 to 999.', 'Use one pass, constant extra space and no new nodes in expire.'],
    hints: [
      'The first several jobs may all expire. Your function must change the caller’s head.',
      'Track a pointer to the link that reaches the current node. Initially this is the address of the head.',
      'On deletion, store the successor in *link before freeing the node. Advance link to &node->next only when keeping a node.',
    ],
    before: jobs,
    task: 'Unlink and free expired jobs, including any at the head.',
    body: `    Job **link = head;
    while (*link) {
        Job *node = *link;
        if (node->deadline <= now) {
            *link = node->next;
            free(node);
        } else {
            link = &node->next;
        }
    }`,
    after: String.raw`
int main(void) {
    int now, n;
    if (scanf("%d%d", &now, &n) != 2) return 1;
    Job *head = NULL, **tail = &head;
    for (int i = 0; i < n; ++i) {
        Job *job = malloc(sizeof *job);
        if (!job || scanf("%d%d", &job->id, &job->deadline) != 2) {
            free(job);
            destroy(head);
            return 1;
        }
        job->next = NULL;
        *tail = job;
        tail = &job->next;
    }
    expire(&head, now);
    if (!head) puts("EMPTY");
    for (Job *p = head; p; p = p->next)
        printf("%d%c", p->id, p->next ? ' ' : '\n');
    destroy(head);
    return 0;
}
`,
    examples: [
      sample('5 4\n7 5\n8 9\n3 2\n1 6', '8 1', 'Job 7 expires exactly at time 5. Job 3 has already expired.'),
      sample('9 2\n1 0\n2 9', 'EMPTY'),
    ],
    tests: [
      sample('1 0', 'EMPTY'),
      sample('2 3\n8 1\n9 2\n0 4', '0'),
      sample('4 4\n2 9\n3 3\n4 1\n5 4', '2'),
      sample('0 3\n7 1\n7 1\n2 1', '7 7 2'),
    ],
  }),
  exercise({
    id: 26,
    title: 'Expand a Packed Message',
    topic: 'String Parsing',
    difficulty: 'Hard',
    exam: true,
    description: 'Read one line containing zero or more groups. Each group is a decimal count from 1 to 99 without leading zeros followed by one ASCII letter. Repeat each letter by its count, preserving case. Print the expanded text in square brackets.\n\nPrint INVALID for any syntax error, even after a group that would exceed the output limit. For well-formed input expanding to more than 64 characters, print TOO LONG. Never print a partial result.',
    constraints: ['The line contains 0 to 120 printable ASCII characters. Spaces are invalid.', 'Use a 65-byte output buffer. Avoid integer overflow even on long digit sequences.'],
    hints: [
      'Separate syntax from capacity. You can stop writing when full, but still need to parse the rest.',
      'Require a first digit from 1 through 9, take at most one more digit, then require a letter. A third digit fails the letter test.',
      'Keep used at most 64. If count exceeds 64 - used, set a sticky overflow flag. Otherwise copy only while that flag is clear.',
      'Return immediately for bad syntax. Decide between TOO LONG and the terminated string only at the end.',
    ],
    before: String.raw`#include <string.h>
#include <ctype.h>

static void expand(const char *p) {`,
    task: 'Validate all groups and print exactly one result.',
    body: String.raw`    char out[65];
    size_t used = 0;
    int overflow = 0;
    while (*p) {
        if (*p < '1' || *p > '9') {
            puts("INVALID");
            return;
        }
        size_t count = *p++ - '0';
        if (isdigit((unsigned char)*p)) count = count * 10 + (*p++ - '0');
        if (!isalpha((unsigned char)*p)) {
            puts("INVALID");
            return;
        }
        if (count > 64 - used) overflow = 1;
        if (!overflow) {
            memset(out + used, *p, count);
            used += count;
        }
        ++p;
    }
    if (overflow) puts("TOO LONG");
    else {
        out[used] = '\0';
        printf("[%s]\n", out);
    }`,
    after: String.raw`
int main(void) {
    char line[122];
    if (!fgets(line, sizeof line, stdin)) return 1;
    line[strcspn(line, "\n")] = '\0';
    expand(line);
    return 0;
}
`,
    examples: [
      sample('2A3b1Z', '[AAbbbZ]'),
      sample('65x2', 'INVALID', 'The missing letter after 2 takes precedence over the size error.'),
    ],
    tests: [
      sample('', '[]'),
      sample('63a1B', '[' + 'a'.repeat(63) + 'B]'),
      sample('60x5z', 'TOO LONG'),
      sample('1a01b', 'INVALID'),
      sample('9'.repeat(119) + 'A', 'INVALID'),
    ],
  }),
  exercise({
    id: 27,
    title: 'Reconcile a Parts List',
    topic: 'Linked Lists',
    difficulty: 'Hard',
    exam: true,
    description: 'Read n, then n updates. Each update gives a part name and a signed quantity change. Maintain a singly linked list sorted by case-sensitive strcmp order, with one node per name and an initial quantity of zero for absent names.\n\nApply each change immediately. Insert a new node for a positive balance, update an existing balance, or unlink and free a node when its balance reaches zero. If a change would make the balance negative, reject that change alone and count it.\n\nPrint the rejection count on its own line, followed by one line per remaining part in sorted order with its name, a space and its quantity. An empty list produces only the count.',
    constraints: ['0 ≤ n ≤ 200. Names contain 1 to 12 ASCII letters. Changes range from −1000 to 1000.', 'Copy each name into its node. The input buffer is reused. Free all nodes before exiting. Assume allocations succeed on judged inputs.'],
    hints: [
      'A later delivery cannot cancel an earlier rejection. Work through the updates in input order.',
      'Walk a Part ** until the link is null or its node compares greater than or equal to the incoming name. strcmp can return any negative value.',
      'Compute the tentative balance using zero for a missing name. Reject negatives without changing any link. A zero change to a missing name does nothing.',
      'For insertion, point the new node at *link before assigning *link. For removal, save the old node, bypass it, then free it.',
    ],
    before: String.raw`#include <stdlib.h>
#include <string.h>

typedef struct Part {
    char name[13];
    int qty;
    struct Part *next;
} Part;

// Return 1 for accepted, 0 for rejected, -1 for allocation failure.
static int apply(Part **link, const char *name, int delta) {`,
    task: 'Locate the sorted position and apply one change.\n    return 0;',
    body: `    while (*link && strcmp((*link)->name, name) < 0)
        link = &(*link)->next;

    Part *p = *link;
    int found = p && strcmp(p->name, name) == 0;
    int qty = (found ? p->qty : 0) + delta;
    if (qty < 0) return 0;
    if (found && qty == 0) {
        *link = p->next;
        free(p);
    } else if (found) {
        p->qty = qty;
    } else if (qty > 0) {
        Part *fresh = malloc(sizeof *fresh);
        if (!fresh) return -1;
        strcpy(fresh->name, name);
        fresh->qty = qty;
        fresh->next = p;
        *link = fresh;
    }
    return 1;`,
    after: String.raw`
int main(void) {
    int n, delta, rejected = 0, failed = 0;
    char name[13];
    Part *head = NULL;
    if (scanf("%d", &n) != 1) return 1;
    for (int i = 0; i < n; ++i) {
        if (scanf("%12s%d", name, &delta) != 2) {
            failed = 1;
            break;
        }
        int status = apply(&head, name, delta);
        if (status < 0) {
            failed = 1;
            break;
        }
        if (!status) ++rejected;
    }
    if (!failed) printf("%d\n", rejected);
    while (head) {
        Part *next = head->next;
        if (!failed) printf("%s %d\n", head->name, head->qty);
        free(head);
        head = next;
    }
    return failed;
}
`,
    examples: [
      sample('6\nNut 3\nBolt 2\nNut -4\nNut -1\nBolt -2\nAxle 5', '1\nAxle 5\nNut 2', 'Reject the withdrawal of four nuts. The next withdrawal leaves two. Both bolts are removed.'),
      sample('3\nPin -1\nPin 2\nPin -2', '1'),
    ],
    tests: [
      sample('0', '0'),
      sample('4\nA 0\nZ -2\nA -1\nZ 0', '2'),
      sample('5\na 2\nAA 3\nA 1\nAa 4\nA 2', '0\nA 3\nAA 3\nAa 4\na 2'),
      sample('8\nB 3\nA 1\nC 7\nB -3\nC -7\nB 4\nA -1\nB -6', '1\nB 4'),
      sample('3\nabcdefghijkl 1000\nabc 4\nabcdefghijkl 1000', '0\nabc 4\nabcdefghijkl 2000'),
    ],
  }),
];
