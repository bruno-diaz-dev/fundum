---
title: Services with systemd
summary: Who keeps a service up when nobody is watching, and how to read what it tells you when it can't.
why: A useful server has programs that must start on their own, stay up and come back if they fail. On Ubuntu that job belongs to systemd. When someone tells you "the service is down", systemd is the first one to ask, and half of the diagnosis is already in its answer.
---

## Why you need a supervisor

In the previous lesson you left a process in the background with `&`. Nobody watches it: if it fails, it stays down, and if the server reboots, it doesn't come back.

systemd is the process with PID 1, the first one to start and the one that starts all the others. You describe a service in a file and it takes care of starting it, watching it, keeping what it writes and stopping it in order. That file is called a **unit**.

## Your first service

This script is the whole program. Save it as `/opt/heartbeat/run.sh`:

```sh
#!/bin/bash
echo "starting"
while true; do echo "still here"; sleep 5; done
```

```sh
sudo mkdir -p /opt/heartbeat
sudo nano /opt/heartbeat/run.sh
sudo chmod +x /opt/heartbeat/run.sh
```

And this is its unit, in `/etc/systemd/system/heartbeat.service`. Change `admin` to your user:

```ini
[Unit]
Description=Practice heartbeat

[Service]
User=admin
ExecStart=/opt/heartbeat/run.sh
Restart=on-failure
RestartSec=2

[Install]
WantedBy=multi-user.target
```

| Line | What it decides |
| --- | --- |
| `User=` | which user it runs as; if you leave it out, it runs as `root` |
| `ExecStart=` | what to run, with the full path |
| `Restart=on-failure` | bring it back if it fails, but not if it ended well |
| `RestartSec=2` | how long to wait before trying again |
| `WantedBy=` | at which point of the boot it comes in; `multi-user.target` is the server ready to work |

## Starting now is not starting always

```sh
$ sudo systemctl daemon-reload
$ sudo systemctl enable --now heartbeat
Created symlink /etc/systemd/system/multi-user.target.wants/heartbeat.service → /etc/systemd/system/heartbeat.service.
```

`daemon-reload` makes systemd read the unit files again. Do it every time you edit one; if you forget, it keeps using the previous version.

The second line does two different things, and mixing them up is a classic mistake:

| Command | Right now | On the next boot |
| --- | --- | --- |
| `start` | starts it | changes nothing |
| `enable` | changes nothing | will start it |
| `enable --now` | starts it | will start it |

A service with `start` but without `enable` works perfectly until someone reboots the server. What `enable` does is exactly what you see in the output: it creates a link in the list of things started at boot.

## Reading status

```sh
$ systemctl status heartbeat
● heartbeat.service - Practice heartbeat
     Loaded: loaded (/etc/systemd/system/heartbeat.service; enabled; preset: enabled)
     Active: active (running) since Fri 2027-01-01 02:02:36 UTC; 733ms ago
   Main PID: 2563 (run.sh)
      Tasks: 2 (limit: 9352)
     Memory: 592.0K (peak: 1.1M)
        CPU: 4ms
     CGroup: /system.slice/heartbeat.service
             ├─2563 /bin/bash /opt/heartbeat/run.sh
             └─2577 sleep 5

Jan 01 02:02:36 vm-jobs-01 systemd[1]: Started heartbeat.service - Practice heartbeat.
Jan 01 02:02:36 vm-jobs-01 run.sh[2563]: starting
Jan 01 02:02:36 vm-jobs-01 run.sh[2563]: still here
```

Read it in this order:

1. **`Active`**: how it is and since when. If it says it has been up for seconds and nobody touched it, it is restarting on its own.
2. **`Loaded`**: which file it is using, and whether it says `enabled` or `disabled`.
3. **`CGroup`**: every process of the service, not just the main one. systemd groups them so it can stop them together.
4. **The last lines**: the latest thing the program said. Everything your script prints ends up there.

## Watch it come back

Kill the process by force and ask right away:

```sh
$ sudo kill -9 2563
$ systemctl status heartbeat
● heartbeat.service - Practice heartbeat
     Loaded: loaded (/etc/systemd/system/heartbeat.service; enabled; preset: enabled)
     Active: activating (auto-restart) (Result: signal) since Fri 2027-01-01 02:02:37 UTC; 316ms ago
    Process: 2563 ExecStart=/opt/heartbeat/run.sh (code=killed, signal=KILL)
   Main PID: 2563 (code=killed, signal=KILL)
        CPU: 6ms
```

It is waiting out the 2 seconds of `RestartSec`. Then it goes back to `active (running)`, with a different PID.

With `sudo systemctl stop heartbeat` it doesn't come back, because you asked for it. systemd sends `SIGTERM`, waits up to 90 seconds on Ubuntu unless the unit says otherwise, and only then uses `SIGKILL`. It is the same ladder from the signals lesson.

## A quiet restart doesn't mean it works

Imagine the program fails as soon as it starts:

```sh
$ sudo systemctl restart heartbeat
$ systemctl is-active heartbeat
failed
```

`restart` printed nothing, and yet the service is down. In a simple service like this one, systemd considers the start good as soon as it creates the process, and doesn't wait to see whether it survives. Other service types do report when they are ready, but you can't count on it.

The rule is short: after every `restart`, a `status`.

## When it doesn't stay up

`status` also tells you why it failed, on the `Process` line:

| What you see | What happened | Where to look |
| --- | --- | --- |
| `status=1/FAILURE` | the program started and exited with an error | its messages, at the end of `status` |
| `status=203/EXEC` | systemd could not run the file | the `ExecStart` path and the `x` permission |
| `status=217/USER` | it could not use the given user | that the one in `User=` exists |
| `signal=KILL` | someone killed it by force | whether memory ran out |

If it fails many times in a row, systemd stops trying:

```sh
heartbeat.service: Scheduled restart job, restart counter is at 4.
heartbeat.service: Start request repeated too quickly.
heartbeat.service: Failed with result 'exit-code'.
```

The normal limit is 5 starts in 10 seconds. "Repeated too quickly" is not the cause, it is the consequence. The real error is further up, in the first attempt.

And if you misspell an option, systemd ignores it and carries on. To find it, check the file:

```sh
$ systemd-analyze verify /etc/systemd/system/heartbeat.service
/etc/systemd/system/heartbeat.service:6: Unknown key name 'Restrat' in section 'Service', ignoring.
```

## Changing a service that isn't yours

The units a package installs live in `/usr/lib/systemd/system`. Don't edit them there, because the next update wipes your change. Use `edit`:

```sh
sudo systemctl edit cron
```

It opens a separate file where you write only what you want to change, and when you save, it reloads the configuration for you. The change applies when you restart the service. With `systemctl cat cron` you see the original unit and your changes together.

## Clean up what you created

```sh
sudo systemctl disable --now heartbeat
sudo rm /etc/systemd/system/heartbeat.service
sudo rm -r /opt/heartbeat
sudo systemctl daemon-reload
```

`disable --now` is the opposite of `enable --now`: it stops it and removes it from the boot.
