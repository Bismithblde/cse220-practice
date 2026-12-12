#!/bin/sh
set -eu
if [ "$1" = trace ]; then
  printf '%s' "$SOURCE" > main.asm
  unset SOURCE
  exec timeout -k 1 5 java -Xmx96m -Xss512k -XX:ActiveProcessorCount=1 -XX:TieredStopAtLevel=1 -Duser.home=/tmp -Djava.awt.headless=true -cp /opt:/opt/Mars.jar Trace main.asm
fi
printf '%s' "$SOURCE" > "main.$1"
unset SOURCE
if [ "$1" = c ]; then
  flags=''
  if [ "${PRACTICE_CHECK:-0}" = 1 ]; then
    flags='-g -no-pie -fsanitize=address,undefined -fno-sanitize-recover=all -fno-omit-frame-pointer'
    export ASAN_OPTIONS=detect_leaks=1:abort_on_error=0:exitcode=1
  fi
  gcc $flags -std=c17 -pedantic-errors -Wall -Wextra -O0 -fno-diagnostics-color main.c -o main || exit 100
  # Keep student exit codes separate from compiler and container errors.
  shift
  if [ "${PRACTICE_HAS_FIXTURE:-0}" = 1 ]; then
    printf '%s' "$PRACTICE_FIXTURE" > input.txt
  fi
  report=${PRACTICE_REPORT:-0}
  unset PRACTICE_FIXTURE PRACTICE_HAS_FIXTURE PRACTICE_REPORT
  status=0
  if [ "$report" = 1 ]; then
    timeout -k 1 2 ./main "$@" >/dev/null || status=$?
  else
    timeout -k 1 2 ./main "$@" || status=$?
  fi
  if [ "$status" -ne 0 ]; then
    case "$status" in
      124|137) exit 124 ;;
      *) echo "Program exited with status $status" >&2; exit 101 ;;
    esac
  fi
  if [ "$report" = 1 ]; then
    if [ ! -f report.txt ] || [ -L report.txt ]; then
      echo 'Program did not create report.txt' >&2
      exit 101
    fi
    head -c 32769 report.txt
  fi
  exit 0
fi
exec timeout -k 1 4 java -Xmx96m -Xss512k -XX:ActiveProcessorCount=1 -XX:TieredStopAtLevel=1 -Duser.home=/tmp -Djava.awt.headless=true -jar /opt/Mars.jar nc me sm ae100 se101 1000000 main.asm
