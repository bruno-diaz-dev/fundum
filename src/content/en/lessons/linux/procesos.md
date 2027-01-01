---
title: Processes and signals
summary: What is really running on a server, and how to ask a process to finish without breaking what it was doing.
why: A service that is down, a deployment that cuts requests in half and a container that exits with code 137 are the same story told three times, the story of a process and the signal it received. systemd, Docker and Kubernetes stop things with the same signals you will see here, so understanding them once pays off along the whole path.
---

## A program is not a process

A **program** is a file on disk. A **process** is that program running, with its own memory, its user and a number that identifies it, the **PID**. The same program can have many processes at once.

To practice safely, start one that does nothing for five minutes:

```sh
$ sleep 300 &
[1] 5310
```

The `&` sends it to the background so the terminal stays free. `5310` is its PID; yours will be different. The shell keeps it in `$!`, and keeps its own PID in `$$`:

```sh
$ echo $$
5308
$ ps -o pid,ppid,stat,cmd -p $!
    PID    PPID STAT CMD
   5310    5308 S    sleep 300
```

`-p` picks the process and `-o` the columns. Look at `PPID`: it is the PID of the **parent**, and it is exactly your shell's. Every process is born from another, and if you follow the chain upwards you reach PID 1, which on Ubuntu is systemd:

```sh
$ ps -o pid,ppid,user,stat,cmd -p 1
    PID    PPID USER     STAT CMD
      1       0 root     Ss   /sbin/init
```

## Finding the one you want

You almost never know the PID beforehand. These are the ways to get to it:

| Command | What it is for |
| --- | --- |
| `ps aux` | see every process, with its user, CPU and memory |
| `pgrep -af jobrunner` | search by name or by any part of the command |
| `top` | see live who is using CPU and memory; `q` quits |

## What it is doing

The first letter of `STAT` tells you what state it is in:

| Letter | State | What it tells you |
| --- | --- | --- |
| `R` | running, or ready to run | it is using CPU or waiting for its turn |
| `S` | sleeping | it waits for something, such as a request or a timer; this is normal |
| `D` | a wait that can't be interrupted | almost always disk or network storage; if it stays like this, look there |
| `T` | stopped | someone paused it, for example with Ctrl+Z |
| `Z` | zombie | it already finished, but its parent has not read its result |

A healthy server has almost everything in `S`. A service that doesn't respond and is in `S` is not overworked, it is waiting for someone, and the question is for whom.

## Ending is a request

`kill` does not kill, it **sends a signal**. If you don't say which one, it sends `SIGTERM`, which means "finish, please":

```sh
$ kill 5310
[1]+  Terminated              sleep 300
```

Your shell writes the `Terminated` notice just before showing the next prompt, so if you don't see it, press Enter.

The program can catch that signal and close down properly before exiting. This script does it with `trap`:

```sh
#!/bin/bash
trap 'echo "SIGTERM received, finishing the batch and exiting"; exit 0' TERM
while true; do sleep 1; done
```

Save it as `worker.sh`, make it executable with `chmod +x worker.sh`, start it and send it the signal:

```sh
$ ./worker.sh &
[1] 5313
$ kill 5313
SIGTERM received, finishing the batch and exiting
[1]+  Done                    ./worker.sh
```

The message can take up to a second, because bash waits for the current `sleep 1` to end before running the `trap`. It says `Done` and not `Terminated`, because it exited on its own. This is how a well-built service finishes its pending requests before shutting down.

These are the signals you will use:

| Signal | Number | What it asks for | Can it be caught? |
| --- | --- | --- | --- |
| `SIGHUP` | 1 | the terminal closed; many services use it to reload their configuration | yes |
| `SIGINT` | 2 | interrupt; it is what Ctrl+C sends | yes |
| `SIGKILL` | 9 | nothing, the kernel ends it | no |
| `SIGTERM` | 15 | finish in order | yes |

## Why kill -9 comes last

With `SIGKILL` the process never finds out. It doesn't finish writing the file, doesn't close its connections and doesn't delete its temporary files. If it was a database, it will have to recover when it starts again.

That is why the order matters:

1. `kill PID` and wait a few seconds.
2. If it is still there, find out why: look at its state and its log.
3. Only then, `kill -9 PID`.

systemd, Docker and Kubernetes do the same when they stop something: they send `SIGTERM`, wait for a while and, if the process has not finished, send `SIGKILL`.

There are two cases where not even `kill -9` seems to work:

- **It is in `D`.** It won't end until that wait is over. The problem is in the disk or the network, not in the process.
- **It is in `Z`.** It is already dead and only its record is left. It goes away when its parent reads the result or when the parent ends, so the one to look at is the parent.

## The exit code tells what happened

Every process leaves a number when it ends. `0` means everything went well and anything else is a failure. When a signal ends it, the shell reports **128 plus the signal number**. `wait` waits for the process and `$?` holds that number:

```sh
$ sleep 300 &
[1] 5312
$ kill -9 5312
$ wait 5312
[1]+  Killed                  sleep 300
$ echo $?
137
```

`137` is 128 + 9, `SIGKILL`. With a plain `kill` it would have been `143`, 128 + 15. When a container ends with 137, you already know something killed it without warning, and many times it is the kernel because memory ran out.

## Who you can send signals to

Only your own processes. For another user's you need `sudo`:

```sh
$ kill 1
bash: kill: (1) - Operation not permitted
```

It is the same boundary from the permissions lesson: every process runs as a user, and that user decides what it can touch and who can touch it.

## A deleted file that still takes up space

Linux shows every process as a folder in `/proc`. Inside, `fd` lists the files it has open. This process writes to `app.log`, and someone deletes that file while it runs:

```sh
$ readlink /proc/5321/fd/1
/var/log/app/app.log
$ rm /var/log/app/app.log
$ readlink /proc/5321/fd/1
/var/log/app/app.log (deleted)
```

The name no longer exists, but the process keeps writing to the file and the space is not freed until it closes it or ends. That is why you sometimes delete a huge log and `df` doesn't move. It will come in handy in the full disk lab.

## What you shouldn't leave in the background

A process you started with `&` depends on your session: if the connection drops, it may receive `SIGHUP` and end. Also, nobody brings it back if it fails or after a reboot. Something that must always be up needs a supervisor, and on Ubuntu that job belongs to systemd.
