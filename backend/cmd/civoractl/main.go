// Command civoractl provisions operators offline using PostgreSQL access.
// Passwords are accepted through non-interactive standard input, never flags.
package main

import (
	"context"
	"errors"
	"flag"
	"fmt"
	"io"
	"os"
	"strings"
	"time"

	"civora/backend/internal/platform"
)

func run(args []string) error {
	if len(args) == 0 {
		return errors.New("usage: civoractl create-user|reset-password|disable-user|enable-user|migrate [flags]")
	}
	action := args[0]
	fs := flag.NewFlagSet(action, flag.ContinueOnError)
	var name, role, agency, district, username string
	if action != "migrate" {
		fs.StringVar(&username, "username", "", "unique username")
	}
	switch action {
	case "create-user":
		fs.StringVar(&name, "name", "", "display name")
		fs.StringVar(&role, "role", "", "warga, komunitas, petugas or admin")
		fs.StringVar(&agency, "agency", "", "petugas: dpu,dishub,dlh,disperkim,disdukcapil,dinkes,bapenda,dpmptsp")
		fs.StringVar(&district, "district", "", "district name")
	case "reset-password", "disable-user", "enable-user", "migrate":
	default:
		return errors.New("unknown command")
	}
	if err := fs.Parse(args[1:]); err != nil {
		return err
	}
	if fs.NArg() != 0 || (action != "migrate" && username == "") {
		return errors.New("check flags and -username; passwords go through stdin only")
	}
	var password string
	if action == "create-user" || action == "reset-password" {
		if st, e := os.Stdin.Stat(); e == nil && st.Mode()&os.ModeCharDevice != 0 {
			return errors.New("pipe password on stdin; interactive echo is not allowed")
		}
		data, e := io.ReadAll(io.LimitReader(os.Stdin, 131))
		if e != nil {
			return errors.New("cannot read password")
		}
		password = strings.TrimSuffix(strings.TrimSuffix(string(data), "\n"), "\r")
		if strings.ContainsAny(password, "\r\n") || len(password) > 128 || len(password) < 12 {
			return errors.New("password must be one line of 12 to 128 bytes")
		}
	}
	dsn, err := platform.DatabaseURL()
	if err != nil {
		return err
	}
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()
	store, err := platform.OpenStore(ctx, dsn)
	if err != nil {
		return errors.New("failed to open PostgreSQL or migrate schema")
	}
	defer store.Close()
	app := platform.NewApp(store)
	switch action {
	case "create-user":
		u, e := app.CreateUser(platform.User{Username: username, DisplayName: name, Role: role, AgencyID: agency, District: district}, password)
		if e != nil {
			return e
		}
		fmt.Printf("created %s (%s, %s)\n", u.Username, u.Role, u.ID)
	case "reset-password":
		return app.ResetPassword(username, password)
	case "disable-user", "enable-user":
		return app.SetEnabled(username, action == "enable-user")
	case "migrate":
		fmt.Println("PostgreSQL migrations verified")
	}
	return nil
}
func main() {
	if err := run(os.Args[1:]); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}
