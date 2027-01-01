---
title: Reading logs with journalctl
summary: How to get from thousands of lines to the five that explain why something failed.
why: A log is all that is left of what happened at three in the morning. It almost always has the answer, but mixed with thousands of lines that don't matter. Knowing how to filter by service and by time is the difference between reading the cause and guessing it.
---

## Where logs come from

Everything a service prints is collected by systemd and stored in the **journal**, one record for the whole system. Next to each line it notes which service wrote it, at what time and with which PID. It is not a text file, so it is read with its own command, `journalctl`.

Without options it shows everything, oldest first. That is almost never what you want.

## Start with the service

`-u` filters by unit. This example service, `orders`, doesn't stay up:

```sh
$ journalctl -u orders
Jan 01 12:15:19 vm-jobs-01 systemd[1]: Started orders.service - Orders API.
Jan 01 12:15:19 vm-jobs-01 run.sh[669]: starting
Jan 01 12:15:19 vm-jobs-01 run.sh[669]: reading /etc/orders/config.yaml
Jan 01 12:15:19 vm-jobs-01 run.sh[669]: config.yaml does not set timeout, using 30s
Jan 01 12:15:20 vm-jobs-01 run.sh[669]: cannot connect to the database at 10.0.2.15:5432
Jan 01 12:15:20 vm-jobs-01 systemd[1]: orders.service: Main process exited, code=exited, status=1/FAILURE
Jan 01 12:15:20 vm-jobs-01 systemd[1]: orders.service: Failed with result 'exit-code'.
Jan 01 12:15:22 vm-jobs-01 systemd[1]: orders.service: Scheduled restart job, restart counter is at 1.
```

Each line gives the time, the machine, who is speaking and what they say. Look at who is speaking, because there are two voices here:

- **`run.sh`** is the program. It knows why it failed.
- **`systemd`** is the supervisor. It only knows that the process ended.

"Failed with result 'exit-code'" is the consequence. The cause is right before it, in the last line the program wrote: it could not connect to the database.

If the result doesn't fit on the screen, it opens in a viewer: move with the arrow keys, search with `/` and quit with `q`.

## Narrow down by time

A service that has been up for months has too much to read. You almost always know roughly when the problem started:

| Option | What it shows |
| --- | --- |
| `-n 20` | the last 20 lines |
| `-e` | everything, but opens the viewer at the end |
| `-f` | new lines as they arrive; Ctrl+C to quit |
| `--since "10 min ago"` | the last 10 minutes |
| `--since "2027-01-01 03:00" --until "2027-01-01 03:30"` | only that half hour |
| `-b` | since the server last booted |
| `-b -1` | the previous boot |

They can be combined. To see what `orders` did around three o'clock:

```sh
journalctl -u orders --since "2027-01-01 03:00" --until "2027-01-01 03:30"
```

`-b -1` is the one you need when the server rebooted on its own: the interesting part is the last thing that happened **before** it went down.

Times are in the server's time zone, which may not be yours. With `-o short-iso` each line includes the offset from UTC:

```sh
$ journalctl -u orders -n 1 -o short-iso
2027-01-01T12:15:23-06:00 vm-jobs-01 systemd[1]: Stopped orders.service - Orders API.
```

## Narrow down by severity or by text

Every line has a priority. `-p err` leaves only errors and anything more serious:

```sh
$ journalctl -u orders -p err
Jan 01 12:15:20 vm-jobs-01 run.sh[669]: cannot connect to the database at 10.0.2.15:5432
Jan 01 12:15:23 vm-jobs-01 run.sh[676]: cannot connect to the database at 10.0.2.15:5432
```

It helps a lot, with a catch: it works if the program tells the journal how serious each line is, as this one does. Many don't, and then everything they print is stored as normal information, errors included. **An empty `-p err` doesn't prove there are no errors.**

To search by text, use `-g`:

```sh
journalctl -u orders -g "database"
```

And if you drop `-u`, `journalctl -p err -b` gives you the errors of the whole server since it booted. It is a good first look at a machine you don't know.

## When nothing comes out

```sh
$ journalctl -u orderz
-- No entries --
```

The service is called `orders`. `journalctl` doesn't warn you that `orderz` doesn't exist, it only says it has no lines from it. Before concluding there are no logs, check:

1. **The name.** `systemctl status` does tell you if the unit doesn't exist.
2. **The dates.** Your `--since` may start after the problem.
3. **Your permissions.** To see the system's logs you need `sudo` or to be in the `adm` or `systemd-journal` group.
4. **The program.** Some write to their own file, almost always inside `/var/log`, and the journal doesn't reach there.

For a log in a file, `tail -n 20 file` shows the end and `tail -f file` follows it live.

## How much it keeps

The journal doesn't grow forever, it deletes the oldest entries when it reaches its limit. To find out how much it takes up:

```sh
$ journalctl --disk-usage
Archived and active journals take up 363.7M in the file system.
```

That also means an error from months ago may be gone. If you are going to investigate something, save the lines you care about early:

```sh
journalctl -u orders --since "1 hour ago" > orders.log
```

The `>` sends the output to a file instead of the screen. Review it before sharing it, because logs often carry addresses, users and sometimes passwords.

## The order that works

1. `systemctl status` to know how it is and since when.
2. `journalctl -u` with `--since` a little before that time.
3. Look for the **first** error, not the last one. The others are usually a consequence.
4. Read what the program said before reading what systemd said.
