#!/bin/sh
set -eu
printf '%s' "$SOURCE" > "main.$1"
unset SOURCE
if [ "$1" = c ]; then
  gcc -std=c17 -pedantic-errors -Wall -Wextra -O0 -fno-diagnostics-color main.c -o main || exit 100
  exec timeout -k 1 2 ./main
fi
exec timeout -k 1 4 java -Xmx96m -Xss512k -XX:ActiveProcessorCount=1 -XX:TieredStopAtLevel=1 -Duser.home=/tmp -Djava.awt.headless=true -jar /opt/Mars.jar nc me sm ae100 se101 1000000 main.asm
