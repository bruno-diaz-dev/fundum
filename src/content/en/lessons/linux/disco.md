---
title: Disk and logs
summary: How to know how much space is left, who is using it and how to keep a log from filling up the server.
why: When a disk fills up, things that seem unrelated fail at the same time, because almost every program needs to write something. It is one of the most common failures and one of the easiest to find if you ask the questions in order, first how much is left and then who is using it.
---

## How much is left

`df` answers for each whole disk. The `-h` option shows sizes in K, M and G:

```sh
$ df -h /
Filesystem      Size  Used Avail Use% Mounted on
/dev/sdd       1007G  8.3G  948G   1% /
```

What matters is `Use%` and `Mounted on`, the folder where that disk starts. A server can have several, and one being empty doesn't help the one that is full. Without arguments, `df -h` shows them all.

When a disk reaches 100%, programs that try to write get this error from the system:

```sh
No space left on device
```

Some show it with its number, `Errno 28`. It is the same error.

## Who is using it

`df` says how much, but not who. That is what `du` is for, which measures folders. Create a few to practice:

```sh
mkdir -p practice/app practice/cache practice/web
fallocate -l 300M practice/app/app.log
fallocate -l 12M practice/cache/data.bin
echo hello > practice/web/index.html
```

`fallocate` reserves a file of the size you ask for, useful for practicing. Now measure:

```sh
$ du -sh practice/*
301M    practice/app
13M     practice/cache
8.0K    practice/web
```

You give `du` a **folder**, not the name of the disk. In the output of `df` there are two columns that get mixed up: `Filesystem` is the disk, such as `/dev/sdd`, and `Mounted on` is the folder where its files are. The one `du` needs is the second, so for that disk you start at `/`.

If you don't give it one, `du` measures the folder you are standing in, which is almost never the one you are after.

`-s` gives a single total per folder instead of listing everything inside, and the shell replaces the `*` with each thing in `practice`.

With many folders it helps to sort. The `|` symbol passes one command's output to the next, and `sort -h` sorts sizes like these:

```sh
$ du -sh practice/* | sort -h
8.0K    practice/web
13M     practice/cache
301M    practice/app
```

The largest ends up last, right above your prompt.

On a real server you search the same way, from top to bottom. You start at the root and go down through the largest folder until you reach the file:

```sh
sudo du -sh /*
sudo du -sh /usr/*
sudo du -sh /usr/lib/*
```

You need `sudo` there, because `du` can't measure folders your user can't read, and the total comes out incomplete.

## Freeing space from a log in use

You already saw that deleting a file a process has open doesn't free its space. For a log in use, what you want is to empty it:

```sh
$ truncate -s 0 practice/app/app.log
$ ls -lh practice/app
total 0
-rw-r--r-- 1 admin admin 0 Jan  1 02:04 app.log
```

`-s 0` leaves it at zero bytes. It is still the same file, so the program can keep writing to it.

What was inside is lost. Before emptying a log, read what you need from it, because it may be the only explanation of what happened.

## Keeping it from happening again

Emptying a log is mopping the floor. Turning off the tap is **rotating** it: every so often the current log is saved under another name, compressed, and the oldest ones are deleted. On Ubuntu `logrotate` does it, once a day.

Each program leaves its rule in `/etc/logrotate.d`:

```sh
$ ls /etc/logrotate.d
alternatives  apport  apt  btmp  cloud-init  dpkg  landscape-client  rsyslog  ubuntu-pro-client  unattended-upgrades  wtmp
```

Programs you install from packages usually bring their own. The ones your team writes don't, and that is why they are the ones that fill disks. A rule looks like this, and `cat` shows you any program's:

```sh
$ cat /etc/logrotate.d/app
/var/log/app/app.log {
    daily
    rotate 7
    compress
    missingok
    notifempty
    copytruncate
}
```

| Line | What it asks for |
| --- | --- |
| `daily` | rotate every day |
| `rotate 7` | keep the last 7 and delete the older ones |
| `compress` | compress the ones already rotated |
| `missingok` | don't fail if the log doesn't exist |
| `notifempty` | don't rotate an empty log |
| `copytruncate` | copy the log and empty the original, so the program doesn't need a restart |

With `copytruncate`, lines written right between the copy and the emptying can be lost. If your program can reopen its log when asked, that is the better choice.

If `cat` answers `No such file or directory`, that program has no rule under that name, and probably nobody is rotating its log.

## The order that works

1. The service fails: `systemctl status` and read its error.
2. It talks about space: `df -h` and look for the full disk.
3. `sudo du -sh` from folder to folder until you find the culprit.
4. Ask why it grew before touching it.
5. Free the space, restart the service and check with `status`.

Delete the practice files with `rm -r practice`. In the next lab you get to do it on a server that is already down.
