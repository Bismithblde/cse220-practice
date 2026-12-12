# CSE 220 Practice

A single-user coding workspace for C17 and MIPS32. Each problem includes a starter program, examples, progressive hints, and separate reference solutions in both languages.

## Desktop downloads

[Download CSE 220 Practice for Windows, Mac or Linux](https://github.com/Bismithblde/cse220-practice/releases/latest). Extract the entire ZIP, open **CSE 220 Practice** and click **Start setup** if prompted. The launcher bundles Node and opens your browser at http://127.0.0.1:4224. Setup needs internet and may request administrator approval. After a Windows restart, reopen the app to resume setup.

The launcher stores imported problems and its log under `CSE 220 Practice` in your OS configuration folder. Browser drafts and progress are specific to the browser profile and local address. The development server uses a separate address.

## Start from source

Use Linux with Node.js 24, npm, curl, sha256sum and rootless Podman with cgroups v2. Run as a regular user.

```sh
npm ci
npm run setup
npm start
```

Open [the workspace](http://127.0.0.1:4220). Setup downloads the [MARS 4.5 release](https://github.com/dpetersanderson/MARS/releases/tag/v.4.5.1), verifies the pinned digest and builds a local Debian image with GCC and Java. Practice works offline after setup. Restart the server with `npm start` after rebooting.

## Practice

- Open **Problem List**, pick a problem and select C or MIPS. Each language has its own draft.
- **Run** tests the examples. Select **Custom** to supply standard input. **Submit** also grades additional cases. Use Ctrl or Command + Enter to run and add Shift to submit.
- **Hints** reveals one clue at a time. **Solution** has the full programs. See the [quick reference](REFERENCE.md) for registers, syscalls and C conventions.
- Enter each integer on a separate line. MARS runs without delayed branching. Output comparisons ignore trailing whitespace at the end of the program output. Passing tests checks output only. Check any algorithm, register or recursion requirements yourself.
- Drafts, progress and recent submissions live in this browser's local storage. Use the same browser and address each time. Clearing site data removes them.

## Practical C project

The three project stages use real command-line arguments and may provide an exact `input.txt` fixture. The case panel shows the command and file contents. Where a stage asks for `report.txt`, the judge checks that file after the program exits. Run `npm run setup` after updating an older checkout to rebuild the runner with file support.

## Add your own problems

1. Open **Import** and choose **Copy prompt**. Paste it into your preferred AI chat and add your request. For example, “Give me three medium problems on byte offsets, signed loads and stack frames. Ask about my weak spots first.”
2. Answer the AI's questions. Paste the JSON reply back into the app or choose a file. Each batch can contain 1–10 exercises. The [prompt](prompt.txt) includes a complete example.
3. Preview the problems and inspect the programs. Preview runs no code. Only confirm code you trust. Verification runs both reference solutions on all examples and additional cases. Any failure rejects the entire batch. Give the error to the AI for correction and preview the updated JSON.
4. Imported exercises appear alongside the built-ins. They are stored locally in the launcher configuration folder or, for development, in `.practice/questions.json`, excluded from Git. **Export JSON** downloads all imported questions, including tests and solutions. When restoring more than ten, split the problems array into batches of ten or fewer.

The app does not call an AI service or require an API key. Only share course material you are permitted to send to the chat service. Verification checks outputs against the supplied cases. Review the problem statement and expected answers for conceptual mistakes.

## Execution limits

The local server accepts one job at a time. Each case runs inside a disposable container with networking disabled, a read-only root, temporary writable storage, one CPU, 256 MiB of memory and 64 processes. C execution has a two-second limit. MARS has four seconds and one million instructions. Combined output is capped at 32 KiB. Reported times include container startup and compilation.

Keep this on loopback for personal use. Do not expose the service publicly or run untrusted third-party programs. The judge and answers are local and inspectable.

## Verification

```sh
npm test
npm run test:runner
npm run test:import
npm run verify
npx playwright install chromium
npm run test:e2e
```

The runner tests and full solution check need the local image. The browser tests also need a running server. Set CHROMIUM_EXECUTABLE_PATH to use an existing Chromium installation.


## Build downloads

On Linux with Go, Python 3.11+, curl and Node installed, run `npm ci`, `./build-launchers.sh`, then `python3 package-release.py`. The packager verifies Node downloads, bundles the web interface and writes four archives and SHA256SUMS to dist/. The GitHub Actions workflow checks a release tag by launching each archive on its target OS and requesting the local API and browser bundle.
