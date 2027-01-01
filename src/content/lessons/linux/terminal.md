---
order: 1
title: La terminal y el shell
minutes: 20
summary: Qué pasa cuando escribes un comando y cómo orientarte en un servidor sin interfaz gráfica.
why: Los servidores no tienen escritorio ni ratón. Todo lo que hagas en ellos, y todo lo que después automatices en un pipeline, empieza como un comando escrito en una terminal. Si la terminal te resulta cómoda, el resto de la ruta se vuelve mucho más fácil.
testedWith:
  - Ubuntu 24.04 LTS
  - GNU bash 5.2
  - coreutils 9.4
sources:
  - https://manpages.ubuntu.com/manpages/noble/man1/bash.1.html
  - https://manpages.ubuntu.com/manpages/noble/man1/ls.1.html
  - https://manpages.ubuntu.com/manpages/noble/man1/man.1.html
---

## Terminal y shell no son lo mismo

La **terminal** es la ventana donde escribes. El **shell** es el programa que lee lo que escribes, lo interpreta y lo ejecuta. En Ubuntu, el shell de los usuarios es **bash**.

Cuando te conectas a un servidor, lo primero que ves es el *prompt*:

```sh
admin@vm-jobs-01:~$
```

Cada parte te dice algo:

| Parte | Significa |
| --- | --- |
| `admin` | el usuario con el que entraste |
| `vm-jobs-01` | la máquina en la que estás |
| `~` | la carpeta actual; `~` es tu carpeta personal |
| `$` | eres un usuario normal; `#` significaría que eres `root` |

Fíjate siempre en el nombre de la máquina antes de escribir algo que cambie el sistema. Es la forma más simple de no reiniciar el servidor equivocado.

## La forma de un comando

Casi todos los comandos siguen la misma forma: el **nombre**, luego las **opciones** y al final los **argumentos**.

```sh
ls -l /var/log
```

`ls` lista archivos, `-l` pide el formato largo y `/var/log` es la carpeta que quieres ver. Las opciones cortas llevan un guion (`-l`) y se pueden juntar (`-lh`); las largas llevan dos (`--human-readable`).

## Saber dónde estás

```sh
$ pwd
/home/admin
$ cd /var/log
$ pwd
/var/log
$ cd
$ pwd
/home/admin
```

`pwd` imprime la carpeta actual y `cd` te mueve. `cd` sin argumentos te regresa a tu carpeta personal, y `cd -` te regresa a la carpeta anterior.

No todos los comandos son programas en disco. Algunos, como `cd`, son parte del propio shell:

```sh
$ type cd
cd is a shell builtin
$ type ls
ls is aliased to `ls --color=auto'
```

Tiene sentido: cambiar de carpeta modifica el estado del shell, y un programa aparte no podría hacerlo por él.

## Preguntarle al sistema

No necesitas memorizar opciones. Cada comando trae su manual:

```sh
man ls
```

Se navega con las flechas, `/` busca una palabra y `q` sale. Si solo quieres un resumen rápido, casi todos los comandos aceptan `--help`.

## Escribir menos

- **Tab** completa nombres de comandos y de archivos. Si hay varias opciones, dos veces Tab te las muestra.
- **Flecha arriba** recupera el comando anterior.
- **Ctrl+R** busca hacia atrás en tu historial: escribe parte del comando y aparece.
- **Ctrl+C** cancela lo que está corriendo.

Usar Tab no es solo por comodidad. Si el nombre de un archivo no se completa, probablemente no existe o no estás en la carpeta que crees.
