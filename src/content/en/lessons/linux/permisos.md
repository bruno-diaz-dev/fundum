---
title: Permissions and users
summary: Why a service can't read a file that is right there, and how to fix it without opening the door to everyone.
why: Every service runs as its own user so that, if someone compromises it, it can't touch the rest of the system. When you see "Permission denied", it is almost never a bug in the program, it is the system enforcing that boundary. Understanding permissions means understanding that boundary and knowing how to move it without breaking it.
---

## Who you are

```sh
$ id
uid=1000(admin) gid=1000(admin) groups=1000(admin),4(adm),27(sudo)
```

You have a user (`admin`), a primary group and several more groups. Groups give the same access to several people or services without doing it file by file.

## Reading a file's permissions

```sh
$ ls -l /var/log/syslog
-rw-r----- 1 syslog adm 236K Jan  1 09:12 /var/log/syslog
```

What matters is at the start and in the middle:

| Part | Meaning |
| --- | --- |
| `-` | it is a regular file; a `d` would be a folder |
| `rw-` | the **owner** can read and write |
| `r--` | the **group** can only read |
| `---` | **everyone else** can do nothing |
| `syslog` | the file's owner |
| `adm` | the file's group |

That is why `admin` can read this log: they are not the owner, but they are in the `adm` group, and the group has read permission.

On a folder, the letters mean something slightly different: `r` lets you list what is inside, `w` lets you create and delete files, and `x` lets you enter it.

## When it starts with l

Sometimes the line starts with `l` and every permission looks open:

```sh
$ ls -l /sbin/init
lrwxrwxrwx 1 root root 22 Oct 12 01:36 /sbin/init -> ../lib/systemd/systemd
```

It is a **symbolic link**, a shortcut to the file after `->`. On Linux, links always look like this, and those permissions are not used: what counts are the permissions of the file it points to. To see them, add `-L`:

```sh
$ ls -lL /sbin/init
-rwxr-xr-x 1 root root 100816 Oct 12 01:36 /sbin/init
```

## The same permission, in numbers

Each letter is worth a number: `r` is 4, `w` is 2 and `x` is 1. They are added up per set:

| Letters | Sum | Number |
| --- | --- | --- |
| `rw-` | 4 + 2 | 6 |
| `r--` | 4 | 4 |
| `---` | 0 | 0 |

So `rw-r-----` is `640`. These two commands do the same thing:

```sh
chmod 640 app.log
chmod u=rw,g=r,o= app.log
```

`chmod` changes the permissions and `chown` changes the owner and the group, for example `chown app:app app.log`.

## A real case

A service runs as the user `jobs` and needs to read `/var/log/syslog`:

```sh
$ sudo -u jobs cat /var/log/syslog
cat: /var/log/syslog: Permission denied
```

`jobs` is not the owner and is not in the `adm` group, so it gets the last set of permissions, `---`.

There are two ways to "fix" it, and only one is right:

- **The bad one:** `chmod 644 /var/log/syslog`. It works, but now any user on the system can read the logs, and logs often hold data that should not be seen.
- **The good one:** add `jobs` to the group that already has permission:

```sh
sudo usermod -aG adm jobs
```

The `-a` matters: without it, `usermod -G` replaces all of the user's groups instead of adding one. The group change applies to new processes, so the service has to be restarted to pick it up.

## Why never 777

`chmod 777` gives every permission to everyone. It makes the error go away and hides the real problem, which is almost always the wrong owner or group. If you catch yourself typing it, stop and check with `ls -l` and `id` who needs what.

## sudo and root

`root` is the user that can do anything. Instead of logging in as `root`, you put `sudo` only in front of the commands that need it. That way every privileged action is recorded under your name, and the rest of the time you work with regular permissions.
