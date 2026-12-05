# Sysinternals (logs)

`#include "nitrogen/sysinternals/io.h"`

@nov Este módulo escribe **registros (logs)** en la tarjeta: un diario donde el robot anota qué va pasando, con la hora de cada anotación. Hay un diario principal y puedes abrir otros.

@dev Logger de archivos en `namespace Sysinternals::detail`. Cada línea lleva timestamp, y la escritura real se hace en una `pros::Task` para no frenar al llamador. **En desarrollo:** son funciones internas (`detail`), todavía sin capa pública.

Cada archivo se llama como la ruta más `_<runid>` (ver [RunId](../extconfig/runid.md)); el principal es `logs/logs_<runid>`.

| Función | En una frase |
|---|---|
| [`initMain`](#initmain) | Abre el log principal |
| [`initFile`](#initfile) | Abre un log secundario |
| [`appendMain`](#appendmain) | Escribe una línea en el principal |
| [`appendFile`](#appendfile) | Escribe una línea en un secundario |
| [`closeFile`](#closefile) | Cierra un secundario |
| [`timestamp`](#timestamp) | La hora en `[mm:ss.ms]` |
| [`buildLine`](#buildline) | Arma la línea completa |
| [`appender`](#appender) | El escritor real |

> [!CUIDADO]
> @nov La carpeta `logs/` tiene que existir en la tarjeta: Nitrogen no crea carpetas. Si no existe, `initMain` falla.
>
> @dev `fopen` no crea directorios, así que `initMain` devuelve `false` sin `/usd/logs/`.

---

### initMain

```cpp
bool Sysinternals::detail::initMain();
```

@nov Abre el log principal. **Devuelve** `true` si quedó abierto (o ya lo estaba).

@dev `fopen("/usd/logs/logs_<runid>", "a")`. Idempotente.

### initFile

```cpp
bool Sysinternals::detail::initFile(const char* path);
```

@nov Abre un log secundario en `path`. **Devuelve** `true` si quedó abierto (o ya lo estaba).

@dev Guarda el `FILE*` en `files[path]`; no guarda nada si el `fopen` falla.

### appendMain

```cpp
void Sysinternals::detail::appendMain(std::string text);
```

@nov Anota `text` en el log principal con su hora y un salto de línea. Regresa al instante.

@dev Arma la línea con `buildLine` en el llamador (el timestamp es el de la petición) y lanza una task (`mainWriter`, prioridad 3) que llama `appender`.

### appendFile

```cpp
void Sysinternals::detail::appendFile(const char* path, std::string text);
```

@nov Igual que `appendMain`, pero en el log secundario `path`. Si no estaba abierto, no hace nada.

@dev Busca con `find` y pasa el `FILE*` por copia a la task `fileWriter`, que no toca el `map`.

### closeFile

```cpp
bool Sysinternals::detail::closeFile(const char* path);
```

@nov Cierra el log secundario. **Devuelve** `false` si no estaba abierto.

@dev Toma el mutex (espera la escritura en curso), `fclose` y borra la entrada. Limitación: una task ya lanzada que no corrió aún escribiría en un `FILE*` cerrado; cierra al final.

### timestamp

```cpp
std::string Sysinternals::detail::timestamp();
```

@nov Da el tiempo desde que arrancó el programa como `[mm:ss.ms]`, por ejemplo `[01:05.042]`.

@dev Formatea `pros::millis()`. Los minutos no se limitan a 59.

### buildLine

```cpp
std::string Sysinternals::detail::buildLine(std::string in);
```

@nov Devuelve `[mm:ss.ms] texto\n`.

### appender

```cpp
bool Sysinternals::detail::appender(FILE* file, std::string text);
```

@nov Escribe de verdad el texto y lo **guarda al instante** (`flush`), para que no se pierda si el robot se apaga. **Devuelve** `false` si falla.

@dev Bajo `mtx` (`lock_guard`): `fputs` + `fflush`. `false` si `file` es nulo o falla la escritura.
