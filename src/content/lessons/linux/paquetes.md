---
order: 8
title: Paquetes con apt
minutes: 25
summary: De dónde salen los programas de un servidor, cómo instalarlos, actualizarlos y quitarlos, y cómo saber qué cambió.
why: Casi todo lo que corre en un servidor llegó en un paquete. Cuando algo deja de funcionar «sin que nadie tocara nada», muchas veces se actualizó un paquete, y saber qué versión hay, de dónde vino y cuándo cambió te ahorra adivinar.
testedWith:
  - Ubuntu 24.04 LTS
  - apt 2.8.4
  - nginx 1.24.0
sources:
  - https://manpages.ubuntu.com/manpages/noble/man8/apt.8.html
  - https://manpages.ubuntu.com/manpages/noble/man8/apt-get.8.html
  - https://manpages.ubuntu.com/manpages/noble/man8/apt-mark.8.html
  - https://manpages.ubuntu.com/manpages/noble/man1/dpkg.1.html
  - https://manpages.ubuntu.com/manpages/noble/man1/dpkg-query.1.html
  - https://manpages.ubuntu.com/manpages/noble/man5/sources.list.5.html
---

## Qué es un paquete

Un paquete es un programa listo para instalar: sus archivos, su versión y la lista de otros paquetes que necesita, sus **dependencias**. En Ubuntu se manejan con dos herramientas:

- `dpkg` instala un paquete y recuerda qué archivos puso.
- `apt` trabaja encima: busca el paquete en internet, resuelve sus dependencias y se lo pasa a `dpkg`.

Para instalar usas `apt`. Para preguntar por lo que ya está instalado, `dpkg`.

Los paquetes vienen de **repositorios**, servidores con miles de ellos. La lista de los que usa tu máquina está en un archivo:

```sh
$ cat /etc/apt/sources.list.d/ubuntu.sources
Types: deb
URIs: http://archive.ubuntu.com/ubuntu/
Suites: noble noble-updates noble-backports
Components: main universe restricted multiverse
Signed-By: /usr/share/keyrings/ubuntu-archive-keyring.gpg
```

El tuyo tiene además comentarios y un segundo bloque, el de las actualizaciones de seguridad. `noble` es el nombre de Ubuntu 24.04. `Signed-By` es la llave con la que `apt` comprueba que los paquetes vienen de Ubuntu y nadie los cambió en el camino. Por eso agregar el repositorio de un desconocido es confiarle tu servidor: lo que publique se instala como `root`.

## Actualizar la lista no es actualizar los programas

`apt` no consulta el repositorio cada vez. Guarda una copia de la lista de paquetes, y `update` la renueva:

```sh
$ sudo apt update
6 packages can be upgraded. Run 'apt list --upgradable' to see them.
```

Antes imprime una línea por cada lista que descarga. Lo importante es que **`update` no instala nada**. Solo se entera de qué hay.

Si te lo saltas en una máquina nueva, pasa esto aunque el paquete exista:

```sh
$ sudo apt install nginx
E: Unable to locate package nginx
```

El mismo error sale si escribiste mal el nombre. Primero `update`, y si sigue, revisa cómo lo escribiste.

| Comando | Qué hace |
| --- | --- |
| `apt update` | renueva la lista de paquetes disponibles |
| `apt list --upgradable` | muestra cuáles tienen una versión nueva |
| `apt upgrade` | instala esas versiones nuevas |

## Ver antes de instalar

`policy` responde tres preguntas: qué versión tienes, cuál se instalaría y de dónde saldría.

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

`Installed: (none)` es que no lo tienes. `Candidate` es la que recibirías.

Fíjate en la versión. `1.24.0` es la de nginx, y lo que sigue al guion es la revisión de Ubuntu. Durante la vida de una versión LTS, Ubuntu casi nunca salta a un nginx más nuevo: corrige los fallos de seguridad sobre el mismo `1.24.0` y sube la revisión. Así recibes los parches sin que cambie cómo se comporta el programa.

Con `-s` ves lo que haría una instalación, sin hacerla:

```sh
$ apt install -s nginx
The following additional packages will be installed:
  nginx-common
The following NEW packages will be installed:
  nginx nginx-common
0 upgraded, 2 newly installed, 0 to remove and 6 not upgraded.
```

Esa última línea es la que hay que leer siempre, sobre todo `to remove`. Si pediste instalar algo y dice que va a quitar paquetes, detente y mira cuáles.

## Instalar

```sh
$ sudo apt install nginx
0 upgraded, 2 newly installed, 0 to remove and 6 not upgraded.
Need to get 572 kB of archives.
After this operation, 1604 kB of additional disk space will be used.
Do you want to continue? [Y/n]
```

Con `Y` o Enter sigue. En un script nadie puede contestar, así que ahí se usa `sudo apt-get install -y nginx`. `apt-get` es la versión pensada para scripts: su salida no cambia de una versión a otra, y la de `apt` sí puede cambiar.

Entre lo que imprime aparece una línea que ya sabes leer:

```sh
Created symlink /etc/systemd/system/multi-user.target.wants/nginx.service → /usr/lib/systemd/system/nginx.service.
```

Es lo mismo que hace `systemctl enable`. En Ubuntu, instalar un servicio normalmente **lo enciende y lo deja habilitado**:

```sh
$ systemctl is-active nginx
active
$ systemctl is-enabled nginx
enabled
```

O sea que ya hay un servidor web escuchando, con la configuración de fábrica. Antes de instalar un servicio en una máquina expuesta a internet, piensa quién podrá llegar a él.

## De quién es este archivo

Encuentras un archivo y no sabes qué lo puso ahí. `dpkg -S` te lo dice:

```sh
$ dpkg -S /etc/nginx/nginx.conf
nginx-common: /etc/nginx/nginx.conf
```

Si responde `no path found matching pattern`, ningún paquete lo instaló: lo creó un programa o una persona.

Al revés, `dpkg -L` lista todo lo que instaló un paquete. Es la forma rápida de encontrar dónde está su configuración:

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

`grep` deja pasar solo las líneas que contienen ese texto. La lista sigue, pero ya se ve algo conocido: `/etc/logrotate.d/nginx`. Por eso los programas que llegan en paquetes rara vez llenan el disco con sus logs.

## Quitar

Hay dos formas, y la diferencia es la configuración:

| Comando | Programa | Configuración en `/etc` |
| --- | --- | --- |
| `apt remove` | se va | se queda |
| `apt purge` | se va | se va |

`remove` la conserva por si vuelves a instalarlo. Compruébalo:

```sh
$ sudo apt remove nginx
The following package was automatically installed and is no longer required:
  nginx-common
Use 'apt autoremove' to remove it.
The following packages will be REMOVED:
  nginx
```

`nginx-common` llegó como dependencia y ya nadie la necesita. `autoremove` quita las que quedaron así:

```sh
$ sudo apt autoremove
$ dpkg -l nginx-common
rc  nginx-common   1.24.0-2ubuntu7.23 all          small, powerful, scalable web/proxy server - common files
$ ls -d /etc/nginx
/etc/nginx
```

Antes de esa línea `dpkg -l` imprime un encabezado. Las dos letras del inicio son el estado: `ii` es instalado y `rc` es que se quitó, pero su configuración sigue ahí. Con `purge` sí desaparece:

```sh
$ sudo apt purge nginx-common
$ ls /etc/nginx
ls: cannot access '/etc/nginx': No such file or directory
```

Lee la lista de `autoremove` antes de aceptar. Si alguien usa a mano algo que llegó como dependencia, para `apt` sobra igual.

## Qué cambió y cuándo

`apt` anota todo lo que hace. Cuando algo falló «sin que nadie tocara nada», empieza por aquí:

```sh
$ grep Commandline /var/log/apt/history.log
Commandline: apt install nginx
Commandline: apt remove nginx
Commandline: apt autoremove
Commandline: apt purge nginx-common
```

Abre el archivo completo con `less /var/log/apt/history.log` (sales con `q`) y verás, en cada cambio, la fecha y las versiones exactas. Compara esa hora con la del primer error en `journalctl`.

No todo lo hizo una persona. Ubuntu Server trae `unattended-upgrades`, que instala solo las actualizaciones de seguridad, y también queda anotado.

Si un paquete no debe cambiar sin que tú lo decidas, lo fijas:

```sh
$ sudo apt-mark hold nginx
nginx set on hold.
$ apt-mark showhold
nginx
$ sudo apt-mark unhold nginx
Canceled hold on nginx.
```

Mientras está fijado tampoco recibe parches de seguridad. Es para ganar tiempo, no para olvidarlo.

## Dos errores que vas a ver

**Te faltó `sudo`.** Instalar escribe en carpetas del sistema:

```sh
$ apt install nginx
E: Could not open lock file /var/lib/dpkg/lock-frontend - open (13: Permission denied)
E: Unable to acquire the dpkg frontend lock (/var/lib/dpkg/lock-frontend), are you root?
```

La pista está al final: `are you root?`.

**Otro proceso está instalando.** Solo puede hacerlo uno a la vez, y se turnan con un archivo de bloqueo:

```sh
$ sudo apt install nginx
Waiting for cache lock: Could not get lock /var/lib/dpkg/lock-frontend. It is held by process 2160 (unattended-upgr)...
```

Espera. Casi siempre es `unattended-upgrades`, que termina solo. El mensaje te da el PID, así que puedes verlo con `ps -p 2160`. No borres el archivo de bloqueo ni mates el proceso: si lo cortas a la mitad, puedes dejar paquetes a medio instalar.

## El orden que funciona

1. `sudo apt update`, para preguntar con la lista al día.
2. `apt policy` para ver qué versión recibirías y de dónde.
3. `apt install -s` y lee la línea de `to remove`.
4. Instala, y si es un servicio, revisa con `systemctl status` que quedó como querías.
5. Si algo falla después, `/var/log/apt/history.log` te dice qué cambió.

Para dejar tu máquina como estaba, `sudo apt purge nginx nginx-common`. Si ya tenías nginx antes de esta lección, no lo quites.
