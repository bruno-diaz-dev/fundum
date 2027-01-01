---
order: 3
title: Procesos y señales
minutes: 30
summary: Qué es lo que de verdad está corriendo en un servidor y cómo pedirle a un proceso que termine sin romper lo que estaba haciendo.
why: Un servicio caído, un despliegue que corta peticiones a la mitad y un contenedor que termina con código 137 son la misma historia contada tres veces, la de un proceso y la señal que recibió. systemd, Docker y Kubernetes detienen las cosas con las mismas señales que vas a ver aquí, así que entenderlas una vez te sirve en toda la ruta.
testedWith:
  - Ubuntu 24.04 LTS
  - procps-ng 4.0.4
  - GNU bash 5.2
sources:
  - https://manpages.ubuntu.com/manpages/noble/man1/ps.1.html
  - https://manpages.ubuntu.com/manpages/noble/man1/kill.1.html
  - https://manpages.ubuntu.com/manpages/noble/man1/pgrep.1.html
  - https://manpages.ubuntu.com/manpages/noble/man7/signal.7.html
  - https://manpages.ubuntu.com/manpages/noble/man5/proc_pid_fd.5.html
  - https://manpages.ubuntu.com/manpages/noble/man1/bash.1.html
---

## Un programa no es un proceso

Un **programa** es un archivo en el disco. Un **proceso** es ese programa corriendo, con su propia memoria, su usuario y un número que lo identifica, el **PID**. Del mismo programa puede haber muchos procesos a la vez.

Para practicar sin riesgo, arranca uno que no hace nada durante cinco minutos:

```sh
$ sleep 300 &
[1] 5310
```

El `&` lo manda al fondo para que la terminal siga libre. `5310` es su PID; el tuyo será otro. El shell lo guarda en `$!`, y guarda su propio PID en `$$`:

```sh
$ echo $$
5308
$ ps -o pid,ppid,stat,cmd -p $!
    PID    PPID STAT CMD
   5310    5308 S    sleep 300
```

`-p` elige el proceso y `-o` las columnas. Fíjate en `PPID`: es el PID del **padre**, y es justo el de tu shell. Todo proceso nace de otro, y si sigues la cadena hacia arriba llegas al PID 1, que en Ubuntu es systemd:

```sh
$ ps -o pid,ppid,user,stat,cmd -p 1
    PID    PPID USER     STAT CMD
      1       0 root     Ss   /sbin/init
```

## Encontrar el que buscas

Casi nunca conoces el PID de antemano. Estas son las formas de llegar a él:

| Comando | Para qué sirve |
| --- | --- |
| `ps aux` | ver todos los procesos, con su usuario, CPU y memoria |
| `pgrep -af jobrunner` | buscar por nombre o por cualquier parte del comando |
| `top` | ver en vivo quién consume CPU y memoria; `q` sale |

## Qué está haciendo

La primera letra de `STAT` dice en qué estado está:

| Letra | Estado | Qué te dice |
| --- | --- | --- |
| `R` | corriendo, o listo para correr | está usando CPU o esperando su turno |
| `S` | dormido | espera algo, como una petición o un temporizador; es lo normal |
| `D` | espera que no se puede interrumpir | casi siempre disco o red de almacenamiento; si se queda así, mira ahí |
| `T` | detenido | alguien lo pausó, por ejemplo con Ctrl+Z |
| `Z` | zombi | ya terminó, pero su padre no ha leído su resultado |

Un servidor sano tiene casi todo en `S`. Un servicio que no responde y está en `S` no está trabajando de más, está esperando a alguien, y la pregunta es a quién.

## Terminar es una petición

`kill` no mata, **envía una señal**. Si no le dices cuál, envía `SIGTERM`, que significa «termina, por favor»:

```sh
$ kill 5310
[1]+  Terminated              sleep 300
```

El aviso `Terminated` lo escribe tu shell justo antes de mostrar el siguiente prompt, así que si no lo ves, presiona Enter.

El programa puede atrapar esa señal y cerrar bien antes de salir. Este script lo hace con `trap`:

```sh
#!/bin/bash
trap 'echo "SIGTERM recibida, termino el lote y salgo"; exit 0' TERM
while true; do sleep 1; done
```

Guárdalo como `worker.sh`, dale permiso con `chmod +x worker.sh`, arráncalo y envíale la señal:

```sh
$ ./worker.sh &
[1] 5313
$ kill 5313
SIGTERM recibida, termino el lote y salgo
[1]+  Done                    ./worker.sh
```

El mensaje puede tardar hasta un segundo, porque bash espera a que acabe el `sleep 1` en curso antes de ejecutar el `trap`. Dice `Done` y no `Terminated`, porque salió por su cuenta. Así es como un servicio bien hecho acaba las peticiones pendientes antes de apagarse.

Estas son las señales que vas a usar:

| Señal | Número | Qué pide | ¿Se puede atrapar? |
| --- | --- | --- | --- |
| `SIGHUP` | 1 | se cerró la terminal; muchos servicios la usan para recargar su configuración | sí |
| `SIGINT` | 2 | interrumpir; es lo que envía Ctrl+C | sí |
| `SIGKILL` | 9 | nada, el kernel lo termina | no |
| `SIGTERM` | 15 | terminar en orden | sí |

## Por qué kill -9 va al final

Con `SIGKILL` el proceso no se entera. No termina de escribir el archivo, no cierra sus conexiones y no borra sus temporales. Si era una base de datos, tendrá que recuperarse al volver a arrancar.

Por eso el orden importa:

1. `kill PID` y espera unos segundos.
2. Si sigue ahí, averigua por qué: mira su estado y su log.
3. Solo entonces, `kill -9 PID`.

systemd, Docker y Kubernetes hacen lo mismo cuando detienen algo: envían `SIGTERM`, esperan un tiempo y, si el proceso no terminó, envían `SIGKILL`.

Hay dos casos en los que ni `kill -9` parece funcionar:

- **Está en `D`.** No termina hasta que acabe esa espera. El problema está en el disco o en la red, no en el proceso.
- **Está en `Z`.** Ya está muerto y solo queda su registro. Desaparece cuando su padre lee el resultado o cuando el padre termina, así que a quien hay que revisar es al padre.

## El código de salida cuenta qué pasó

Cada proceso deja un número al terminar. `0` es que todo salió bien y cualquier otro es un fallo. Cuando lo termina una señal, el shell reporta **128 más el número de la señal**. `wait` espera al proceso y `$?` guarda ese número:

```sh
$ sleep 300 &
[1] 5312
$ kill -9 5312
$ wait 5312
[1]+  Killed                  sleep 300
$ echo $?
137
```

`137` es 128 + 9, `SIGKILL`. Con un `kill` normal habría sido `143`, 128 + 15. Cuando un contenedor termina con 137, ya sabes que algo lo mató sin avisar, y muchas veces es el kernel porque se acabó la memoria.

## A quién puedes enviarle señales

Solo a tus propios procesos. Para los de otro usuario necesitas `sudo`:

```sh
$ kill 1
bash: kill: (1) - Operation not permitted
```

Es el mismo límite de la lección de permisos: cada proceso corre con un usuario, y ese usuario decide qué puede tocar y quién puede tocarlo a él.

## Un archivo borrado que sigue ocupando espacio

Linux muestra cada proceso como una carpeta en `/proc`. Dentro, `fd` lista los archivos que tiene abiertos. Este proceso escribe en `app.log`, y alguien borra ese archivo mientras corre:

```sh
$ readlink /proc/5321/fd/1
/var/log/app/app.log
$ rm /var/log/app/app.log
$ readlink /proc/5321/fd/1
/var/log/app/app.log (deleted)
```

El nombre ya no existe, pero el proceso sigue escribiendo en el archivo y el espacio no se libera hasta que lo cierre o termine. Por eso a veces borras un log enorme y `df` no se mueve. Te va a servir en el lab del disco lleno.

## Lo que no deberías dejar en el fondo

Un proceso que arrancaste con `&` depende de tu sesión: si la conexión se corta, puede recibir `SIGHUP` y terminar. Además, nadie lo vuelve a levantar si falla ni después de un reinicio. Para algo que debe estar siempre arriba hace falta un supervisor, y en Ubuntu ese trabajo lo hace systemd.
