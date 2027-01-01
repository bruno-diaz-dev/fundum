---
title: The terminal and the shell
summary: What happens when you type a command, and how to find your way around a server with no graphical interface.
why: Servers have no desktop and no mouse. Everything you do on them, and everything you later automate in a pipeline, starts as a command typed in a terminal. Once the terminal feels comfortable, the rest of the path gets much easier.
---

## Terminal and shell are not the same thing

The **terminal** is the window you type in. The **shell** is the program that reads what you type, interprets it and runs it. On Ubuntu, the users' shell is **bash**.

When you connect to a server, the first thing you see is the *prompt*:

```sh
admin@vm-jobs-01:~$
```

Each part tells you something:

| Part | Meaning |
| --- | --- |
| `admin` | the user you logged in as |
| `vm-jobs-01` | the machine you are on |
| `~` | the current folder; `~` is your home folder |
| `$` | you are a regular user; `#` would mean you are `root` |

Always look at the machine name before typing something that changes the system. It is the simplest way to avoid restarting the wrong server.

## The shape of a command

Almost every command has the same shape: the **name**, then the **options** and finally the **arguments**.

```sh
ls -l /var/log
```

`ls` lists files, `-l` asks for the long format and `/var/log` is the folder you want to see. Short options take one dash (`-l`) and can be joined (`-lh`); long ones take two (`--human-readable`).

## Knowing where you are

```sh
$ pwd
/home/admin
$ cd /var/log
$ pwd
/var/log
$ cd
$ pwd
/home/admin
```

`pwd` prints the current folder and `cd` moves you. `cd` with no arguments takes you back to your home folder, and `cd -` takes you back to the previous one.

Not every command is a program on disk. Some, like `cd`, are part of the shell itself:

```sh
$ type cd
cd is a shell builtin
$ type ls
ls is aliased to `ls --color=auto'
```

It makes sense: changing folders modifies the state of the shell, and a separate program could not do that for it.

## Asking the system

You don't need to memorize options. Every command comes with its manual:

```sh
man ls
```

Move with the arrow keys, search for a word with `/` and leave with `q`. If you only want a quick summary, almost every command accepts `--help`.

## Typing less

- **Tab** completes command and file names. If there are several options, pressing Tab twice shows them.
- **Up arrow** brings back the previous command.
- **Ctrl+R** searches backwards through your history: type part of the command and it appears.
- **Ctrl+C** cancels whatever is running.

Using Tab is not just about comfort. If a file name doesn't complete, it probably doesn't exist or you are not in the folder you think you are.
