#!/bin/sh
set -eu
cd "$(dirname "$0")"
mkdir -p .runtime
if [ ! -f .runtime/Mars.jar ]; then
  curl -fsSL --retry 3 https://github.com/dpetersanderson/MARS/releases/download/v.4.5.1/Mars4_5.jar -o .runtime/Mars.jar.part
  mv .runtime/Mars.jar.part .runtime/Mars.jar
fi
echo 'ac340b676ba2b62246b9df77e62f81ad4447bcfd329ab539716bcd09950b7096  .runtime/Mars.jar' | sha256sum -c -
podman build -t localhost/practice220:2 -f Containerfile .
