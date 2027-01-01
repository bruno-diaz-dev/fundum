---
order: 2
title: Permisos y usuarios
minutes: 30
summary: Por qué un servicio no puede leer un archivo que está justo ahí, y cómo arreglarlo sin abrirle la puerta a todos.
why: Cada servicio corre con su propio usuario para que, si alguien lo compromete, no pueda tocar el resto del sistema. Cuando ves «Permission denied», casi nunca es un error del programa, es el sistema cumpliendo ese límite. Entender los permisos es entender ese límite y saber moverlo sin romperlo.
testedWith:
  - Ubuntu 24.04 LTS
  - coreutils 9.4
sources:
  - https://manpages.ubuntu.com/manpages/noble/man1/chmod.1.html
  - https://manpages.ubuntu.com/manpages/noble/man1/chown.1.html
  - https://manpages.ubuntu.com/manpages/noble/man8/usermod.8.html
  - https://manpages.ubuntu.com/manpages/noble/man7/symlink.7.html
---

## Quién eres

```sh
$ id
uid=1000(admin) gid=1000(admin) groups=1000(admin),4(adm),27(sudo)
```

Tienes un usuario (`admin`), un grupo principal y varios grupos más. Los grupos sirven para dar el mismo acceso a varias personas o servicios sin hacerlo archivo por archivo.

## Leer los permisos de un archivo

```sh
$ ls -l /var/log/syslog
-rw-r----- 1 syslog adm 236K Jan  1 09:12 /var/log/syslog
```

Lo importante está al principio y en medio:

| Parte | Significa |
| --- | --- |
| `-` | es un archivo normal; una `d` sería una carpeta |
| `rw-` | el **dueño** puede leer y escribir |
| `r--` | el **grupo** solo puede leer |
| `---` | **los demás** no pueden hacer nada |
| `syslog` | el dueño del archivo |
| `adm` | el grupo del archivo |

Por eso `admin` puede leer este log: no es el dueño, pero está en el grupo `adm`, y el grupo tiene permiso de lectura.

En una carpeta, las letras significan algo un poco distinto: `r` deja listar lo que hay dentro, `w` deja crear y borrar archivos, y `x` deja entrar en ella.

## Cuando empieza con l

A veces la línea empieza con `l` y todos los permisos parecen abiertos:

```sh
$ ls -l /sbin/init
lrwxrwxrwx 1 root root 22 Oct 12 01:36 /sbin/init -> ../lib/systemd/systemd
```

Es un **enlace simbólico**, un acceso directo al archivo que está después de `->`. En Linux los enlaces siempre se ven así, y esos permisos no se usan: cuentan los del archivo al que apuntan. Para verlos, agrega `-L`:

```sh
$ ls -lL /sbin/init
-rwxr-xr-x 1 root root 100816 Oct 12 01:36 /sbin/init
```

## El mismo permiso, en números

Cada letra vale un número: `r` es 4, `w` es 2 y `x` es 1. Se suman por grupo:

| Letras | Suma | Número |
| --- | --- | --- |
| `rw-` | 4 + 2 | 6 |
| `r--` | 4 | 4 |
| `---` | 0 | 0 |

Así que `rw-r-----` es `640`. Los dos comandos siguientes hacen lo mismo:

```sh
chmod 640 app.log
chmod u=rw,g=r,o= app.log
```

`chmod` cambia los permisos y `chown` cambia el dueño y el grupo, por ejemplo `chown app:app app.log`.

## Un caso real

Un servicio corre con el usuario `jobs` y necesita leer `/var/log/syslog`:

```sh
$ sudo -u jobs cat /var/log/syslog
cat: /var/log/syslog: Permission denied
```

`jobs` no es el dueño ni está en el grupo `adm`, así que le toca el último juego de permisos, `---`.

Hay dos formas de «arreglarlo», y solo una es correcta:

- **La mala:** `chmod 644 /var/log/syslog`. Funciona, pero ahora cualquier usuario del sistema puede leer los logs, y los logs suelen tener datos que no deberían verse.
- **La buena:** meter a `jobs` en el grupo que ya tiene permiso:

```sh
sudo usermod -aG adm jobs
```

La `-a` es importante: sin ella, `usermod -G` reemplaza todos los grupos del usuario en lugar de agregar uno. El cambio de grupo aplica a los procesos nuevos, así que hay que reiniciar el servicio para que lo tome.

## Por qué nunca 777

`chmod 777` le da todos los permisos a todos. Hace que el error desaparezca y esconde el problema real, que casi siempre es el dueño o el grupo equivocado. Si te descubres escribiéndolo, detente y revisa con `ls -l` y `id` quién necesita qué.

## sudo y root

`root` es el usuario que puede hacer cualquier cosa. En lugar de entrar como `root`, antepones `sudo` solo a los comandos que lo necesitan. Así cada acción con privilegios queda registrada con tu nombre, y el resto del tiempo trabajas con permisos normales.
