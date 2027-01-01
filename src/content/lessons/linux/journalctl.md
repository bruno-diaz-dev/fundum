---
order: 5
title: Leer logs con journalctl
minutes: 25
summary: Cómo pasar de miles de líneas a las cinco que explican por qué algo falló.
why: Un log es lo único que queda de lo que pasó a las tres de la mañana. Casi siempre tiene la respuesta, pero mezclada con miles de líneas que no importan. Saber filtrar por servicio y por hora es la diferencia entre leer la causa y adivinarla.
testedWith:
  - Ubuntu 24.04 LTS
  - systemd 255
sources:
  - https://manpages.ubuntu.com/manpages/noble/man1/journalctl.1.html
  - https://manpages.ubuntu.com/manpages/noble/man5/journald.conf.5.html
  - https://manpages.ubuntu.com/manpages/noble/man3/sd-daemon.3.html
---

## De dónde salen los logs

Todo lo que un servicio imprime lo recoge systemd y lo guarda en el **journal**, un registro común para todo el sistema. Junto a cada línea anota qué servicio la escribió, a qué hora y con qué PID. No es un archivo de texto, así que se lee con su propio comando, `journalctl`.

Sin opciones muestra todo, desde lo más viejo. Casi nunca es lo que quieres.

## Empieza por el servicio

`-u` filtra por unidad. Este servicio de ejemplo, `pedidos`, no se queda arriba:

```sh
$ journalctl -u pedidos
Jan 01 12:15:19 vm-jobs-01 systemd[1]: Started pedidos.service - API de pedidos.
Jan 01 12:15:19 vm-jobs-01 run.sh[669]: arrancando
Jan 01 12:15:19 vm-jobs-01 run.sh[669]: leyendo /etc/pedidos/config.yaml
Jan 01 12:15:19 vm-jobs-01 run.sh[669]: config.yaml no define timeout, uso 30s
Jan 01 12:15:20 vm-jobs-01 run.sh[669]: no puedo conectar con la base de datos en 10.0.2.15:5432
Jan 01 12:15:20 vm-jobs-01 systemd[1]: pedidos.service: Main process exited, code=exited, status=1/FAILURE
Jan 01 12:15:20 vm-jobs-01 systemd[1]: pedidos.service: Failed with result 'exit-code'.
Jan 01 12:15:22 vm-jobs-01 systemd[1]: pedidos.service: Scheduled restart job, restart counter is at 1.
```

Cada línea dice la hora, la máquina, quién habla y qué dice. Fíjate en quién habla, porque aquí hay dos voces:

- **`run.sh`** es el programa. Él sabe por qué falló.
- **`systemd`** es el supervisor. Solo sabe que el proceso terminó.

«Failed with result 'exit-code'» es la consecuencia. La causa está justo antes, en la última línea que escribió el programa: no pudo conectar con la base de datos.

Si el resultado no cabe en la pantalla, se abre en un visor: te mueves con las flechas, `/` busca y `q` sale.

## Acota por tiempo

Un servicio que lleva meses arriba tiene demasiado que leer. Casi siempre sabes más o menos cuándo empezó el problema:

| Opción | Qué muestra |
| --- | --- |
| `-n 20` | las últimas 20 líneas |
| `-e` | todo, pero abre el visor al final |
| `-f` | lo nuevo, conforme llega; Ctrl+C para salir |
| `--since "10 min ago"` | los últimos 10 minutos |
| `--since "2027-01-01 03:00" --until "2027-01-01 03:30"` | solo esa media hora |
| `-b` | desde el último arranque del servidor |
| `-b -1` | el arranque anterior |

Se combinan entre sí. Para ver qué hizo `pedidos` alrededor de las tres:

```sh
journalctl -u pedidos --since "2027-01-01 03:00" --until "2027-01-01 03:30"
```

`-b -1` es el que necesitas cuando el servidor se reinició solo: lo interesante es lo último que pasó **antes** de caerse.

Las horas salen en la zona horaria del servidor, que puede no ser la tuya. Con `-o short-iso` cada línea incluye la diferencia con UTC:

```sh
$ journalctl -u pedidos -n 1 -o short-iso
2027-01-01T12:15:23-06:00 vm-jobs-01 systemd[1]: Stopped pedidos.service - API de pedidos.
```

## Acota por gravedad o por texto

Cada línea tiene una prioridad. `-p err` deja solo los errores y lo que sea más grave:

```sh
$ journalctl -u pedidos -p err
Jan 01 12:15:20 vm-jobs-01 run.sh[669]: no puedo conectar con la base de datos en 10.0.2.15:5432
Jan 01 12:15:23 vm-jobs-01 run.sh[676]: no puedo conectar con la base de datos en 10.0.2.15:5432
```

Ayuda mucho, con una trampa: funciona si el programa le dice al journal qué tan grave es cada línea, como hace este. Muchos no lo hacen, y entonces todo lo que imprimen queda como información normal, también sus errores. **Que `-p err` salga vacío no prueba que no haya errores.**

Para buscar por texto, usa `-g`:

```sh
journalctl -u pedidos -g "base de datos"
```

Y si quitas `-u`, `journalctl -p err -b` te da los errores de todo el servidor desde que arrancó. Es una buena primera mirada a una máquina que no conoces.

## Cuando no sale nada

```sh
$ journalctl -u pedidoz
-- No entries --
```

El servicio se llama `pedidos`. `journalctl` no avisa que `pedidoz` no existe, solo dice que no tiene líneas suyas. Antes de concluir que no hay logs, revisa:

1. **El nombre.** `systemctl status` sí te dice si la unidad no existe.
2. **Las fechas.** Puede que tu `--since` empiece después del problema.
3. **Tus permisos.** Para ver los logs del sistema necesitas `sudo` o estar en el grupo `adm` o `systemd-journal`.
4. **El programa.** Algunos escriben en su propio archivo, casi siempre dentro de `/var/log`, y ahí no llega el journal.

Para un log en archivo, `tail -n 20 archivo` muestra el final y `tail -f archivo` lo sigue en vivo.

## Cuánto guarda

El journal no crece para siempre, borra lo más viejo cuando llega a su límite. Para saber cuánto ocupa:

```sh
$ journalctl --disk-usage
Archived and active journals take up 363.7M in the file system.
```

Eso también significa que un error de hace meses puede ya no estar. Si vas a investigar algo, guarda pronto las líneas que te importan:

```sh
journalctl -u pedidos --since "1 hour ago" > pedidos.log
```

El `>` manda la salida a un archivo en lugar de a la pantalla. Revísalo antes de compartirlo, porque los logs suelen llevar direcciones, usuarios y a veces contraseñas.

## El orden que funciona

1. `systemctl status` para saber cómo está y desde cuándo.
2. `journalctl -u` con `--since` un poco antes de esa hora.
3. Busca el **primer** error, no el último. Los demás suelen ser consecuencia.
4. Lee qué dijo el programa antes de leer qué dijo systemd.
