---
order: 1
title: Tuberías y redirecciones
minutes: 25
summary: Cómo mandar la salida de un comando a un archivo o a otro comando, y por qué los errores van por otro camino.
why: Ningún comando responde por sí solo «cuántos errores hubo anoche». Lo respondes juntando dos o tres pequeños. Y cuando un script guarda su log pero los errores no aparecen ahí, casi siempre es porque alguien redirigió solo la mitad de la salida.
testedWith:
  - Ubuntu 24.04 LTS
  - bash 5.2
  - coreutils 9.4
sources:
  - https://www.gnu.org/software/bash/manual/html_node/Redirections.html
  - https://manpages.ubuntu.com/manpages/noble/man1/bash.1.html
  - https://manpages.ubuntu.com/manpages/noble/man1/tee.1.html
  - https://manpages.ubuntu.com/manpages/noble/man3/stdin.3.html
  - https://manpages.ubuntu.com/manpages/noble/man4/null.4.html
---

## Un log para practicar

Crea una carpeta y un archivo pequeño. Todo lo que sigue usa este log:

```sh
mkdir practica
cd practica
nano api.log
```

```text
10:02:11 INFO pedido 4811 creado
10:02:15 ERROR pedido 4812 sin conexion a la base
10:02:19 INFO pedido 4813 creado
10:02:24 ERROR pedido 4814 sin conexion a la base
10:02:31 WARN pedido 4815 tardo 2.4s
10:02:38 INFO pedido 4816 creado
```

## Cada comando tiene dos salidas

Pide un archivo que existe y otro que no:

```sh
$ ls api.log noexiste.log
ls: cannot access 'noexiste.log': No such file or directory
api.log
```

En la pantalla parecen lo mismo, pero salieron por caminos distintos. Todo proceso nace con tres canales abiertos, y cada uno tiene un número:

| Número | Nombre | Para qué |
| --- | --- | --- |
| 0 | entrada (`stdin`) | lo que el comando lee |
| 1 | salida (`stdout`) | el resultado |
| 2 | errores (`stderr`) | los avisos y los errores |

Están separados para que un error no se mezcle con los datos. Si guardas una lista de archivos, no quieres un `cannot access` en medio.

## Mandar la salida a un archivo

`>` guarda el resultado en un archivo en lugar de mostrarlo:

```sh
$ ls api.log noexiste.log > salida.txt
ls: cannot access 'noexiste.log': No such file or directory
$ cat salida.txt
api.log
```

El error siguió saliendo en la pantalla, porque `>` solo mueve el canal 1. Para mover el 2, pon su número:

```sh
$ ls api.log noexiste.log > salida.txt 2> errores.txt
$ cat errores.txt
ls: cannot access 'noexiste.log': No such file or directory
```

`>` **borra lo que había**. Para agregar al final, usa `>>`:

```sh
$ echo uno > notas.txt
$ echo dos > notas.txt
$ echo tres >> notas.txt
$ cat notas.txt
dos
tres
```

El `uno` se perdió sin ningún aviso. Con un archivo que te importa, revisa dos veces cuál de los dos escribiste.

## Todo en el mismo archivo

Para el log de un script quieres las dos salidas juntas:

```sh
$ ls api.log noexiste.log > todo.txt 2>&1
$ cat todo.txt
ls: cannot access 'noexiste.log': No such file or directory
api.log
```

`2>&1` se lee «manda el 2 a donde va el 1 **en este momento**». Por eso importa el orden. Al revés, el 2 se va a la pantalla, que es donde iba el 1, y solo después el 1 se va al archivo:

```sh
$ ls api.log noexiste.log 2>&1 > mal.txt
ls: cannot access 'noexiste.log': No such file or directory
```

Así se hace un log al que le faltan justo los errores. En bash, `&> todo.txt` hace lo mismo que la forma correcta y no tiene un orden que confundir.

## Tirar lo que no quieres

`/dev/null` es un archivo especial que descarta todo lo que recibe:

```sh
$ ls api.log noexiste.log 2> /dev/null
api.log
```

Úsalo cuando sabes qué error estás callando y por qué no importa. Si un script falla y no dice nada, busca un `2> /dev/null`, porque puede estar escondiendo la causa.

## Conectar comandos

La tubería, `|`, conecta la salida de un comando con la entrada del siguiente. `grep` deja pasar las líneas que contienen un texto y `wc -l` cuenta líneas:

```sh
$ grep ERROR api.log
10:02:15 ERROR pedido 4812 sin conexion a la base
10:02:24 ERROR pedido 4814 sin conexion a la base
$ grep ERROR api.log | wc -l
2
```

Arma las tuberías así, de a poco: corre el primer comando, mira que salga lo que esperas y solo entonces agrega el siguiente.

Por la tubería solo pasa el canal 1:

```sh
$ ls api.log noexiste.log | wc -l
ls: cannot access 'noexiste.log': No such file or directory
1
$ ls api.log noexiste.log 2>&1 | wc -l
2
```

En el primer caso `wc` nunca vio el error. Si `grep` no encuentra un mensaje que estás viendo en la pantalla, prueba con `2>&1` antes de la tubería.

Y una trampa que cuesta caro:

```sh
$ cat noexiste.log | wc -l
cat: noexiste.log: No such file or directory
0
```

Ese `0` no quiere decir «no hay líneas», quiere decir «no pude leer». Si el error se hubiera ido a `/dev/null`, verías un cero perfectamente creíble.

## Ver y guardar a la vez

`tee` escribe en un archivo y además deja pasar todo:

```sh
$ grep ERROR api.log | tee errores.log
10:02:15 ERROR pedido 4812 sin conexion a la base
10:02:24 ERROR pedido 4814 sin conexion a la base
```

Con `tee -a` agrega en lugar de reemplazar. Sirve para ver un proceso largo mientras queda guardado.

También resuelve este error, que confunde a casi todos la primera vez:

```sh
$ sudo echo "modo=prueba" > /etc/app.conf
bash: /etc/app.conf: Permission denied
```

`sudo` solo afecta a `echo`. El archivo lo abre tu shell, que sigue siendo tu usuario. Con `tee`, quien abre el archivo es un programa que sí corre con `sudo`:

```sh
echo "modo=prueba" | sudo tee /etc/app.conf
```

## Nunca leas y escribas el mismo archivo

```sh
$ cp api.log copia.log
$ sort copia.log > copia.log
$ wc -l copia.log
0 copia.log
```

Quedó vacío. El shell prepara las redirecciones **antes** de arrancar el comando, así que `>` ya había borrado el archivo cuando `sort` lo abrió para leer. Guarda en otro nombre y después reemplaza con `mv`:

```sh
sort api.log > ordenado.log
mv ordenado.log api.log
```

## Lo que te llevas

| Escribes | Qué hace |
| --- | --- |
| `> archivo` | guarda el resultado y borra lo que había |
| `>> archivo` | lo agrega al final |
| `2> archivo` | guarda solo los errores |
| `> archivo 2>&1` | guarda las dos cosas |
| `2> /dev/null` | descarta los errores |
| `uno \| dos` | el resultado de `uno` entra a `dos` |
| `\| tee archivo` | lo muestra y lo guarda |

Para limpiar, sal de la carpeta con `cd ..` y bórrala con `rm -r practica`.
