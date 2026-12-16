const topic = 'Grade Report Lab';
const headers = String.raw`#include <errno.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

`;
const student = String.raw`typedef struct {
    char name[20];
    int grades[3];
} Student;

`;
const openFiles = String.raw`int open_files(const char *source, const char *destination, FILE **in, FILE **out) {
    *out = NULL;
    *in = fopen(source, "rb");
    if (!*in) return 0;
    *out = fopen(destination, "wbx");
    if (*out) return 1;
    fclose(*in);
    *in = NULL;
    return 0;
}
`;
const readStudent = String.raw`int next_student(FILE *in, Student *student) {
    char line[128];
    if (!fgets(line, sizeof line, in)) return ferror(in) ? -1 : 0;
    line[strcspn(line, "\r\n")] = '\0';

    char *bar = strchr(line, '|');
    if (!bar || bar == line || bar - line >= (int)sizeof student->name) return -1;
    *bar = '\0';
    for (const char *p = line; *p; ++p) {
        if (*p != ' ' && !(*p >= 'A' && *p <= 'Z') && !(*p >= 'a' && *p <= 'z'))
            return -1;
    }
    strcpy(student->name, line);

    char *p = bar + 1;
    for (int i = 0; i < 3; ++i) {
        p += strspn(p, " ");
        if (*p < '0' || *p > '9') return -1;
        errno = 0;
        char *end;
        long grade = strtol(p, &end, 10);
        if (errno == ERANGE || grade > 100) return -1;
        if (i < 2 && *end != ' ') return -1;
        student->grades[i] = (int)grade;
        p = end;
    }
    return p[strspn(p, " ")] == '\0' ? 1 : -1;
}
`;
const report = String.raw`int write_report(FILE *in, FILE *out) {
    if (fputs("Name,Average\n", out) == EOF) return -1;
    Student student;
    int count = 0;
    int result;
    while ((result = next_student(in, &student)) == 1) {
        double avg = (student.grades[0] + student.grades[1] + student.grades[2]) / 3.0;
        if (fprintf(out, "%s,%.2f\n", student.name, avg) < 0) return -1;
        ++count;
    }
    return result == 0 ? count : -1;
}
`;
const countLines = String.raw`int count_lines(FILE *in) {
    int ch, last = '\n', count = 0;
    while ((ch = fgetc(in)) != EOF) {
        if (ch == '\n') ++count;
        last = ch;
    }
    if (ferror(in) || fseek(in, 0, SEEK_SET) != 0) return -1;
    return count + (last != '\n');
}
`;
const copyBytes = String.raw`int copy_bytes(FILE *in, FILE *out) {
    unsigned char block[4096];
    size_t n;
    while ((n = fread(block, 1, sizeof block, in)) != 0) {
        if (fwrite(block, 1, n, out) != n) return 0;
    }
    return !ferror(in);
}
`;

const buildReport = String.raw`int build_report(const char *source, const char *destination) {
    FILE *in, *out;
    if (!open_files(source, destination, &in, &out)) return 0;
    int ok = write_report(in, out) >= 0;
    if (fclose(in) == EOF) ok = 0;
    if (fclose(out) == EOF) ok = 0;
    if (ok) return 1;
    return remove(destination) == 0 ? 0 : -1;
}
`;

function exercise(id, task, prompt, core, stub, driver, cases, hints, options = {}) {
  const {before = '', after = '', constraints = [], outputFile = false} = options;
  const program = fn => headers + before + after + fn + '\n' + driver;
  const signature = core.slice(0, core.indexOf('{') + 1);
  return {
    id, title: topic + ' · ' + (id - 39) + '. ' + task, topic,
    difficulty: id < 42 ? 'Easy' : 'Medium', description: prompt,
    constraints, examples: cases.slice(0, 2), tests: cases.slice(2), hints,
    starter: {c: program(signature + '\n    // TODO\n' + stub + '\n}\n')},
    solution: {c: program(core)}, ...(outputFile && {outputFile}),
  };
}
const sample = (fixture, output, args = ['input.txt'], explanation) => ({
  input: '', args, output: output + '\n',
  ...(fixture !== undefined && {fixture}),
  ...(explanation && {explanation}),
});
const records = 'Maya Chen|85 92 78\nSam|90 91 93';
const textRules = [
  'Lines contain at most 120 bytes before LF or CRLF. The final newline may be absent.',
  'Names contain 1–19 ASCII letters and spaces. Separate three decimal grades with spaces. Grades must be 0–100. Allow spaces before the first grade and after the last.',
  'Assume valid text bytes and counts that fit in int.',
];
const outputDriver = String.raw`int main(int argc, char **argv) {
    if (argc != 2) return 1;
    FILE *in = fopen(argv[1], "rb");
    if (!in) return 1;
    FILE *out = fopen("report.txt", "wbx");
    if (!out) {
        fclose(in);
        return 1;
    }
    int ok = write_report(in, out) >= 0;
    if (fclose(in) == EOF) ok = 0;
    if (fclose(out) == EOF) ok = 0;
    return ok ? 0 : 1;
}
`;

export default [
  exercise(40, 'Open the streams',
    `The grade-report program starts with two filenames. One names the file of student grades that already exists. The other names the new report it will create. Your job in this stage is to open those two files so the rest of the program can use them.

Write open_files. The source and destination arguments are filenames. The in and out arguments are addresses of the caller's FILE pointers. Open source for reading first, then create destination for writing. If destination already exists, leave it alone and treat that as an opening failure.

If both opens succeed, assign the input stream to *in and the output stream to *out, then return 1. Leave both files open so the caller can use them. If either open fails, close any stream you successfully opened, set *in and *out to NULL, and return 0.

For example, suppose input.txt exists and report.txt does not. Your function opens input.txt, creates report.txt, and returns 1. The supplied main then reads the first byte and writes a test line. You only write open_files.`,
    openFiles, '    (void)source;\n    (void)destination;\n    *in = NULL;\n    *out = NULL;\n    return 0;',
    String.raw`int main(int argc, char **argv) {
    if (argc != 3) return 1;
    FILE *in = NULL, *out = NULL;
    if (!open_files(argv[1], argv[2], &in, &out)) {
        puts(in || out ? "INVALID HANDLES" : "OPEN FAILED");
        return 0;
    }
    if (!in || !out) return 1;
    int ch = fgetc(in);
    if (fputs("Opened\n", out) == EOF) return 1;
    int read_ok = !ferror(in);
    int input_close = fclose(in);
    int output_close = fclose(out);
    if (!read_ok || input_close == EOF || output_close == EOF) return 1;
    printf("OPEN %d\n", ch == EOF ? -1 : ch);
    return 0;
}
`, [
      sample(records, 'OPEN 77', ['input.txt', 'report.txt'], 'The first byte is M, which has ASCII value 77.'),
      sample(undefined, 'OPEN FAILED', ['input.txt', 'report.txt']),
      sample('', 'OPEN -1', ['input.txt', 'report.txt']),
      sample(records, 'OPEN FAILED', ['input.txt', 'input.txt']),
      sample(records, 'OPEN FAILED', ['input.txt', 'missing/report.txt']),
    ], ['Open the input first. A missing input should leave no new output.', 'The modes rb and wbx open binary streams. The x rejects an existing destination.', 'Only return live handles on success. If opening output fails, close input and clear its pointer.'],
    {constraints: ['The supplied main owns both streams after a successful call.']}),
  exercise(41, 'Read one student',
    `The input file contains one student per line. A line such as Maya Chen|85 92 78 has a name on the left of the vertical bar and three grades on the right. The name can contain spaces.

Write next_student. The caller gives you an open input stream and a pointer to a Student. Read one line from the stream. If it contains a valid record, fill student->name and student->grades, then return 1. For the example above, store Maya Chen and the grades 85, 92, and 78. The next call reads the following line.

Return 0 if there is no next line because you reached the end of the file. A valid final line still counts even if it ends without a newline. Return -1 if reading fails or the line is malformed. A blank line, a missing grade, an extra field, or a grade outside 0–100 is malformed. Leave the input stream open. The supplied main repeatedly calls your function and displays what it read.`,
    readStudent, '    (void)in;\n    (void)student;\n    return -1;',
    String.raw`int main(int argc, char **argv) {
    if (argc != 2) return 1;
    FILE *in = fopen(argv[1], "rb");
    if (!in) return 1;
    Student student;
    int status;
    while ((status = next_student(in, &student)) == 1) {
        printf("%s|%d %d %d\n", student.name,
               student.grades[0], student.grades[1], student.grades[2]);
    }
    puts(status == 0 ? "EOF" : "INVALID");
    return fclose(in) == EOF;
}
`, [
      sample(records, records + '\nEOF'), sample('Sam|80 101 90\n', 'INVALID'),
      sample('', 'EOF'), sample('Jo|0  100 90  \r\n', 'Jo|0 100 90\nEOF'),
      sample('Sam|1 2 3 extra', 'INVALID'), sample('Sam|1 2+3', 'INVALID'),
    ], ['Use fgets to keep each record separate. Check ferror if it returns NULL.', 'Strip CR and LF with strcspn. Split the name and grades at the first |.', 'Use strtol and its end pointer to check ranges and separators. After grade three, accept only optional spaces and the end of the string.'],
    {before: student, constraints: textRules}),
  exercise(42, 'Write the report',
    `Now turn the input records into a CSV report. Write write_report. It receives two open streams, in for the source data and out for the report. The supplied next_student function reads one record at a time and fills a Student for you.

Write Name,Average followed by a newline. For each student, compute the average of their three grades and write one line with the name, a comma, and the average to two decimal places. For example, Maya Chen|85 92 78 becomes Maya Chen,85.00 in the report.

Return the number of student rows written, excluding the header. An empty input file produces just the header and returns 0. If reading, parsing, or writing fails, return -1. Leave both streams open because the caller closes them.`,
    report, '    (void)in;\n    (void)out;\n    return -1;', outputDriver, [
      sample(records, 'Name,Average\nMaya Chen,85.00\nSam,91.33'),
      sample('', 'Name,Average'), sample('Jo|0 0 2', 'Name,Average\nJo,0.67'),
      sample('Jo|100 100 100\r\n', 'Name,Average\nJo,100.00'),
    ], ['Write the header once with fputs.', 'Loop while next_student returns 1. Divide by 3.0 to keep the fractional part.', 'Check fprintf for a negative result, and distinguish clean EOF from -1 when the loop ends.'],
    {before: student, after: readStudent + '\n', constraints: textRules, outputFile: true}),
  exercise(43, 'Scan and rewind',
    `Imagine you want to count the lines in the input file before processing it. After you finish counting, the report writer needs to read the same file from the beginning.

Write count_lines. The caller gives you an open input stream positioned at the beginning. Read through it and count each newline as the end of a line. A blank line counts. If the file ends with some text after the last newline, count that final line too. An empty file has zero lines, and a newline at the very end does not create another line.

For example, a file containing A, then a blank line, then B with no newline after it has three lines. Before returning 3, put the stream back at the beginning so the next read gets A. Return -1 if reading or moving back to the beginning fails. Leave the stream open.`,
    countLines, '    (void)in;\n    return -1;',
    String.raw`int main(int argc, char **argv) {
    if (argc != 2) return 1;
    FILE *in = fopen(argv[1], "rb");
    if (!in) return 1;
    int lines = count_lines(in);
    if (lines < 0) {
        puts("SCAN FAILED");
    } else {
        int first = fgetc(in);
        printf("%d lines, first byte %d\n", lines, first == EOF ? -1 : first);
    }
    return fclose(in) == EOF;
}
`, [
      sample('A\n\nB', '3 lines, first byte 65'),
      sample('', '0 lines, first byte -1'),
      sample('A\n', '1 lines, first byte 65'),
      sample('\n\n', '2 lines, first byte 10'),
    ], ['Read with fgetc and store its result in an int.', 'Track the last byte read. Count the final line if it had data but no LF.', 'Check ferror, then use fseek(in, 0, SEEK_SET) and check its return. A successful seek clears EOF.'],
    {constraints: ['The supplied stream is seekable and starts at the beginning.']}),
  exercise(44, 'Back up the file',
    `A backup should contain exactly the same bytes as the original file. That includes zero bytes, which can occur in binary files.

Write copy_bytes. The caller gives you an open input stream and an open output stream. Read a block of bytes into a buffer, then write the bytes you actually read. Repeat until you reach the end of the input. For example, if there are only three bytes left and your buffer can hold more, write those three bytes.

Return 1 if the entire copy succeeded, including when the input is empty. Return 0 if a read fails or a write fails to write all the requested bytes. Leave both streams open. The supplied driver includes a binary case that checks the copy byte for byte.`,
    copyBytes, '    (void)in;\n    (void)out;\n    return 0;',
    String.raw`int main(int argc, char **argv) {
    if (argc != 2) return 1;
    FILE *in;
    int binary = strcmp(argv[1], "--binary") == 0;
    if (binary) {
        in = tmpfile();
        if (!in) return 1;
        for (int i = 0; i < 8193; ++i) {
            if (fputc(i % 256, in) == EOF) return 1;
        }
        if (fseek(in, 0, SEEK_SET) != 0) return 1;
    } else {
        in = fopen(argv[1], "rb");
        if (!in) return 1;
    }
    FILE *out = tmpfile();
    if (!out) {
        fclose(in);
        return 1;
    }
    int ok = copy_bytes(in, out);
    if (ok && fseek(out, 0, SEEK_SET) == 0) {
        if (binary) {
            for (int i = 0; i < 8193 && ok; ++i) ok = fgetc(out) == i % 256;
            ok = ok && fgetc(out) == EOF && !ferror(out);
            if (ok) puts("8193 bytes copied exactly");
        } else {
            int ch;
            while ((ch = fgetc(out)) != EOF && ok) ok = putchar(ch) != EOF;
            if (ferror(out)) ok = 0;
        }
    } else ok = 0;
    int input_close = fclose(in);
    int output_close = fclose(out);
    return ok && input_close == 0 && output_close == 0 ? 0 : 1;
}
`, [
      sample(records, records),
      sample(undefined, '8193 bytes copied exactly', ['--binary'], 'The driver verifies every byte, including embedded zero bytes.'),
      sample('', ''), sample('a\n\nb\n', 'a\n\nb'),
      sample('x'.repeat(4096) + 'END', 'x'.repeat(4096) + 'END'),
    ], ['Use a byte array as your buffer. A block can contain zero bytes.', 'With item size 1, fread returns the byte count. Always pass that count to fwrite.', 'A short write fails the copy. After reading stops, use ferror to distinguish clean EOF from a read failure.'],
    {constraints: ['The supplied streams are open in binary mode. The driver checks exact bytes in the binary case.']}),
  exercise(45, 'Finish the command-line tool',
    `In this final stage, connect the pieces to make the whole report. Write build_report. It receives the input filename and the name of a new output file. The supplied open_files helper opens both streams, and write_report reads the grades and writes the CSV.

If open_files fails, return 0. For example, if the report already exists, leave it untouched. If opening succeeds, call write_report, then close both streams. Close both even when write_report fails or the first close fails.

Return 1 if the report was written successfully and both streams closed successfully. Otherwise, remove the report your call created because it might be incomplete. Return 0 if you removed it, or -1 if removal failed.

For example, if the first student is valid and the second line is malformed, the output might already contain the header and one row. Your function should close both streams, remove that partial report, and return 0.`,
    buildReport, '    (void)source;\n    (void)destination;\n    return 0;',
    String.raw`int main(int argc, char **argv) {
    if (argc != 3) return 1;
    int status = build_report(argv[1], argv[2]);
    printf("%d\n", status);
    FILE *result = fopen(argv[2], "rb");
    if (!result) {
        puts("NO OUTPUT");
        return 0;
    }
    int ch;
    while ((ch = fgetc(result)) != EOF) {
        if (putchar(ch) == EOF) {
            fclose(result);
            return 1;
        }
    }
    int ok = !ferror(result);
    if (fclose(result) == EOF) ok = 0;
    return ok ? 0 : 1;
}
`, [
      sample(records, '1\nName,Average\nMaya Chen,85.00\nSam,91.33', ['input.txt', 'report.txt']),
      sample('Jo|70 80 90\nBad row\n', '0\nNO OUTPUT', ['input.txt', 'report.txt'],
        'The second record is invalid. Close both streams and remove the partial report.'),
      sample(undefined, '0\nNO OUTPUT', ['input.txt', 'report.txt']),
      sample(records, '0\n' + records, ['input.txt', 'input.txt']),
      sample('', '1\nName,Average', ['input.txt', 'report.txt']),
    ], ['After open_files succeeds, the caller owns both streams.', 'Store the report result before closing. Check each fclose separately so both calls always happen.', 'Remove the destination only if opening succeeded and a later step failed. Use remove after closing the stream.'],
    {before: student, after: openFiles + '\n' + readStudent + '\n' + report,
      constraints: [...textRules, 'The supplied main displays the function’s return value and any destination file.']}),
];
