# ExtConfig

@nov **ExtConfig** es la parte de Nitrogen que permite al robot **guardar y leer información en una tarjeta de memoria**, igual que tu celular guarda fotos o tu computadora guarda documentos.

@dev **ExtConfig** es el módulo de Nitrogen para leer y escribir archivos en la **MicroSD** del V5 Brain. Envuelve las funciones de C (`fopen`, `fread`, `fwrite`…) con funciones cortas que no lanzan excepciones, revisan si hay tarjeta y devuelven un valor de fallo cuando algo sale mal.

@nov ¿Para qué sirve? Imagina que el robot tiene un número que controla qué tan fuerte frena (por ejemplo `0.8`). Si ese número está escrito dentro del programa, cada vez que quieras cambiarlo tienes que modificar el programa y volver a pasarlo al robot, lo que toma varios minutos. Con ExtConfig puedes escribir ese número en un archivo de la tarjeta, cambiarlo desde tu computadora en segundos y el robot lo lee al encender.

@dev Casos de uso típicos: ajustes y constantes (PID, puertos) editables sin recompilar, registro de datos (odometría, sensores) para analizar offline, y numerar ejecuciones para nombrar logs.

```cpp
#include "Nitrogen.hpp" // trae todo ExtConfig

void initialize() {
    if (!ExtConfig::available()) return; // si no hay tarjeta, no hacemos nada

    ExtConfig::Configs::Map cfg = ExtConfig::Configs::load("robot.cfg");
    double kP = ExtConfig::Configs::get_double(cfg, "pid.kp", 0.5);
}
```

@nov No te preocupes si ese código no te dice nada todavía: en las páginas siguientes se explica cada pieza.

::: nov
## Antes de empezar: ¿qué es todo esto?

Si ya conoces estos términos, cambia a **Programador** arriba a la derecha.

**El Brain.** Es la caja gris con pantalla táctil del sistema VEX V5. Es el "cerebro" del robot: ahí vive el programa que tú escribes, y a él se conectan los motores y los sensores. Hace lo mismo que el procesador de una computadora, pero es mucho más pequeño y no tiene teclado: el programa se le pasa desde la computadora con un cable USB.

**La MicroSD.** Es una tarjeta de memoria muy pequeña (la misma que se usa en cámaras y celulares). El Brain tiene una ranura para insertarla. Sirve para guardar archivos: el robot puede escribir en ella mientras funciona, y tú puedes sacarla y leerla en tu computadora con un adaptador.

**Un archivo.** Es un documento guardado con un nombre, como `robot.cfg` o `datos.csv`. La parte después del punto (`.cfg`, `.csv`, `.txt`) se llama extensión e indica qué tipo de contenido tiene.

**Una ruta (path).** Es la "dirección" de un archivo dentro de la tarjeta. Si el archivo está suelto, la ruta es solo su nombre (`robot.cfg`). Si está dentro de una carpeta, se escribe la carpeta, una barra y el nombre (`logs/prueba.txt`).

**Una función.** Es una orden con nombre que el programa sabe ejecutar. Por ejemplo, `ExtConfig::exists("robot.cfg")` es la orden "dime si existe el archivo robot.cfg". Muchas funciones te devuelven una respuesta, como "sí" o "no", un número o un texto. A eso se le llama **valor devuelto**.

**Un namespace.** Es el apellido de una función, y sirve para agrupar las que van juntas. En `ExtConfig::Text::read_lines`, `ExtConfig` es el módulo completo, `Text` es el grupo de funciones para texto y `read_lines` es la función.
:::

## Las partes de ExtConfig

| Parte | Para qué sirve |
|---|---|
| [`ExtConfig`](io.md) | Lo más básico: ver si hay tarjeta, y leer, escribir, borrar o renombrar archivos |
| [`ExtConfig::Text`](text.md) | Trabajar con archivos de texto línea por línea |
| [`ExtConfig::Filesystem`](filesystem.md) | Trabajar con carpetas: ver si existen, listar sus archivos y crearlas |
| [`ExtConfig::RunId`](runid.md) | Un contador que sube cada vez que enciendes el robot, útil para ponerle nombre distinto a cada prueba |
| [`ExtConfig::Configs`](configs.md) | Archivos `.cfg` con ajustes del robot (por ejemplo `kp = 0.8`) |
| [`ExtConfig::CSV`](csv.md) | Tablas tipo Excel (`.csv`), por ejemplo para guardar datos del robot y verlos después en gráficas |

## Cómo está construido por dentro

@nov Las partes están organizadas en capas. Las de arriba (Text, Configs, CSV y RunId) son más cómodas de usar, pero no hablan directamente con la tarjeta: le piden el trabajo a la parte básica (`ExtConfig`), que es la única que toca la tarjeta.

@dev Cada capa usa solo la de abajo. Text, RunId, Configs y CSV no tocan la SD directamente: todo pasa por las funciones de `ExtConfig` (io), que envuelven `stdio` y `pros::usd`.

```mermaid
flowchart TD
  U[Tu código] --> T[ExtConfig::Text]
  U --> C[ExtConfig::Configs]
  U --> V[ExtConfig::CSV]
  U --> R[ExtConfig::RunId]
  U --> IO
  T --> IO[ExtConfig · io]
  C --> IO
  V --> IO
  R --> IO
  C -.-> TU[Text::trim / Text::split<br/>elementals/textutils]
  T -.-> TU2[std::istringstream]
  IO --> STD[stdio de C<br/>fopen · fread · fwrite · remove · rename]
  IO --> PROS[pros::usd::is_installed]
  STD --> SD[(MicroSD<br/>/usd/)]
  PROS --> SD
```

## Reglas que valen para todo ExtConfig

@nov **Las rutas empiezan en la tarjeta.** Escribir `"robot.cfg"` o `"/usd/robot.cfg"` es lo mismo: ExtConfig agrega solo el `/usd/` (que es como el Brain llama a la tarjeta) cuando falta. Pero ojo: guardar en una carpeta que no existe falla. Si quieres guardar en `logs/prueba.txt`, la carpeta `logs` tiene que existir en la tarjeta, o la creas antes con [`Filesystem::ensure_path`](filesystem.md#ensure_path) (aún sin probar en un Brain real).

@dev **Rutas.** Son relativas a la raíz de la SD; `resolvePath` antepone `/usd/` si falta, así que `"x"` y `"/usd/x"` son equivalentes. No se crean directorios.

@nov **Si algo sale mal, el programa no se detiene.** Otros programas se "caen" con un mensaje de error. Aquí no: las funciones avisan que falló devolviendo un valor "vacío" y tu programa sigue funcionando. Qué valor devuelve cada una cuando falla:

@dev **Sin excepciones.** Ninguna función lanza (PROS no las usa de forma fiable). El fallo se señala con el valor de retorno:

| Si la función devuelve… | …cuando falla devuelve |
|---|---|
| Sí o no (`bool`) | `false` (no) |
| Un texto (`std::string`) | `""` (texto vacío) |
| Una lista (`std::vector`, `Map`, `Table`) | una lista vacía (`{}`) |
| Un tamaño (`long`) | `0` |
| Un ajuste de `Configs` (`get_*`) | el valor por defecto que tú pusiste |

@nov Hay un detalle: un resultado vacío puede significar "el archivo existe pero está vacío" o "no se pudo leer". Si necesitas distinguirlo, pregunta antes con [`exists`](io.md#exists).

@dev Un resultado vacío es ambiguo (archivo vacío vs. fallo de lectura). Si importa la diferencia, consulta antes [`exists`](io.md#exists).

@nov **Hay un límite de tamaño.** Las funciones que leen un archivo entero se niegan a leer uno de más de [`MAX_READ`](io.md#max_read) (64 KB, como una página de texto muy larga). Un archivo más grande se trata como vacío. Esto protege la memoria del Brain, que es pequeña. Las funciones que leen y reescriben (`Text::write_line` y `Text::append_line`) tienen el mismo límite.

@dev **Límite de lectura.** Las lecturas completas están acotadas por [`MAX_READ`](io.md#max_read) (64 KiB); un archivo mayor devuelve vacío. `Text::write_line` y `Text::append_line` (leer-modificar-escribir) heredan el límite.

@nov **Sin tarjeta, no pasa nada.** Si el Brain no tiene MicroSD, todas las funciones responden de inmediato con su valor de fallo, sin intentar nada.

@dev **Sin SD.** Si `pros::usd::is_installed()` es falso, cada función devuelve su valor de fallo sin abrir nada.

> [!CUIDADO]
> @nov Leer o escribir en la tarjeta es **lento** comparado con usar la memoria del programa: puede tardar varios milisegundos, y el robot revisa sus sensores cada 10 milisegundos. Por eso lo normal es leer los ajustes **una sola vez al encender** y guardarlos en variables. No leas la tarjeta una y otra vez dentro de un ciclo que se repite rápido.
>
> @dev La E/S de la SD es lenta (ms por operación) frente a un ciclo de control de 10 ms. Carga la configuración una vez en `initialize()` y trabaja con variables; no llames a `load`/`read_all` en el bucle de control.

> [!NOTA]
> @nov Si tu programa hace varias cosas "al mismo tiempo" (cada una es una *tarea* de PROS) y dos de ellas escriben el mismo archivo a la vez, el contenido se puede mezclar. Si te pasa, hay que ponerles un candado (`pros::Mutex`) para que escriban de una en una.
>
> @dev ExtConfig no es thread-safe: dos `pros::Task` escribiendo el mismo archivo pueden entrelazar los datos. Protege esos accesos con un `pros::Mutex`.

## Dónde está cada archivo

| Header | Fuente |
|---|---|
| `include/nitrogen/extconfig/io.h` | `src/nitrogen/extconfig/io.cpp` |
| `include/nitrogen/extconfig/text.h` | `src/nitrogen/extconfig/text.cpp` |
| `include/nitrogen/extconfig/runid.h` | `src/nitrogen/extconfig/runid.cpp` |
| `include/nitrogen/extconfig/cfg.h` | `src/nitrogen/extconfig/cfg.cpp` |
| `include/nitrogen/extconfig/csv.h` | `src/nitrogen/extconfig/csv.cpp` |

@nov El *header* (`.h`) es la lista de lo que puedes usar, como el índice de un libro. El archivo `.cpp` es donde está escrito cómo funciona cada cosa. `Configs` también usa dos funciones de limpieza de texto ([`Text::trim` y `Text::split`](../elementals/textutils.md)) que viven fuera de ExtConfig.

@dev `Configs` depende además de [`Text::trim` y `Text::split`](../elementals/textutils.md) de `elementals/textutils`, que no forman parte de ExtConfig.
