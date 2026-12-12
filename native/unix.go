//go:build !windows

package main

import (
	"fmt"
	"os"
	"os/exec"
	"runtime"
)

func configure(c *exec.Cmd) {}
func notify(message string) {
	fmt.Fprintln(os.Stderr, message)
	if runtime.GOOS == "darwin" {
		exec.Command("/usr/bin/osascript", "-e", `display alert "Could not start CSE 220 Practice" message "Check launcher.log in the CSE 220 Practice folder under Library/Application Support."`).Run()
	} else {
		exec.Command("zenity", "--error", "--text=Could not start CSE 220 Practice. Check launcher.log in the CSE 220 Practice folder under ~/.config.").Run()
	}
}
