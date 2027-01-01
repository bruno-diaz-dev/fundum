---
title: Packages with apt
summary: Where a server's programs come from, how to install, update and remove them, and how to know what changed.
why: Almost everything running on a server arrived in a package. When something stops working "and nobody touched anything", many times a package was updated, and knowing which version is there, where it came from and when it changed saves you from guessing.
---

## What a package is

A package is a program ready to install: its files, its version and the list of other packages it needs, its **dependencies**. On Ubuntu they are handled with two tools:

- `dpkg` installs a package and remembers which files it placed.
- `apt` works on top: it finds the package on the internet, resolves its dependencies and hands it to `dpkg`.

To install you use `apt`. To ask about what is already installed, `dpkg`.

Packages come from **repositories**, servers with thousands of them. The list of the ones your machine uses is in a file:

```sh
$ cat /etc/apt/sources.list.d/ubuntu.sources
Types: deb
URIs: http://archive.ubuntu.com/ubuntu/
Suites: noble noble-updates noble-backports
Components: main universe restricted multiverse
Signed-By: /usr/share/keyrings/ubuntu-archive-keyring.gpg
```

Yours also has comments and a second block, the one for security updates. `noble` is the name of Ubuntu 24.04. `Signed-By` is the key `apt` uses to check that packages come from Ubuntu and nobody changed them on the way. That is why adding a stranger's repository means trusting them with your server: whatever they publish gets installed as `root`.

## Updating the list is not updating the programs

`apt` doesn't query the repository every time. It keeps a copy of the package list, and `update` renews it:

```sh
$ sudo apt update
6 packages can be upgraded. Run 'apt list --upgradable' to see them.
```

Before that it prints a line for each list it downloads. The important part is that **`update` installs nothing**. It only finds out what is available.

If you skip it on a new machine, this happens even though the package exists:

```sh
$ sudo apt install nginx
E: Unable to locate package nginx
```

You get the same error if you misspelled the name. First `update`, and if it persists, check how you typed it.

| Command | What it does |
| --- | --- |
| `apt update` | renews the list of available packages |
| `apt list --upgradable` | shows which ones have a new version |
| `apt upgrade` | installs those new versions |

## Look before you install

`policy` answers three questions: which version you have, which one would be installed and where it would come from.

```sh
$ apt policy nginx
nginx:
  Installed: (none)
  Candidate: 1.24.0-2ubuntu7.23
  Version table:
     1.24.0-2ubuntu7.23 500
        500 http://archive.ubuntu.com/ubuntu noble-updates/main amd64 Packages
        500 http://security.ubuntu.com/ubuntu noble-security/main amd64 Packages
     1.24.0-2ubuntu7 500
        500 http://archive.ubuntu.com/ubuntu noble/main amd64 Packages
```

`Installed: (none)` means you don't have it. `Candidate` is the one you would get.

Look at the version. `1.24.0` is nginx's, and what follows the dash is Ubuntu's revision. During the life of an LTS release, Ubuntu almost never jumps to a newer nginx: it fixes security flaws on top of the same `1.24.0` and raises the revision. That way you get the patches without changing how the program behaves.

With `-s` you see what an installation would do, without doing it:

```sh
$ apt install -s nginx
The following additional packages will be installed:
  nginx-common
The following NEW packages will be installed:
  nginx nginx-common
0 upgraded, 2 newly installed, 0 to remove and 6 not upgraded.
```

That last line is the one to always read, above all `to remove`. If you asked to install something and it says it will remove packages, stop and see which ones.

## Installing

```sh
$ sudo apt install nginx
0 upgraded, 2 newly installed, 0 to remove and 6 not upgraded.
Need to get 572 kB of archives.
After this operation, 1604 kB of additional disk space will be used.
Do you want to continue? [Y/n]
```

`Y` or Enter continues. In a script nobody can answer, so there you use `sudo apt-get install -y nginx`. `apt-get` is the version meant for scripts: its output doesn't change from one version to another, while `apt`'s may.

Among what it prints there is a line you already know how to read:

```sh
Created symlink /etc/systemd/system/multi-user.target.wants/nginx.service → /usr/lib/systemd/system/nginx.service.
```

It is the same thing `systemctl enable` does. On Ubuntu, installing a service normally **turns it on and leaves it enabled**:

```sh
$ systemctl is-active nginx
active
$ systemctl is-enabled nginx
enabled
```

So there is already a web server listening, with its factory configuration. Before installing a service on a machine exposed to the internet, think about who will be able to reach it.

## Whose file is this

You find a file and don't know what put it there. `dpkg -S` tells you:

```sh
$ dpkg -S /etc/nginx/nginx.conf
nginx-common: /etc/nginx/nginx.conf
```

If it answers `no path found matching pattern`, no package installed it: a program or a person created it.

The other way around, `dpkg -L` lists everything a package installed. It is the quick way to find where its configuration is:

```sh
$ dpkg -L nginx-common | grep /etc
/etc
/etc/default
/etc/default/nginx
/etc/init.d
/etc/init.d/nginx
/etc/logrotate.d
/etc/logrotate.d/nginx
/etc/nginx
```

`grep` lets through only the lines that contain that text. The list goes on, but something familiar already shows up: `/etc/logrotate.d/nginx`. That is why programs that arrive in packages rarely fill the disk with their logs.

## Removing

There are two ways, and the difference is the configuration:

| Command | Program | Configuration in `/etc` |
| --- | --- | --- |
| `apt remove` | goes away | stays |
| `apt purge` | goes away | goes away |

`remove` keeps it in case you install it again. See for yourself:

```sh
$ sudo apt remove nginx
The following package was automatically installed and is no longer required:
  nginx-common
Use 'apt autoremove' to remove it.
The following packages will be REMOVED:
  nginx
```

`nginx-common` arrived as a dependency and nobody needs it anymore. `autoremove` removes the ones left like that:

```sh
$ sudo apt autoremove
$ dpkg -l nginx-common
rc  nginx-common   1.24.0-2ubuntu7.23 all          small, powerful, scalable web/proxy server - common files
$ ls -d /etc/nginx
/etc/nginx
```

Before that line, `dpkg -l` prints a header. The two letters at the start are the state: `ii` is installed and `rc` means it was removed, but its configuration is still there. With `purge` it does go away:

```sh
$ sudo apt purge nginx-common
$ ls /etc/nginx
ls: cannot access '/etc/nginx': No such file or directory
```

Read `autoremove`'s list before accepting. If someone uses by hand something that arrived as a dependency, to `apt` it is still a leftover.

## What changed and when

`apt` writes down everything it does. When something failed "and nobody touched anything", start here:

```sh
$ grep Commandline /var/log/apt/history.log
Commandline: apt install nginx
Commandline: apt remove nginx
Commandline: apt autoremove
Commandline: apt purge nginx-common
```

Open the whole file with `less /var/log/apt/history.log` (quit with `q`) and you will see, for each change, the date and the exact versions. Compare that time with the first error in `journalctl`.

Not everything was done by a person. Ubuntu Server ships `unattended-upgrades`, which installs security updates on its own, and that is written down too.

If a package must not change unless you decide so, you hold it:

```sh
$ sudo apt-mark hold nginx
nginx set on hold.
$ apt-mark showhold
nginx
$ sudo apt-mark unhold nginx
Canceled hold on nginx.
```

While it is on hold it doesn't get security patches either. It is for buying time, not for forgetting about it.

## Two errors you will see

**You forgot `sudo`.** Installing writes to system folders:

```sh
$ apt install nginx
E: Could not open lock file /var/lib/dpkg/lock-frontend - open (13: Permission denied)
E: Unable to acquire the dpkg frontend lock (/var/lib/dpkg/lock-frontend), are you root?
```

The clue is at the end: `are you root?`.

**Another process is installing.** Only one can do it at a time, and they take turns with a lock file:

```sh
$ sudo apt install nginx
Waiting for cache lock: Could not get lock /var/lib/dpkg/lock-frontend. It is held by process 2160 (unattended-upgr)...
```

Wait. It is almost always `unattended-upgrades`, which finishes on its own. The message gives you the PID, so you can look at it with `ps -p 2160`. Don't delete the lock file or kill the process: if you cut it halfway, you can leave packages half installed.

## The order that works

1. `sudo apt update`, to ask with an up-to-date list.
2. `apt policy` to see which version you would get and from where.
3. `apt install -s` and read the `to remove` line.
4. Install, and if it is a service, check with `systemctl status` that it ended up the way you wanted.
5. If something fails later, `/var/log/apt/history.log` tells you what changed.

To leave your machine as it was, `sudo apt purge nginx nginx-common`. If you already had nginx before this lesson, don't remove it.
