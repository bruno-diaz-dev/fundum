---
title: Pipes and redirection
summary: How to send a command's output to a file or to another command, and why errors take a different path.
why: No single command answers "how many errors were there last night". You answer it by joining two or three small ones. And when a script saves its log but the errors are missing from it, it is almost always because someone redirected only half of the output.
---

## A log to practice with

Create a folder and a small file. Everything below uses this log:

```sh
mkdir practice
cd practice
nano api.log
```

```text
10:02:11 INFO order 4811 created
10:02:15 ERROR order 4812 no connection to the database
10:02:19 INFO order 4813 created
10:02:24 ERROR order 4814 no connection to the database
10:02:31 WARN order 4815 took 2.4s
10:02:38 INFO order 4816 created
```

## Every command has two outputs

Ask for one file that exists and one that doesn't:

```sh
$ ls api.log missing.log
ls: cannot access 'missing.log': No such file or directory
api.log
```

On the screen they look the same, but they came out through different paths. Every process is born with three open channels, and each one has a number:

| Number | Name | What for |
| --- | --- | --- |
| 0 | input (`stdin`) | what the command reads |
| 1 | output (`stdout`) | the result |
| 2 | errors (`stderr`) | warnings and errors |

They are separate so that an error doesn't get mixed with the data. If you save a list of files, you don't want a `cannot access` in the middle.

## Sending output to a file

`>` saves the result in a file instead of showing it:

```sh
$ ls api.log missing.log > output.txt
ls: cannot access 'missing.log': No such file or directory
$ cat output.txt
api.log
```

The error still came out on the screen, because `>` only moves channel 1. To move channel 2, put its number:

```sh
$ ls api.log missing.log > output.txt 2> errors.txt
$ cat errors.txt
ls: cannot access 'missing.log': No such file or directory
```

`>` **erases what was there**. To add at the end, use `>>`:

```sh
$ echo one > notes.txt
$ echo two > notes.txt
$ echo three >> notes.txt
$ cat notes.txt
two
three
```

The `one` was lost without any warning. With a file you care about, double-check which of the two you typed.

## Everything in the same file

For a script's log you want both outputs together:

```sh
$ ls api.log missing.log > all.txt 2>&1
$ cat all.txt
ls: cannot access 'missing.log': No such file or directory
api.log
```

`2>&1` reads "send 2 to where 1 goes **right now**". That is why the order matters. The other way around, 2 goes to the screen, which is where 1 was going, and only then does 1 go to the file:

```sh
$ ls api.log missing.log 2>&1 > wrong.txt
ls: cannot access 'missing.log': No such file or directory
```

That is how you get a log that is missing exactly the errors. In bash, `&> all.txt` does the same as the right form and has no order to get wrong.

## Throwing away what you don't want

`/dev/null` is a special file that discards everything it receives:

```sh
$ ls api.log missing.log 2> /dev/null
api.log
```

Use it when you know which error you are silencing and why it doesn't matter. If a script fails and says nothing, look for a `2> /dev/null`, because it may be hiding the cause.

## Connecting commands

The pipe, `|`, connects one command's output to the next one's input. `grep` lets through the lines that contain a text and `wc -l` counts lines:

```sh
$ grep ERROR api.log
10:02:15 ERROR order 4812 no connection to the database
10:02:24 ERROR order 4814 no connection to the database
$ grep ERROR api.log | wc -l
2
```

Build pipes like this, little by little: run the first command, see that it prints what you expect and only then add the next one.

Only channel 1 goes through the pipe:

```sh
$ ls api.log missing.log | wc -l
ls: cannot access 'missing.log': No such file or directory
1
$ ls api.log missing.log 2>&1 | wc -l
2
```

In the first case `wc` never saw the error. If `grep` doesn't find a message you are seeing on the screen, try `2>&1` before the pipe.

And a trap that costs dearly:

```sh
$ cat missing.log | wc -l
cat: missing.log: No such file or directory
0
```

That `0` doesn't mean "there are no lines", it means "I couldn't read". If the error had gone to `/dev/null`, you would see a perfectly believable zero.

## Seeing and saving at once

`tee` writes to a file and also lets everything through:

```sh
$ grep ERROR api.log | tee errors.log
10:02:15 ERROR order 4812 no connection to the database
10:02:24 ERROR order 4814 no connection to the database
```

With `tee -a` it adds instead of replacing. It is useful for watching a long process while it gets saved.

It also solves this error, which confuses almost everyone the first time:

```sh
$ sudo echo "mode=test" > /etc/app.conf
bash: /etc/app.conf: Permission denied
```

`sudo` only affects `echo`. The file is opened by your shell, which is still your user. With `tee`, the one opening the file is a program that does run with `sudo`:

```sh
echo "mode=test" | sudo tee /etc/app.conf
```

## Never read and write the same file

```sh
$ cp api.log copy.log
$ sort copy.log > copy.log
$ wc -l copy.log
0 copy.log
```

It ended up empty. The shell prepares redirections **before** starting the command, so `>` had already erased the file when `sort` opened it to read. Save under another name and then replace with `mv`:

```sh
sort api.log > sorted.log
mv sorted.log api.log
```

## What you take with you

| You type | What it does |
| --- | --- |
| `> file` | saves the result and erases what was there |
| `>> file` | adds it at the end |
| `2> file` | saves only the errors |
| `> file 2>&1` | saves both |
| `2> /dev/null` | discards the errors |
| `one \| two` | the result of `one` goes into `two` |
| `\| tee file` | shows it and saves it |

To clean up, leave the folder with `cd ..` and delete it with `rm -r practice`.
