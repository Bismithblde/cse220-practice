const topic = 'Midnight Arcade';
const title = (stage, task) => `${topic} — ${stage}. ${task}`;
const sample = (args, output, fixture, explanation) => ({
  input: '',
  output: output + '\n',
  args,
  ...(fixture === undefined ? {} : { fixture }),
  ...(explanation && { explanation }),
});

const filterRules = 'ROOM cannot be empty. PREFIX can be empty to select all teams. Neither may contain |. Keep spaces and capitalization exactly as given.';
const recordRules = 'Read one ROOM|TEAM|TICKETS record per line. Skip lines unless they have exactly two | separators and three nonempty fields.';
const matchRules = 'The room must match ROOM exactly and the team name must start with PREFIX. Spaces and case matter. Count repeated check-ins separately.';
const fileRules = [
  'input.txt, when present, contains up to 1,000 lines of at most 120 ASCII bytes each, excluding the LF. Lines contain no NUL or CR bytes.',
  'The last line may end at EOF without an LF. Blank lines are allowed.',
];
const filter = String.raw`static int valid_filter(const char *room, const char *prefix)
{
    return room[0] != '\0' && strchr(room, '|') == NULL
        && strchr(prefix, '|') == NULL;
}
`;
const matching = String.raw`/* Split a matching line in place and return its ticket field. */
static char *match_record(char *line, const char *room, const char *prefix,
                          char **team)
{
    line[strcspn(line, "\n")] = '\0';

    char *first = strchr(line, '|');
    if (first == NULL) return NULL;
    char *second = strchr(first + 1, '|');
    if (second == NULL || strchr(second + 1, '|') != NULL) return NULL;

    *first = '\0';
    *second = '\0';
    *team = first + 1;
    char *tickets = second + 1;
    if (line[0] == '\0' || (*team)[0] == '\0' || tickets[0] == '\0') return NULL;
    if (strcmp(line, room) != 0) return NULL;
    if (strncmp(*team, prefix, strlen(prefix)) != 0) return NULL;
    return tickets;
}
`;
const headers = '#include <stdio.h>\n#include <string.h>\n\n';
const log = 'Moon Room|Pixel Fox|008\nMoon Room|Pixel Toad|25\nMoon Room Annex|Pixel Fox|9\nMoon Room|Neo Pixel|30\nMoon Room|Pixel Fox|10';

export default [
  {
    id: 11,
    title: title(1, 'Set the filter'),
    difficulty: 'Easy',
    topic,
    description: `Check which room and teams the scoreboard should show.

Read exactly two command-line arguments after the program name. ROOM names the room and PREFIX gives the beginning of a team name. ${filterRules}

If the number of arguments is wrong or either value is invalid, print only INVALID FILTER. Otherwise print Room: followed by a space and the room name. On the next line print Teams: followed by a space and the prefix. Use ALL for an empty prefix. End each line with a newline.`,
    constraints: ['Arguments are ASCII strings without line breaks.', 'Use command-line arguments. This stage has no stdin or file input.'],
    hints: [
      'What is argc when the runner passes two arguments? The executable name occupies argv[0].',
      'Check argc before accessing argv[1] or argv[2]. An empty argument is still present and begins with the null character.',
      'Use strchr from <string.h> to detect |. Print each argument as data with a %s format specifier.',
    ],
    starter: { c: headers + `int main(int argc, char *argv[])
{
    // TODO: Check the count before reading ROOM and PREFIX.
    // TODO: Validate the filter and print the two lines.
    return 0;
}
` },
    solution: { c: headers + filter + String.raw`
int main(int argc, char *argv[])
{
    if (argc != 3 || !valid_filter(argv[1], argv[2])) {
        puts("INVALID FILTER");
        return 0;
    }

    printf("Room: %s\nTeams: %s\n", argv[1],
           argv[2][0] == '\0' ? "ALL" : argv[2]);
    return 0;
}
` },
    examples: [
      sample(['Moon Room', 'Pixel F'], 'Room: Moon Room\nTeams: Pixel F', undefined, 'Both arguments are valid. The spaces in Moon Room and Pixel F stay in the printed room and prefix.'),
      sample(['Moon Room', ''], 'Room: Moon Room\nTeams: ALL', undefined, 'The second argument is present but empty, so the room stays Moon Room and the team line shows ALL.'),
    ],
    tests: [
      sample(['Moon Room'], 'INVALID FILTER'),
      sample(['Moon Room', 'Pixel', 'extra'], 'INVALID FILTER'),
      sample(['', 'Pixel'], 'INVALID FILTER'),
      sample(['Moon|Room', 'Pixel'], 'INVALID FILTER'),
      sample(['Moon Room', 'Pixel|'], 'INVALID FILTER'),
    ],
  },
  {
    id: 12,
    title: title(2, 'Read the check-ins'),
    difficulty: 'Medium',
    topic,
    description: `Count the check-ins in input.txt that match a room and a team name prefix.

Read exactly two command-line arguments, ROOM and PREFIX, in that order. ${filterRules}

If the argument count or a value is invalid, print INVALID FILTER and stop. Otherwise open input.txt for reading. If it fails to open, print INPUT UNAVAILABLE and stop.

${recordRules} For this stage, TICKETS can be any nonempty text.

${matchRules}

Print Matches: followed by a space and the count. In every case, write exactly one line to stdout ending with a newline.`,
    constraints: fileRules,
    hints: [
      'Validate the arguments first. Open input.txt with fopen in read mode and check the returned pointer before reading.',
      'A 122-byte buffer fits 120 record bytes, an optional newline, and the null terminator. Loop while fgets succeeds and remove the newline only when present.',
      'Find both separators with strchr and reject any third one. Replace the first two separators with null characters so you can check the three fields independently.',
      'Use strcmp for the room and strncmp with the prefix length for the team. Count matches and close the stream after the loop.',
    ],
    starter: { c: headers + filter + `
int main(int argc, char *argv[])
{
    // TODO: Validate the filter and open input.txt.
    char line[122];
    int matches = 0;

    // TODO: Read each line, split its fields, and count matching records.
    // TODO: Close input.txt and print the result.
    return 0;
}
` },
    solution: { c: headers + filter + matching + String.raw`
int main(int argc, char *argv[])
{
    if (argc != 3 || !valid_filter(argv[1], argv[2])) {
        puts("INVALID FILTER");
        return 0;
    }

    FILE *input = fopen("input.txt", "r");
    if (input == NULL) {
        puts("INPUT UNAVAILABLE");
        return 0;
    }

    char line[122];
    int matches = 0;
    while (fgets(line, sizeof line, input) != NULL) {
        char *team;
        if (match_record(line, argv[1], argv[2], &team) != NULL) {
            ++matches;
        }
    }

    fclose(input);
    printf("Matches: %d\n", matches);
    return 0;
}
` },
    examples: [
      sample(['Moon Room', 'Pixel F'], 'Matches: 2', log, 'In Moon Room, only Pixel Fox starts with Pixel F. Both check-ins count. Moon Room Annex is a different room.'),
      sample(['Moon Room', ''], 'Matches: 4', log, 'The empty prefix accepts every team. Four check-ins are in Moon Room, including both visits by Pixel Fox.'),
    ],
    tests: [
      sample([], 'INVALID FILTER'),
      sample(['Moon Room', ''], 'INPUT UNAVAILABLE'),
      sample(['Moon Room', ''], 'Matches: 0', ''),
      sample(['Moon Room', 'Pixel'], 'Matches: 2',
        '\nMoon Room|Pixel Fox|pending\nMoon Room|Pixel Fox|pending\nMoon Room|Pixel|\nMoon Room|Pixel|2|extra\nMoon Room|Pixel\nMoon Room||2\nMoon Room|pixel|2\nMoon Room| Pixel|2\nMoon Room |Pixel|2\n'),
      sample(['Moon Room', 'Pixel'], 'Matches: 1',
        `Moon Room|Pixel|${'x'.repeat(104)}\nMoon Room|Other|3\n`),
    ],
  },
  {
    id: 13,
    title: title(3, 'Write the prize report'),
    difficulty: 'Medium',
    topic,
    outputFile: true,
    description: `Write a prize report for check-ins that meet a minimum ticket count.

Read exactly three command-line arguments in order, ROOM, PREFIX and MINIMUM. ${filterRules} MINIMUM must contain only digits 0 through 9, with at least one digit and a value from 0 to 999 inclusive. Leading zeros are allowed.

Open report.txt in write mode on every run. If the argument count or any value is invalid, write only INVALID FILTER to the report. Otherwise open input.txt for reading. If that fails, write only INPUT UNAVAILABLE to the report.

${recordRules} ${matchRules} Skip a record if TICKETS breaks the same digit or range rules as MINIMUM or its value is less than MINIMUM.

For each qualifying check-in, write TEAM|TICKETS on its own line in input order. Keep the team name unchanged and write the decimal ticket count without leading zeros.

Finish with Matches: followed by a space and the count, then Total tickets: followed by a space and the sum on the next line. Write both lines with zeros if no records qualify. End every report line with a newline and close the report before returning.`,
    constraints: [...fileRules, 'report.txt is writable. All graded output comes from report.txt.'],
    hints: [
      'Open report.txt with mode "w" before checking the arguments, so every path can write a report. Use fprintf or fputs and close the report on each exit path.',
      'Reuse the Stage 2 filter and field splitter. Use one number parser for both argv[3] and the returned ticket field.',
      'Reject empty strings and check every byte for a digit. Accumulate the value one digit at a time and reject it as soon as it exceeds 999. Starting each step at 999 or less keeps the multiplication safe.',
      'Compare the parsed ticket value to MINIMUM inclusively. Write each qualifying row immediately and update the count and total in the same loop.',
    ],
    starter: { c: headers + filter + matching + `
/* Return the numeric value, or -1 for an invalid ticket count. */
static int parse_tickets(const char *text)
{
    // TODO: Check each digit and the range 0 through 999.
    return -1;
}

int main(int argc, char *argv[])
{
    // TODO: Create report.txt and handle invalid arguments or missing input.
    // TODO: Read matching records, apply MINIMUM, and write the report.
    return 0;
}
` },
    solution: { c: headers + filter + matching + String.raw`
static int parse_tickets(const char *text)
{
    if (*text == '\0') return -1;

    int value = 0;
    for (; *text != '\0'; ++text) {
        if (*text < '0' || *text > '9') return -1;
        value = value * 10 + (*text - '0');
        if (value > 999) return -1;
    }
    return value;
}

int main(int argc, char *argv[])
{
    FILE *report = fopen("report.txt", "w");
    if (report == NULL) return 1;

    int minimum;
    if (argc != 4 || !valid_filter(argv[1], argv[2])
        || (minimum = parse_tickets(argv[3])) < 0) {
        fputs("INVALID FILTER\n", report);
        fclose(report);
        return 0;
    }

    FILE *input = fopen("input.txt", "r");
    if (input == NULL) {
        fputs("INPUT UNAVAILABLE\n", report);
        fclose(report);
        return 0;
    }

    char line[122];
    int matches = 0;
    int total = 0;
    while (fgets(line, sizeof line, input) != NULL) {
        char *team;
        char *field = match_record(line, argv[1], argv[2], &team);
        if (field == NULL) continue;
        int tickets = parse_tickets(field);
        if (tickets < minimum) continue;

        fprintf(report, "%s|%d\n", team, tickets);
        ++matches;
        total += tickets;
    }
    fprintf(report, "Matches: %d\nTotal tickets: %d\n", matches, total);

    fclose(input);
    fclose(report);
    return 0;
}
` },
    examples: [
      sample(['Moon Room', 'Pixel', '008'], 'Pixel Fox|8\nPixel Toad|25\nPixel Fox|10\nMatches: 3\nTotal tickets: 43', log, 'The minimum 008 means 8. In Moon Room, both Pixel Fox entries and Pixel Toad qualify. Their 8 + 25 + 10 tickets total 43. Neo Pixel does not start with Pixel.'),
      sample(['Moon Room', '', '26'], 'Neo Pixel|30\nMatches: 1\nTotal tickets: 30', log, 'The empty prefix allows every team in Moon Room. Only Neo Pixel reaches 26 tickets, so the single match contributes all 30 tickets.'),
    ],
    tests: [
      sample(['Moon Room', ''], 'INVALID FILTER'),
      sample(['Moon Room', '', ''], 'INVALID FILTER', log),
      sample(['Moon Room', '', '1000'], 'INVALID FILTER', log),
      sample(['Moon Room', '', '0'], 'INPUT UNAVAILABLE'),
      sample(['Moon Room', '', '0'], 'Matches: 0\nTotal tickets: 0', ''),
      sample(['Moon Room', 'Pixel', '0'], 'Pixel|0\nPixel|999\nMatches: 2\nTotal tickets: 999',
        'Moon Room|Pixel|+5\nMoon Room|Pixel|-0\nMoon Room|Pixel| 5\nMoon Room|Pixel|5 \nMoon Room|Pixel|5oops\nMoon Room|Pixel|99999999999999999999\nMoon Room|Pixel|3|4\nMoon Room|Pixel|000\nMoon Room|Pixel|0999'),
    ],
  },
];
