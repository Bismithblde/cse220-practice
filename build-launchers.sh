#!/bin/sh
set -eu
mkdir -p .cache/launchers
build_launcher() {
  CGO_ENABLED=0 GO111MODULE=off GOOS="$1" GOARCH="$2" go build -trimpath -ldflags="-s -w ${4:-}" -o ".cache/launchers/$3" ./native
}
build_launcher linux amd64 linux-x64
build_launcher windows amd64 win-x64 -H=windowsgui
build_launcher darwin arm64 darwin-arm64
build_launcher darwin amd64 darwin-x64
