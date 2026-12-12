//go:build windows

package main

import (
	"os/exec"
	"syscall"
	"unsafe"
)

func configure(c *exec.Cmd) {
	c.SysProcAttr = &syscall.SysProcAttr{HideWindow: true, CreationFlags: 0x08000000}
}
func notify(message string) {
	title, _ := syscall.UTF16PtrFromString("CSE 220 Practice")
	body, _ := syscall.UTF16PtrFromString("Could not start the local app. Check launcher.log in the CSE 220 Practice folder in AppData/Roaming. " + message)
	syscall.NewLazyDLL("user32.dll").NewProc("MessageBoxW").Call(0, uintptr(unsafe.Pointer(body)), uintptr(unsafe.Pointer(title)), 16)
}
