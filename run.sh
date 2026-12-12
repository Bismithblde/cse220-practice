#!/bin/sh
set -eu
printf '%s' "$SOURCE" > "main.$1"
unset SOURCE
if [ "$1" = c ]; then
  gcc -std=c17 -pedantic-errors -Wall -Wextra -O0 -fno-diagnostics-color main.c -o main || exit 100
  # Keep student exit codes separate from compiler and container errors.
  timeout -k 1 2 ./main || {
    rc=$?
    case "$rc" in
      124|137) exit 124 ;;
      *) echo "Program exited with status $rc" >&2; exit 101 ;;
    esac
  }
  exit 0
fi
exec timeout -k 1 4 java -Xmx96m -Xss512k -XX:ActiveProcessorCount=1 -XX:TieredStopAtLevel=1 -Duser.home=/tmp -Djava.awt.headless=true -jar /opt/Mars.jar nc me sm ae100 se101 1000000 main.asm
