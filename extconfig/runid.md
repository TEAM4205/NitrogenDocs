# ExtConfig::RunId

`#include "nitrogen/extconfig/runid.h"`

@nov El **RunId** es un **contador de encendidos**: un número que se guarda en la tarjeta y que sube en 1 cada vez que el robot arranca. La primera vez vale 0, la siguiente 1, luego 2, y así.

@dev El **RunId** es un entero persistido en la SD que se incrementa en cada arranque.

@nov ¿Para qué sirve? Para que cada ejecución del programa tenga su propio número de identificación. Así, por ejemplo, puedes guardar los datos de cada prueba en un archivo distinto (`logs/42.txt`, `logs/43.txt`…) sin que unas pruebas pisen a las otras. El Brain no tiene un reloj con fecha y hora real, así que este contador es la forma sencilla de saber "esta fue la prueba número 42".

@dev Sirve para dar nombres únicos a logs y archivos de cada ejecución (`logs/boot/42_boot.log`) sin depender de un reloj: el V5 no tiene fecha real.

| Elemento | En una frase |
|---|---|
| [`RUNID_FILE`](#runid_file) | El nombre del archivo donde se guarda el contador |
| [`runid`](#runid) | El número, guardado en la memoria del programa |
| [`get`](#get) | Leer el número actual |
| [`reset`](#reset) | Poner el contador en el número que tú quieras |
| [`next`](#next) | Subir el contador en 1 |

## Cómo funciona

@nov Leer el archivo de la tarjeta es lento, así que el programa lo lee **una sola vez** y se acuerda del número en su memoria. A esa memoria rápida se le llama **caché**. Las siguientes veces que pidas el número, el programa lo toma de ahí sin tocar la tarjeta.

@dev `get()` cachea el valor en `runid` (`-1` = no leído). Solo la primera llamada toca la SD.

```mermaid
flowchart TD
  G[get] --> C{¿Ya tengo el número<br/>en memoria?}
  C -- sí --> R1[Devuelve el número]
  C -- no --> E{¿Existe el archivo .runid?}
  E -- no --> N1[Empieza en 0 y crea el archivo] --> R2[Devuelve 0]
  E -- sí --> L[Lee el archivo]
  L --> V{¿Tiene el tamaño correcto?}
  V -- no --> N1
  V -- sí --> M[Guarda el número en memoria] --> R3[Devuelve el número]
```

@nov El archivo se llama `.runid` y guarda el número en forma de **datos crudos** (4 bytes), no como texto. Por eso, si lo abres en el Bloc de notas, verás símbolos raros en vez de un número: es normal y no se debe editar a mano.

@dev `.runid` contiene el `int` en binario (`sizeof(int)` bytes), no texto; no es editable a mano. Si su tamaño no coincide, se trata como inexistente y la cuenta reinicia en 0.

## Cómo se usa

@nov Al encender el robot: se lee el número guardado, se pasa al siguiente y se usa.

@dev Patrón de arranque: `get()` para cargar, `next()` para avanzar, `get()` para usar el valor (ya en caché).

```cpp
void initialize() {
    ExtConfig::RunId::get();   // lee el último número guardado
    ExtConfig::RunId::next();  // esta ejecución es la siguiente
    int id = ExtConfig::RunId::get(); // ahora sí: el número de esta ejecución

    std::string log = "logs/" + std::to_string(id) + ".txt";
    ExtConfig::Text::append_text(log.c_str(), "arranque", true);
}
```

@nov `initialize()` es la función de PROS que se ejecuta una vez al encender el programa.

> [!PELIGRO]
> @nov Llama siempre a `get()` **antes** de `next()`. Si llamas primero a `next()`, el programa todavía no sabe el número guardado en la tarjeta (empieza pensando que es `-1`), así que lo pone en `0` y **pierdes la cuenta que llevabas**.
>
> @dev Llama a `get()` **antes** de `next()`. `next()` hace `reset(runid + 1)` sobre la caché: si aún no se cargó (`-1`), escribe `0` y se pierde el valor guardado en la SD.

---

## Referencia

### RUNID_FILE

```cpp
constexpr const char* ExtConfig::RunId::RUNID_FILE = ".runid";
```

@nov Es el nombre del archivo de la tarjeta donde vive el contador. Empieza con un punto, lo que en muchos sistemas lo hace un archivo "oculto". Lo mejor es no cambiarlo.

@dev Nombre del archivo en la raíz de la SD. Mejor no modificarlo.

### runid

```cpp
inline int ExtConfig::RunId::runid = -1;
```

@nov Es la copia del contador en la memoria del programa (la caché). El valor `-1` quiere decir "todavía no lo he leído de la tarjeta". Es mejor no modificarla directamente: usa [`reset`](#reset), que además actualiza el archivo.

@dev Caché del valor; `-1` significa "no cargado". Es `inline` para que haya una sola variable en todo el programa. Modifícala con [`reset`](#reset), no directamente, para mantener la SD sincronizada.

### get

```cpp
int ExtConfig::RunId::get();
```

@nov Te dice el número actual del contador. La primera vez lo lee de la tarjeta; las demás veces lo toma de la memoria. Si el archivo no existe o está dañado, empieza una cuenta nueva en `0` y crea el archivo.

@dev Devuelve la caché si ya se cargó; si no, lee `.runid`. Si falta o tiene un tamaño inesperado, llama a `next()` (que parte de `-1` y deja `0`).

**Devuelve:** el número actual (0 o más).

> [!NOTA]
> @nov Si el Brain no tiene tarjeta, no puede guardar el número, así que `get()` devolverá `0` en cada arranque.
>
> @dev Sin SD no se puede persistir: `get()` da `0` en cada arranque.

### reset

```cpp
void ExtConfig::RunId::reset(int run);
```

@nov Pone el contador en el número `run` y lo guarda en la tarjeta. Sirve para empezar de nuevo, por ejemplo, al comenzar un torneo.

@dev Asigna `runid = run` y lo escribe en `.runid` con `write_all_bytes`.

```cpp
ExtConfig::RunId::reset(0); // vuelve a empezar desde 0
```

### next

```cpp
void ExtConfig::RunId::next();
```

@nov Sube el contador en 1 y lo guarda en la tarjeta. Recuerda llamar a [`get`](#get) antes (mira el aviso de arriba).

@dev Equivale a `reset(runid + 1)`. Requiere haber llamado a [`get`](#get) antes.
