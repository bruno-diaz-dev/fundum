---
order: 4
title: Servicios con systemd
minutes: 35
summary: Quién mantiene arriba un servicio cuando nadie está mirando, y cómo leer lo que te dice cuando no lo logra.
why: Un servidor útil tiene programas que deben arrancar solos, seguir arriba y volver si fallan. En Ubuntu ese trabajo lo hace systemd. Cuando alguien te diga «el servicio está caído», systemd es a quien le preguntas primero, y la mitad del diagnóstico ya está en su respuesta.
testedWith:
  - Ubuntu 24.04 LTS
  - systemd 255
sources:
  - https://manpages.ubuntu.com/manpages/noble/man1/systemctl.1.html
  - https://manpages.ubuntu.com/manpages/noble/man5/systemd.unit.5.html
  - https://manpages.ubuntu.com/manpages/noble/man5/systemd.service.5.html
  - https://manpages.ubuntu.com/manpages/noble/man5/systemd.exec.5.html
  - https://manpages.ubuntu.com/manpages/noble/man5/systemd.kill.5.html
  - https://manpages.ubuntu.com/manpages/noble/man1/systemd-analyze.1.html
---

## Por qué hace falta un supervisor

En la lección anterior dejaste un proceso en el fondo con `&`. Nadie lo vigila: si falla, se queda caído, y si el servidor se reinicia, no vuelve.

systemd es el proceso con PID 1, el primero que arranca y el que arranca a los demás. Tú le describes un servicio en un archivo y él se encarga de iniciarlo, vigilarlo, guardar lo que escribe y detenerlo en orden. Ese archivo se llama **unidad**.

## Tu primer servicio

Este script es todo el programa. Guárdalo como `/opt/latido/run.sh`:

```sh
#!/bin/bash
echo "arrancando"
while true; do echo "sigo aquí"; sleep 5; done
```

```sh
sudo mkdir -p /opt/latido
sudo nano /opt/latido/run.sh
sudo chmod +x /opt/latido/run.sh
```

Y esta es su unidad, en `/etc/systemd/system/latido.service`. Cambia `admin` por tu usuario:

```ini
[Unit]
Description=Latido de práctica

[Service]
User=admin
ExecStart=/opt/latido/run.sh
Restart=on-failure
RestartSec=2

[Install]
WantedBy=multi-user.target
```

| Línea | Qué decide |
| --- | --- |
| `User=` | con qué usuario corre; si no la pones, corre como `root` |
| `ExecStart=` | qué ejecutar, con la ruta completa |
| `Restart=on-failure` | que lo vuelva a levantar si falla, pero no si terminó bien |
| `RestartSec=2` | cuánto esperar antes de volver a intentarlo |
| `WantedBy=` | en qué punto del arranque entra; `multi-user.target` es el servidor ya listo para trabajar |

## Arrancar ahora no es arrancar siempre

```sh
$ sudo systemctl daemon-reload
$ sudo systemctl enable --now latido
Created symlink /etc/systemd/system/multi-user.target.wants/latido.service → /etc/systemd/system/latido.service.
```

`daemon-reload` hace que systemd vuelva a leer los archivos de unidades. Hazlo cada vez que edites uno; si se te olvida, sigue usando la versión anterior.

La segunda línea hace dos cosas distintas, y confundirlas es un error clásico:

| Comando | Ahora mismo | En el próximo arranque |
| --- | --- | --- |
| `start` | lo inicia | no cambia nada |
| `enable` | no cambia nada | lo iniciará |
| `enable --now` | lo inicia | lo iniciará |

Un servicio con `start` pero sin `enable` funciona perfecto hasta que alguien reinicia el servidor. Lo que `enable` hace es justo lo que ves en la salida: crear un enlace en la lista de lo que se inicia al arrancar.

## Leer status

```sh
$ systemctl status latido
● latido.service - Latido de práctica
     Loaded: loaded (/etc/systemd/system/latido.service; enabled; preset: enabled)
     Active: active (running) since Fri 2027-01-01 02:02:36 UTC; 733ms ago
   Main PID: 2563 (run.sh)
      Tasks: 2 (limit: 9352)
     Memory: 592.0K (peak: 1.1M)
        CPU: 4ms
     CGroup: /system.slice/latido.service
             ├─2563 /bin/bash /opt/latido/run.sh
             └─2577 sleep 5

Jan 01 02:02:36 vm-jobs-01 systemd[1]: Started latido.service - Latido de práctica.
Jan 01 02:02:36 vm-jobs-01 run.sh[2563]: arrancando
Jan 01 02:02:36 vm-jobs-01 run.sh[2563]: sigo aquí
```

Léelo en este orden:

1. **`Active`**: cómo está y desde cuándo. Si dice que lleva segundos arriba y nadie lo tocó, se está reiniciando solo.
2. **`Loaded`**: qué archivo está usando, y si dice `enabled` o `disabled`.
3. **`CGroup`**: todos los procesos del servicio, no solo el principal. systemd los agrupa para poder detenerlos juntos.
4. **Las líneas del final**: lo último que dijo el programa. Todo lo que tu script imprime termina ahí.

## Míralo volver

Mata el proceso a la fuerza y pregunta enseguida:

```sh
$ sudo kill -9 2563
$ systemctl status latido
● latido.service - Latido de práctica
     Loaded: loaded (/etc/systemd/system/latido.service; enabled; preset: enabled)
     Active: activating (auto-restart) (Result: signal) since Fri 2027-01-01 02:02:37 UTC; 316ms ago
    Process: 2563 ExecStart=/opt/latido/run.sh (code=killed, signal=KILL)
   Main PID: 2563 (code=killed, signal=KILL)
        CPU: 6ms
```

Está esperando los 2 segundos de `RestartSec`. Después vuelve a estar en `active (running)`, con otro PID.

Con `sudo systemctl stop latido` no vuelve, porque lo pediste tú. systemd envía `SIGTERM`, espera hasta 90 segundos en Ubuntu si la unidad no dice otra cosa, y solo entonces usa `SIGKILL`. Es la misma escalera de la lección de señales.

## Que restart no se queje no significa que funcione

Imagina que el programa falla apenas arranca:

```sh
$ sudo systemctl restart latido
$ systemctl is-active latido
failed
```

`restart` no imprimió nada, y aun así el servicio está caído. En un servicio simple como este, systemd da por bueno el arranque en cuanto crea el proceso, y no espera a ver si sobrevive. Otros tipos de servicio sí avisan cuando están listos, pero no puedes contar con ello.

La regla es corta: después de cada `restart`, un `status`.

## Cuando no se queda arriba

`status` también te dice por qué falló, en la línea `Process`:

| Lo que ves | Qué pasó | Dónde mirar |
| --- | --- | --- |
| `status=1/FAILURE` | el programa arrancó y salió con error | sus mensajes, al final de `status` |
| `status=203/EXEC` | systemd no pudo ejecutar el archivo | la ruta de `ExecStart` y el permiso `x` |
| `status=217/USER` | no pudo usar el usuario indicado | que exista el de `User=` |
| `signal=KILL` | alguien lo mató a la fuerza | si se acabó la memoria |

Si falla muchas veces seguidas, systemd deja de intentarlo:

```sh
latido.service: Scheduled restart job, restart counter is at 4.
latido.service: Start request repeated too quickly.
latido.service: Failed with result 'exit-code'.
```

El límite normal es de 5 arranques en 10 segundos. «Repeated too quickly» no es la causa, es la consecuencia. El error de verdad está más arriba, en el primer intento.

Y si escribes mal una opción, systemd la ignora y sigue. Para encontrarla, revisa el archivo:

```sh
$ systemd-analyze verify /etc/systemd/system/latido.service
/etc/systemd/system/latido.service:6: Unknown key name 'Restrat' in section 'Service', ignoring.
```

## Cambiar un servicio que no es tuyo

Las unidades que instala un paquete viven en `/usr/lib/systemd/system`. No las edites ahí, porque la próxima actualización borra tu cambio. Usa `edit`:

```sh
sudo systemctl edit cron
```

Abre un archivo aparte donde escribes solo lo que quieres cambiar, y al guardar recarga la configuración por ti. El cambio se aplica cuando reinicias el servicio. Con `systemctl cat cron` ves la unidad original y tus cambios juntos.

## Limpia lo que creaste

```sh
sudo systemctl disable --now latido
sudo rm /etc/systemd/system/latido.service
sudo rm -r /opt/latido
sudo systemctl daemon-reload
```

`disable --now` es el contrario de `enable --now`: lo detiene y lo quita del arranque.
