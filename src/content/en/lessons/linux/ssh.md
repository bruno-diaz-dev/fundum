---
title: Connecting with SSH
summary: How to get into a server with keys instead of passwords, and what each error means when it won't let you in.
why: SSH is the door to almost every Linux server, and git, Ansible and many deployments use it underneath too. When it fails, each message points to a different place. Knowing how to read them tells you whether the problem is the network, the server or your key, without trying things at random.
---

## What it does

`ssh` opens a terminal on another machine, and everything that travels between the two is encrypted. There are two sides:

- The **client**, `ssh`, runs on your computer.
- The **server**, `sshd`, runs on the other one and waits for connections on port 22.

In the examples, `laptop` is your computer and `vm-jobs-01` the server. If you don't have a server to practice with, install the `openssh-server` package on your Ubuntu and use `localhost` instead of `vm-jobs-01`.

## The first time

```sh
$ ssh admin@vm-jobs-01
The authenticity of host 'vm-jobs-01 (10.89.0.2)' can't be established.
ED25519 key fingerprint is SHA256:2VV0dIZPpLquyjk4oWKu0Qe5gNVwB2xvwvNl133WssQ.
This key is not known by any other names.
Are you sure you want to continue connecting (yes/no/[fingerprint])?
```

It is not an error. Every server has its own key that identifies it, and this is its **fingerprint**. Your computer has never seen it, so it asks you whether this really is the server you want.

The right thing is to compare it with the one given by whoever runs the server, or with the one you see from your cloud's console:

```sh
ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub
```

If it matches, you answer `yes` and it is saved in `~/.ssh/known_hosts`. It won't ask you again. To leave the server, type `exit`.

## Keys instead of passwords

A password can be guessed, and any server exposed to the internet gets attempts all day long. A key can't be guessed. It is two files born together:

| File | What it is | Where it goes |
| --- | --- | --- |
| `id_ed25519` | the **private** key | it never leaves your computer |
| `id_ed25519.pub` | the **public** key | on every server you want to get into |

The public one is like a padlock: you can hand it out safely, because only the private one opens it.

Before creating one, see whether you already have one with `ls ~/.ssh`. If `id_ed25519` already exists, use it. If `ssh-keygen` asks you `Overwrite (y/n)?`, answer `n`: replacing it takes away your access to everything it opened.

```sh
$ ssh-keygen -t ed25519 -C admin@laptop
Generating public/private ed25519 key pair.
Enter file in which to save the key (/home/admin/.ssh/id_ed25519):
Enter passphrase (empty for no passphrase):
Enter same passphrase again:
Your identification has been saved in /home/admin/.ssh/id_ed25519
Your public key has been saved in /home/admin/.ssh/id_ed25519.pub
```

`-C` is just a label to recognize it later. The **passphrase** encrypts the private key's file: if someone takes it, it is useless to them without the passphrase. Set one.

Now copy the public one to the server. This time it does ask for the password:

```sh
$ ssh-copy-id admin@vm-jobs-01
admin@vm-jobs-01's password:

Number of key(s) added: 1
```

What it did was add a line to `~/.ssh/authorized_keys` **on the server**, the list of keys that can log in as that user. Taking someone's access away means deleting their line from there.

To avoid typing the passphrase on every connection, an **agent** remembers it for as long as your session lasts:

```sh
$ eval "$(ssh-agent)"
Agent pid 137
$ ssh-add
Enter passphrase for /home/admin/.ssh/id_ed25519:
Identity added: /home/admin/.ssh/id_ed25519 (admin@laptop)
```

## Name your servers

Create the file `~/.ssh/config` on your computer:

```sh
Host jobs
    HostName vm-jobs-01
    User admin
    IdentityFile ~/.ssh/id_ed25519
```

From now on `ssh jobs` is enough. You can also run a single command without staying inside, and copy files with `scp`:

```sh
$ ssh jobs hostname
vm-jobs-01
$ scp note.txt jobs:/tmp/
$ scp jobs:/tmp/note.txt copy.txt
```

Whatever has a `:` is on the server. The source goes first and the destination second.

## Reading the error

The message tells you how far you got:

| Message | What happened | Where to look |
| --- | --- | --- |
| `Could not resolve hostname` | the name doesn't exist | how you typed it, or DNS |
| `Connection timed out` | nobody answered | firewall, network, server turned off |
| `Connection refused` | the machine answered, but nothing listens on that port | whether `ssh` is running, or uses another port |
| `Permission denied` | you reached `sshd` and it didn't let you in | user, key and permissions |

The first three happen before the key, so changing it doesn't help. With `Permission denied`, the parentheses say what the server accepts:

```sh
admin@vm-jobs-01: Permission denied (publickey).
```

Here it only accepts keys. The first thing to check is the user: the same server with another user has another list of keys.

If that is right, `-v` narrates the conversation step by step. Among many lines, look for these:

```sh
$ ssh -v jobs
debug1: Connection established.
debug1: Offering public key: /home/admin/.ssh/id_ed25519 ED25519 SHA256:ycjx...
debug1: Server accepts key: /home/admin/.ssh/id_ed25519 ED25519 SHA256:ycjx...
Authenticated to vm-jobs-01 ([10.89.0.2]:22) using "publickey".
```

If there is no `Offering` with your key, your client is not using it. If it offers it and `Server accepts key` doesn't appear, the problem is on the server.

## Permissions that are too open

SSH refuses to use a private key others can read:

```sh
Permissions 0644 for '/home/admin/.ssh/id_ed25519' are too open.
It is required that your private key files are NOT accessible by others.
This private key will be ignored.
```

Fix it with `chmod 600 ~/.ssh/id_ed25519`.

The same happens on the server, but there the client only sees `Permission denied`. The reason stays in the server's log:

```sh
$ sudo journalctl -u ssh
sshd[273]: Authentication refused: bad ownership or modes for directory /home/admin/.ssh
```

The `.ssh` folder should be `700` and `authorized_keys` `600`, both owned by the user.

## The fingerprint changed

```sh
@    WARNING: REMOTE HOST IDENTIFICATION HAS CHANGED!     @
IT IS POSSIBLE THAT SOMEONE IS DOING SOMETHING NASTY!
...
Host key verification failed.
```

The server presented a fingerprint different from the one you saved. Most often it was recreated, or that IP now belongs to another machine. It is also exactly what you would see if someone got in the middle to impersonate it.

First confirm that the change was intentional and what the new fingerprint is. Only then delete the old one:

```sh
ssh-keygen -R vm-jobs-01
```

## Closing the door to passwords

Once your key works, the server doesn't need to accept passwords. Your own configuration goes in a separate file, `/etc/ssh/sshd_config.d/10-keys-only.conf`, with one line:

```sh
PasswordAuthentication no
```

A mistake here can lock you out. This order prevents it:

1. **Don't close the session you already have.** It is your way out if something goes wrong.
2. Check for typing mistakes. If `sudo sshd -t` prints nothing, it is fine.
3. Check which value really took effect:

   ```sh
   $ sudo sshd -T | grep ^passwordauthentication
   passwordauthentication no
   ```

4. Apply the change with `sudo systemctl restart ssh`. Open sessions stay alive.
5. Open **another** terminal and log in with your key. If it works, you can close the first one.

Step 3 is not redundant. Files are read in alphabetical order and **the first value that appears wins**, not the last. Some cloud servers ship a `50-cloud-init.conf` that allows passwords: if yours were called `99-keys.conf`, it would have no effect and nothing would warn you. That is why it starts with `10`.

## The order that works

1. Read the message: name, network, port or permission.
2. If it is `Permission denied`, check the user first.
3. `ssh -v` and see whether your key is offered and whether the server accepts it.
4. If it rejects it, the reason is in `journalctl -u ssh`, on the server.
5. Before changing `sshd`, leave a session open.
