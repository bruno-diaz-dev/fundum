---
order: 9
title: Conectarse con SSH
minutes: 30
summary: Cómo entrar a un servidor con llaves en lugar de contraseñas, y qué significa cada error cuando no te deja pasar.
why: SSH es la puerta de casi todos los servidores Linux, y también la usan por debajo git, Ansible y muchos despliegues. Cuando falla, cada mensaje apunta a un lugar distinto. Saber leerlos te dice si el problema es la red, el servidor o tu llave, sin probar cosas al azar.
testedWith:
  - Ubuntu 24.04 LTS
  - OpenSSH 9.6p1
sources:
  - https://manpages.ubuntu.com/manpages/noble/man1/ssh.1.html
  - https://manpages.ubuntu.com/manpages/noble/man1/ssh-keygen.1.html
  - https://manpages.ubuntu.com/manpages/noble/man1/ssh-copy-id.1.html
  - https://manpages.ubuntu.com/manpages/noble/man5/ssh_config.5.html
  - https://manpages.ubuntu.com/manpages/noble/man5/sshd_config.5.html
---

## Qué hace

`ssh` abre una terminal en otra máquina, y todo lo que viaja entre las dos va cifrado. Hay dos lados:

- El **cliente**, `ssh`, corre en tu computadora.
- El **servidor**, `sshd`, corre en la otra y espera conexiones en el puerto 22.

En los ejemplos, `laptop` es tu computadora y `vm-jobs-01` el servidor. Si no tienes un servidor para practicar, instala el paquete `openssh-server` en tu Ubuntu y usa `localhost` en lugar de `vm-jobs-01`.

## La primera vez

```sh
$ ssh admin@vm-jobs-01
The authenticity of host 'vm-jobs-01 (10.89.0.2)' can't be established.
ED25519 key fingerprint is SHA256:2VV0dIZPpLquyjk4oWKu0Qe5gNVwB2xvwvNl133WssQ.
This key is not known by any other names.
Are you sure you want to continue connecting (yes/no/[fingerprint])?
```

No es un error. Cada servidor tiene una llave propia que lo identifica, y esa es su **huella**. Tu computadora nunca la ha visto, así que te pregunta si de verdad es el servidor que buscas.

Lo correcto es compararla con la que te da quien administra el servidor, o con la que ves desde la consola de tu nube:

```sh
ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub
```

Si coincide, contestas `yes` y queda guardada en `~/.ssh/known_hosts`. Ya no te vuelve a preguntar. Para salir del servidor, escribe `exit`.

## Llaves en lugar de contraseñas

Una contraseña se puede adivinar, y a cualquier servidor expuesto a internet le llegan intentos todo el día. Una llave no se adivina. Son dos archivos que nacen juntos:

| Archivo | Qué es | Dónde va |
| --- | --- | --- |
| `id_ed25519` | la llave **privada** | no sale de tu computadora, nunca |
| `id_ed25519.pub` | la llave **pública** | en cada servidor al que quieras entrar |

La pública es como un candado: puedes repartirla sin riesgo, porque solo la privada lo abre.

Antes de crear una, mira si ya tienes con `ls ~/.ssh`. Si ya existe `id_ed25519`, úsala. Si `ssh-keygen` te pregunta `Overwrite (y/n)?`, contesta `n`: reemplazarla te quita el acceso a todo lo que abría.

```sh
$ ssh-keygen -t ed25519 -C admin@laptop
Generating public/private ed25519 key pair.
Enter file in which to save the key (/home/admin/.ssh/id_ed25519):
Enter passphrase (empty for no passphrase):
Enter same passphrase again:
Your identification has been saved in /home/admin/.ssh/id_ed25519
Your public key has been saved in /home/admin/.ssh/id_ed25519.pub
```

`-C` es solo una etiqueta para reconocerla después. La **frase** cifra el archivo de la privada: si alguien se lo lleva, sin la frase no le sirve. Ponle una.

Ahora copia la pública al servidor. Esta vez sí te pide la contraseña:

```sh
$ ssh-copy-id admin@vm-jobs-01
admin@vm-jobs-01's password:

Number of key(s) added: 1
```

Lo que hizo fue agregar una línea a `~/.ssh/authorized_keys` **en el servidor**, la lista de llaves que pueden entrar con ese usuario. Quitarle el acceso a alguien es borrar su línea de ahí.

Para no escribir la frase en cada conexión, un **agente** la recuerda mientras dure tu sesión:

```sh
$ eval "$(ssh-agent)"
Agent pid 137
$ ssh-add
Enter passphrase for /home/admin/.ssh/id_ed25519:
Identity added: /home/admin/.ssh/id_ed25519 (admin@laptop)
```

## Ponle nombre a tus servidores

Crea el archivo `~/.ssh/config` en tu computadora:

```sh
Host jobs
    HostName vm-jobs-01
    User admin
    IdentityFile ~/.ssh/id_ed25519
```

Desde ahora basta con `ssh jobs`. También puedes correr un solo comando sin quedarte dentro, y copiar archivos con `scp`:

```sh
$ ssh jobs hostname
vm-jobs-01
$ scp nota.txt jobs:/tmp/
$ scp jobs:/tmp/nota.txt copia.txt
```

Lo que lleva `:` está en el servidor. Primero va el origen y después el destino.

## Leer el error

El mensaje te dice hasta dónde llegaste:

| Mensaje | Qué pasó | Dónde buscar |
| --- | --- | --- |
| `Could not resolve hostname` | el nombre no existe | cómo lo escribiste, o el DNS |
| `Connection timed out` | nadie contestó | firewall, red, servidor apagado |
| `Connection refused` | la máquina contestó, pero nada escucha en ese puerto | si corre `ssh`, o si usa otro puerto |
| `Permission denied` | llegaste a `sshd` y no te dejó entrar | usuario, llave y permisos |

Los tres primeros son antes de la llave, así que cambiarla no ayuda. Con `Permission denied`, el paréntesis dice qué acepta el servidor:

```sh
admin@vm-jobs-01: Permission denied (publickey).
```

Aquí solo acepta llaves. Lo primero que hay que revisar es el usuario: el mismo servidor con otro usuario tiene otra lista de llaves.

Si eso está bien, `-v` cuenta la conversación paso a paso. Entre muchas líneas, busca estas:

```sh
$ ssh -v jobs
debug1: Connection established.
debug1: Offering public key: /home/admin/.ssh/id_ed25519 ED25519 SHA256:ycjx...
debug1: Server accepts key: /home/admin/.ssh/id_ed25519 ED25519 SHA256:ycjx...
Authenticated to vm-jobs-01 ([10.89.0.2]:22) using "publickey".
```

Si no hay `Offering` con tu llave, tu cliente no la está usando. Si la ofrece y no aparece `Server accepts key`, el problema está en el servidor.

## Permisos demasiado abiertos

SSH se niega a usar una llave privada que otros puedan leer:

```sh
Permissions 0644 for '/home/admin/.ssh/id_ed25519' are too open.
It is required that your private key files are NOT accessible by others.
This private key will be ignored.
```

Se arregla con `chmod 600 ~/.ssh/id_ed25519`.

En el servidor pasa lo mismo, pero ahí el cliente solo ve `Permission denied`. La razón queda en el log del servidor:

```sh
$ sudo journalctl -u ssh
sshd[273]: Authentication refused: bad ownership or modes for directory /home/admin/.ssh
```

La carpeta `.ssh` va en `700` y `authorized_keys` en `600`, las dos a nombre del usuario.

## La huella cambió

```sh
@    WARNING: REMOTE HOST IDENTIFICATION HAS CHANGED!     @
IT IS POSSIBLE THAT SOMEONE IS DOING SOMETHING NASTY!
...
Host key verification failed.
```

El servidor presentó una huella distinta a la que guardaste. Lo más común es que lo hayan recreado, o que esa IP ahora sea de otra máquina. También es justo lo que verías si alguien se pusiera en medio para hacerse pasar por él.

Primero confirma que el cambio fue a propósito y cuál es la huella nueva. Solo entonces borra la vieja:

```sh
ssh-keygen -R vm-jobs-01
```

## Cerrar la entrada con contraseña

Cuando tu llave ya funciona, el servidor no necesita aceptar contraseñas. La configuración propia va en un archivo aparte, `/etc/ssh/sshd_config.d/10-solo-llaves.conf`, con una línea:

```sh
PasswordAuthentication no
```

Un error aquí te puede dejar fuera. Este orden lo evita:

1. **No cierres la sesión que ya tienes.** Es tu salida si algo sale mal.
2. Revisa que no haya errores de escritura. Si `sudo sshd -t` no imprime nada, está bien.
3. Revisa qué valor quedó de verdad:

   ```sh
   $ sudo sshd -T | grep ^passwordauthentication
   passwordauthentication no
   ```

4. Aplica el cambio con `sudo systemctl restart ssh`. Las sesiones abiertas siguen vivas.
5. Abre **otra** terminal y entra con tu llave. Si funciona, ya puedes cerrar la primera.

El paso 3 no sobra. Los archivos se leen en orden alfabético y **gana el primer valor que aparece**, no el último. Algunos servidores de nube traen un `50-cloud-init.conf` que permite contraseñas: si el tuyo se llamara `99-llaves.conf`, no tendría ningún efecto y nada te avisaría. Por eso empieza con `10`.

## El orden que funciona

1. Lee el mensaje: nombre, red, puerto o permiso.
2. Si es `Permission denied`, revisa primero el usuario.
3. `ssh -v` y busca si tu llave se ofrece y si el servidor la acepta.
4. Si la rechaza, la razón está en `journalctl -u ssh`, en el servidor.
5. Antes de cambiar `sshd`, deja una sesión abierta.
