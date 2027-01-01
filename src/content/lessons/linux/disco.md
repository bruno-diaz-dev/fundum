---
order: 6
title: Disco y logs
minutes: 25
summary: Cómo saber cuánto espacio queda, quién lo está ocupando y cómo evitar que un log llene el servidor.
why: Cuando un disco se llena, fallan a la vez cosas que no parecen relacionadas, porque casi todos los programas necesitan escribir algo. Es una de las averías más comunes y de las más fáciles de encontrar si haces las preguntas en orden, primero cuánto queda y después quién lo ocupa.
testedWith:
  - Ubuntu 24.04 LTS
  - coreutils 9.4
  - logrotate 3.21.0
sources:
  - https://manpages.ubuntu.com/manpages/noble/man1/df.1.html
  - https://manpages.ubuntu.com/manpages/noble/man1/du.1.html
  - https://manpages.ubuntu.com/manpages/noble/man1/sort.1.html
  - https://manpages.ubuntu.com/manpages/noble/man1/truncate.1.html
  - https://manpages.ubuntu.com/manpages/noble/man8/logrotate.8.html
---

## Cuánto queda

`df` responde por cada disco completo. La opción `-h` muestra los tamaños en K, M y G:

```sh
$ df -h /
Filesystem      Size  Used Avail Use% Mounted on
/dev/sdd       1007G  8.3G  948G   1% /
```

Lo que importa es `Use%` y `Mounted on`, la carpeta donde empieza ese disco. Un servidor puede tener varios, y que uno esté vacío no ayuda al que está lleno. Sin argumentos, `df -h` los muestra todos.

Cuando un disco llega al 100%, los programas que intentan escribir reciben este error del sistema:

```sh
No space left on device
```

Algunos lo muestran con su número, `Errno 28`. Es el mismo error.

## Quién lo ocupa

`df` dice cuánto, pero no quién. Para eso está `du`, que mide carpetas. Crea unas de práctica:

```sh
mkdir -p practica/app practica/cache practica/web
fallocate -l 300M practica/app/app.log
fallocate -l 12M practica/cache/datos.bin
echo hola > practica/web/index.html
```

`fallocate` reserva un archivo del tamaño que le pidas, útil para practicar. Ahora mide:

```sh
$ du -sh practica/*
301M    practica/app
13M     practica/cache
8.0K    practica/web
```

A `du` le das una **carpeta**, no el nombre del disco. En la salida de `df` hay dos columnas que se confunden: `Filesystem` es el disco, como `/dev/sdd`, y `Mounted on` es la carpeta donde están sus archivos. La que le sirve a `du` es la segunda, así que para ese disco empiezas en `/`.

Si no le das ninguna, `du` mide la carpeta donde estás parado, que casi nunca es la que buscas.

`-s` da un solo total por carpeta en lugar de listar todo lo que hay dentro, y el `*` lo reemplaza el shell por cada cosa que hay en `practica`.

Con muchas carpetas conviene ordenar. El símbolo `|` le pasa la salida de un comando al siguiente, y `sort -h` ordena tamaños como estos:

```sh
$ du -sh practica/* | sort -h
8.0K    practica/web
13M     practica/cache
301M    practica/app
```

Lo más grande queda al final, justo encima de tu prompt.

En un servidor de verdad se busca igual, de arriba hacia abajo. Empiezas en la raíz y bajas por la carpeta más grande hasta llegar al archivo:

```sh
sudo du -sh /*
sudo du -sh /usr/*
sudo du -sh /usr/lib/*
```

Ahí necesitas `sudo`, porque `du` no puede medir las carpetas que tu usuario no puede leer y el total sale incompleto.

## Liberar espacio de un log en uso

Ya viste que borrar un archivo que un proceso tiene abierto no libera su espacio. Para un log en uso, lo que quieres es vaciarlo:

```sh
$ truncate -s 0 practica/app/app.log
$ ls -lh practica/app
total 0
-rw-r--r-- 1 admin admin 0 Jan  1 02:04 app.log
```

`-s 0` lo deja en cero bytes. El archivo sigue siendo el mismo, así que el programa puede seguir escribiendo en él.

Lo que había dentro se pierde. Antes de vaciar un log, lee lo que necesites de él, porque puede ser la única explicación de lo que pasó.

## Que no vuelva a pasar

Vaciar un log es quitar el agua del piso. Cerrar la llave es **rotarlo**: cada cierto tiempo se guarda el log actual con otro nombre, se comprime, y se borran los más viejos. En Ubuntu lo hace `logrotate`, una vez al día.

Cada programa deja su regla en `/etc/logrotate.d`:

```sh
$ ls /etc/logrotate.d
alternatives  apport  apt  btmp  cloud-init  dpkg  landscape-client  rsyslog  ubuntu-pro-client  unattended-upgrades  wtmp
```

Los programas que instalas con paquetes suelen traer la suya. Los que escribe tu equipo no, y por eso son los que llenan discos. Una regla se ve así, y `cat` te muestra la de cualquier programa:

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

| Línea | Qué pide |
| --- | --- |
| `daily` | rotar cada día |
| `rotate 7` | guardar los últimos 7 y borrar los anteriores |
| `compress` | comprimir los que ya se rotaron |
| `missingok` | no fallar si el log no existe |
| `notifempty` | no rotar un log vacío |
| `copytruncate` | copiar el log y vaciar el original, para no tener que reiniciar el programa |

Con `copytruncate` se pueden perder las líneas que se escriban justo entre la copia y el vaciado. Si tu programa sabe volver a abrir su log cuando se lo pides, es mejor usar eso.

Si `cat` responde `No such file or directory`, ese programa no tiene regla con ese nombre, y probablemente nadie está rotando su log.

## El orden que funciona

1. El servicio falla: `systemctl status` y lee su error.
2. Habla de espacio: `df -h` y busca el disco lleno.
3. `sudo du -sh` de carpeta en carpeta hasta el culpable.
4. Pregunta por qué creció antes de tocarlo.
5. Libera espacio, reinicia el servicio y comprueba con `status`.

Borra lo de práctica con `rm -r practica`. En el lab que sigue te toca hacerlo en un servidor que ya se cayó.
