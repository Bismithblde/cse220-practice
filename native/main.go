// The launcher always resolves its bundled runtime relative to its executable.
package main

import (
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
)

func launch() error {
	executable, err := os.Executable()
	if err != nil {
		return err
	}
	root := filepath.Join(filepath.Dir(executable), "app")
	binary := "node"
	if runtime.GOOS == "windows" {
		binary += ".exe"
	}
	command := exec.Command(filepath.Join(root, binary), "launcher.js")
	command.Dir = root
	configure(command)
	folder, err := os.UserConfigDir()
	if err != nil {
		return err
	}
	data := filepath.Join(folder, "CSE 220 Practice")
	if err = os.MkdirAll(data, 0700); err != nil {
		return err
	}
	log, err := os.OpenFile(filepath.Join(data, "launcher.log"), os.O_CREATE|os.O_APPEND|os.O_WRONLY, 0600)
	if err != nil {
		return err
	}
	defer log.Close()
	command.Stdout = log
	command.Stderr = log
	command.Env = append(os.Environ(), "PRACTICE_DATA="+data)
	return command.Run()
}

func main() {
	if err := launch(); err != nil {
		notify(err.Error())
		os.Exit(1)
	}
}
