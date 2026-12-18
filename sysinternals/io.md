# Sysinternals (io)

`#include "nitrogen/sysinternals/io.h"`

@nov Este es el **motor de los logs**. No lo usas directamente: [MainLog](mainlog.md) y [OtherLogs](otherlogs.md) se apoyan en él para escribir en la tarjeta, guardar copias en memoria, dar formato a los mensajes y filtrar líneas. Aquí se explica qué tiene por dentro, por si quieres entender cómo funciona todo o hacer tu propio log.

@dev Todo vive en `namespace Sysinternals::detail` (funciones internas, sin capa pública) y `Sysinternals::enums` (los enumerados públicos). El archivo define los perfiles de log (`LogProfile`), la clase `Log` (RAII que ejecuta el log al destruirse), el escritor de archivos con tasks de PROS, los buffers en RAM y los filtros de líneas.

Un registro en la SD se ve así:

```
[00:12.830] ERROR | MD12: The motor has disconnected
[MM:SS.CCC] NIVEL | CODIGO: Mensaje
```

La hora la pone siempre este módulo (`buildLine`), no el formato del usuario.

## Nombres de archivo

| Log | Archivo en la SD |
|---|---|
| Principal | `logs/log_<runid>.log` |
| Secundario (`OtherLogs`) | `<ruta>_<runid>` (la ruta tal cual, **sin** extensión) |

`<runid>` es el número de ejecución (ver [RunId](../extconfig/runid.md)). Cada ejecución crea su propio archivo.

> [!CUIDADO]
> @nov La carpeta `logs/` tiene que existir en la tarjeta: Nitrogen no crea carpetas. Si no existe, el log no se abre y nada se escribe.
>
> @dev `fopen` no crea directorios, así que `initMain` devuelve `false` sin `/usd/logs/`.

## Enumerados (`Sysinternals::enums`)

| Enumerado | Valores | Para qué |
|---|---|---|
| `Level` | `INFO`, `WARN`, `ERROR`, `CRITIC` | La gravedad del mensaje, de menos a más grave |
| `Dest` | `SDLOG`, `STRING`, `CONTROLLER`, `RUMBLE`, `SERIAL` | A dónde va el mensaje |
| `Source` | `BUFFER`, `SDFILE` | De dónde se lee un log: de la copia en memoria o del archivo de la SD |

| `Dest` | Qué hace |
|---|---|
| `SDLOG` | Anota la línea en el archivo de la tarjeta |
| `STRING` | Deja el mensaje en una variable `std::string` que tú indicas |
| `CONTROLLER` | Lo muestra como texto en la pantalla del control |
| `RUMBLE` | Hace vibrar el control con un patrón |
| `SERIAL` | Lo imprime por el puerto serial (`printf`), lo que ves en la terminal de PROS |

## LogProfile

@nov Un **perfil** es la "receta" de un nivel: dice a qué destinos va y con qué formato se escribe en cada uno. MainLog tiene 4 perfiles (uno por nivel); cada log secundario también tiene los suyos.

```cpp
struct LogProfile {
    std::string buffer, usd, string, controller, rumble, serial; // Formatos
    bool bufferEnabled, usdEnabled, stringEnabled,
         controllerEnabled, rumbleEnabled, serialEnabled;        // Destinos prendidos
    std::string* stringPath;                                     // A dónde se copia el STRING
    bool ctrlMasterEnabled, ctrlPartnerEnabled;                  // Qué control usa
};
```

Valores por defecto de **cada campo** (los que no se cambian en cada nivel):

| Campo | Valor por defecto |
|---|---|
| `buffer` | `[%time%] %level% \| %code%: %message%` |
| `usd` | `%level% \| %code%: %message%` |
| `string` | `%code%: %message%` |
| `controller` | `(%level.1%) %code%` |
| `rumble` | `.` |
| `serial` | `%level% \| %code%: %message%` |
| todos los `...Enabled` | `false` |
| `stringPath` | `nullptr` (si el destino `STRING` está prendido y no hay puntero, se ignora) |

@dev `rumble` guarda el patrón de vibración (`.` corto, `-` largo, espacio pausa), no una plantilla de texto. Los perfiles por nivel que usa MainLog se explican en [su página](mainlog.md#estado-inicial).

## Formato de salida (plantillas)

Cada destino tiene una **plantilla**: un texto con pedazos entre `%` que se reemplazan al escribir el log.

| Pedazo | Se reemplaza por |
|---|---|
| `%time%` | La hora `mm:ss.ms` (**sin** corchetes; si los quieres, escríbelos en la plantilla) |
| `%level%` | `INFO`, `WARN`, `ERROR` o `CRITIC` |
| `%code%` | El código del log (`"MD12"`) |
| `%message%` | El mensaje |
| `%%` | Un `%` de verdad |

**Recortar:** agrega `.N` para quedarte con las primeras N letras. `%code.3%` con `MD12` da `MD1`; `%level.1%` da `E`.

También puedes poner **texto fijo** (`"ERROR OCURRED"`) o mezclar: `"[%level.1%] %code%"` da `[E] MD12`.

> [!CUIDADO]
> @nov No uses `%time%` en la plantilla de la SD: el archivo ya agrega la hora solo y saldría repetida. Solo sirve en el buffer, el string o el serial.
>
> @dev `appendMain`/`appendFile` anteponen `timestamp()` por su cuenta. Un token desconocido (`%foo%`) deja el `%` tal cual y sigue; `"50% de %code%"` funciona.

## Resumen de funciones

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
| [`initBuffer`](#initbuffer) · [`closeBuffer`](#closebuffer) | Crea o borra un buffer |
| [`appendBuffer`](#appendbuffer) | Agrega una línea a un buffer |
| [`reloadBuffer`](#reloadbuffer) | Recarga un buffer desde la SD |
| [`setMaxBuffer`](#setmaxbuffer) · [`getMaxBuffer`](#getmaxbuffer) | Tamaño máximo de un buffer |
| [`clearBuffer`](#clearbuffer) | Vacía un buffer |
| [`expandOutputFormat`](#expandoutputformat) | Rellena una plantilla |
| [`pickTimeExpression`](#picktimeexpression) | Filtra líneas por hora |
| [`pickLevel`](#picklevel) | Filtra líneas por nivel |
| [`pickTextExpression`](#picktextexpression) | Filtra líneas por patrón |
| [`Log`](#la-clase-log) | La clase que ejecuta un log |

---

## Archivos

### initMain

```cpp
bool Sysinternals::detail::initMain();
```

@nov Abre el log principal. **Devuelve** `true` si quedó abierto (o ya lo estaba).

@dev `fopen("/usd/logs/log_<runid>.log", "a")`. Idempotente: si `mainLog` ya existe devuelve `true` sin abrir otro.

### initFile

```cpp
bool Sysinternals::detail::initFile(const char* path);
```

@nov Abre un log secundario en `path`. **Devuelve** `true` si quedó abierto (o ya lo estaba).

@dev Abre `resolvePath(path) + "_" + runid` y guarda el `FILE*` en `files[resolvePath(path)]`; si el `fopen` falla, no guarda nada. El chequeo de "ya estaba abierto" usa `path` tal cual, así que conviene pasarlo siempre con `resolvePath` (OtherLogs lo hace).

### appendMain

```cpp
void Sysinternals::detail::appendMain(std::string text);
```

@nov Anota `text` en el log principal con su hora y un salto de línea. Regresa al instante.

@dev Arma la línea con `buildLine` en el llamador (el timestamp es el de la petición, no el de la task) y lanza una `pros::Task` (`mainWriter`, prioridad 3) que llama `appender`. Copia el `FILE*` a la task.

### appendFile

```cpp
void Sysinternals::detail::appendFile(const char* path, std::string text);
```

@nov Igual que `appendMain`, pero en el log secundario `path`. Si no estaba abierto, no hace nada.

@dev Busca con `find` (no `[]`, que crearía una entrada vacía) y pasa el `FILE*` por copia a la task `fileWriter`, que no toca el `map`.

### closeFile

```cpp
bool Sysinternals::detail::closeFile(const char* path);
```

@nov Cierra el log secundario. **Devuelve** `false` si no estaba abierto.

@dev Toma `mtx` (espera la escritura en curso), `fclose` y borra la entrada. Limitación: una task ya lanzada que no corrió aún escribiría en un `FILE*` cerrado; cierra al final.

### timestamp

```cpp
std::string Sysinternals::detail::timestamp();
```

@nov Da el tiempo desde que arrancó el programa como `[mm:ss.ms]`, por ejemplo `[01:05.042]`.

@dev Formatea `pros::millis()` con `snprintf`. Los minutos no se limitan a 59.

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

### Variables compartidas

@dev Declaradas `inline` en el header (una sola copia en todo el programa, viven mientras el programa corra): `mainLog` (`FILE*` del principal), `files` (mapa ruta → `FILE*` de los secundarios), `mtx` (`pros::Mutex` para que escriba una sola task a la vez), `buffers` (mapa ruta → `BufferLog`) y los dos controles `sysinternalsIOControllerMaster` / `sysinternalsIOControllerPartner`, que se construyen una sola vez.

---

## Buffers

@nov Un **buffer** es una copia del log guardada en la memoria (RAM) del robot. Sirve para leer lo último que pasó sin tocar la tarjeta, que es lento. Guarda solo las últimas N líneas: cuando se llena, se bota la más vieja.

@dev `BufferLog { std::vector<std::string> buffer; size_t maxSize; }`. El mapa `buffers` usa como clave la **ruta completa** del log (`resolvePath(...)`): `/usd/logs/log_<runid>.log` para el principal, `/usd/<ruta>_<runid>` para los secundarios.

### initBuffer

```cpp
void Sysinternals::detail::initBuffer(std::string path);
```

@nov Crea un buffer vacío para esa ruta.

> [!CUIDADO]
> @nov Después de crearlo, define su tamaño con `setMaxBuffer`. Si no, queda en `0`.
>
> @dev `initBuffer` deja `maxSize = 0`, y `appendBuffer` con `size() >= 0` hace `erase(begin())` sobre un vector vacío, que es comportamiento indefinido. `Bootstrap::initSysinternals` ya llama `set_log_buffer_max_size(128)` justo después.

### closeBuffer

```cpp
void Sysinternals::detail::closeBuffer(std::string path);
```

@nov Borra el buffer. Si no existía, no hace nada.

### appendBuffer

```cpp
void Sysinternals::detail::appendBuffer(std::string path, std::string line);
```

@nov Agrega `line` al final del buffer. Si estaba lleno, borra primero la línea más vieja. Si el buffer no existe, no hace nada.

### reloadBuffer

```cpp
void Sysinternals::detail::reloadBuffer(std::string path);
```

@nov Vuelve a llenar el buffer con las **últimas líneas del archivo** de la SD (tantas como el tamaño máximo).

@dev `ExtConfig::Text::read_lines(path, maxSize, true)`: lee desde el final, por bloques, sin cargar el archivo entero.

> [!CUIDADO]
> @nov Relee del archivo en vivo; en el Brain real no está probado qué tan bien responde la tarjeta mientras se escribe en ella.

### setMaxBuffer

```cpp
void Sysinternals::detail::setMaxBuffer(std::string path, size_t max);
```

@nov Define cuántas líneas guarda el buffer como máximo.

### getMaxBuffer

```cpp
size_t Sysinternals::detail::getMaxBuffer(std::string path);
```

@nov Devuelve ese máximo (`0` si el buffer no existe).

### clearBuffer

```cpp
void Sysinternals::detail::clearBuffer(std::string path);
```

@nov Borra todas las líneas del buffer (el buffer sigue existiendo).

---

## Expresiones (formato y filtros)

### expandOutputFormat

```cpp
std::string Sysinternals::detail::expandOutputFormat(std::string& fmt, Level lvl, const char* code, std::string& msg);
```

@nov Toma una plantilla (ver [Formato de salida](#formato-de-salida-plantillas)) y devuelve el texto final con `%time%`, `%level%`, `%code%` y `%message%` ya reemplazados.

```cpp
std::string fmt = "(%level.1%) %code.3%: %message%";
std::string msg = "The motor has disconnected";
expandOutputFormat(fmt, Level::ERROR, "MD12", msg); // "(E) MD1: The motor has disconnected"
```

@dev Un solo recorrido, sin regex. Un token va entre dos `%`; el `.N` se lee con `atoi` y recorta con `resize`. Si no hay `%` que cierre, o el token no existe, copia el `%` y sigue. `code` nulo se trata como `""`.

### pickTimeExpression

```cpp
std::vector<std::string> Sysinternals::detail::pickTimeExpression(std::vector<std::string>& buf, std::string& expr, size_t& max);
```

@nov Devuelve las líneas cuyo `[mm:ss.ms]` cumple el filtro de hora. `max = 0` devuelve todas; si no, corta al llegar a `max`. Las líneas que no empiezan con hora se ignoran.

**Formato del filtro** (`minutos:segundos.milesimas`):

| Filtro | Qué trae |
|---|---|
| `00:12.830` | Solo las líneas de ese instante exacto |
| `00:12` | Todo el segundo 12 del minuto 0 (las milésimas no importan) |
| `__:12` | El segundo 12 de **cualquier** minuto |
| `12.5` | Segundo 12, milésima 500, de cualquier minuto (`.5` es **decimal**: 500 ms) |
| `00:10+00:20` | Un **rango**: desde el segundo 10 hasta el 20 del minuto 0 (incluye los dos extremos) |
| `00:10.500+00:12.250` | Un rango con milésimas |

Lo que no escribes (o pones como `__`) es **comodín**: no importa su valor.

@dev El filtro se lee una sola vez a tres campos `{min, seg, ms}` (`-1` = comodín). Por cada línea solo se leen unos dígitos y se comparan 3 enteros, sin crear strings. Sin `+`, el inicio y el final son iguales (match exacto = rango de un punto). Las milésimas se rellenan a 3 dígitos (`.8` = 800). La comparación es por campos en orden (minutos, segundos, milésimas) saltando comodines.

### pickLevel

```cpp
std::vector<std::string> Sysinternals::detail::pickLevel(std::vector<std::string>& buf, Level lvl, size_t& max);
```

@nov Devuelve las líneas de ese nivel. `max = 0` devuelve todas.

> [!CUIDADO]
> @nov Solo funciona con el formato por defecto (`INFO | ...` justo después de la hora). Si cambiaste las plantillas del buffer o de la SD para que el nivel no vaya al inicio, no lo va a detectar.
>
> @dev Busca el nombre del nivel justo después del timestamp (`strncmp`), no en toda la línea. Así es rápido y un mensaje que diga "ERROR" no da falso positivo. El carácter siguiente debe ser espacio, `|` o fin de línea.

### pickTextExpression

```cpp
std::vector<std::string> Sysinternals::detail::pickTextExpression(std::vector<std::string>& buf, std::string& expr, size_t& max);
```

@nov Devuelve las líneas que coinciden con un [Match Expression](../elementals/match.md) (`*`, `?`, `#`). `max = 0` devuelve todas.

@dev Wrapper de `::Text::find_lines`.

---

## La clase Log

@nov Un `Log` es **un mensaje en camino**: guarda el nivel, el código, el mensaje y una copia del perfil. Se ejecuta (se escribe en todos los destinos activos) **solo cuando se destruye**, es decir, al terminar la función donde se creó. Así se puede, en el futuro, cambiarle propiedades antes de que salga.

@dev RAII: `~Log()` llama `flush()`, que elige `mainexec()` o `secexec()` según `_main`. El perfil se **copia**, así que modificar un `Log` no cambia el perfil global. El constructor pide referencias no `const`: necesita variables con nombre, no valores sueltos. Copia deshabilitada; el constructor de movimiento no copia `_main` ni `_filepath` y el objeto movido igual hace flush, así que no lo muevas.

Dos constructores:

| Constructor | Para |
|---|---|
| `Log(profile, level, code, message)` | El log principal (`_main = true`) |
| `Log(profile, level, code, message, filepath)` | Un log secundario (`_main = false`, `filepath` es la ruta completa) |

**Modificadores** (afectan solo a ese `Log`): `buffer_format`, `sdlog_format`, `string_format`, `controller_format`, `serial_format`, `rumble(patron)`; `buffer_enable/disable`, `sdlog_enable/disable`, `string_enable/disable`, `controller_enable/disable`, `serial_enable/disable`, `rumble_enable/disable`; `string_to(puntero)`; `ctrlmaster_enable/disable`, `ctrlpartner_enable/disable`.

### Qué hace al ejecutarse (`mainexec` / `secexec`)

`secexec` es igual a `mainexec`, solo cambia a dónde escribe la SD y la clave del buffer.

| Destino | Condición | Qué hace |
|---|---|---|
| SD | `usdEnabled` | `appendMain` (o `appendFile` en secundarios) con el formato `usd` |
| String | `stringEnabled` y `stringPath` no nulo | Escribe el texto en `*stringPath` (**sobrescribe**, no acumula) |
| Control (texto) | `controllerEnabled` y `ctrlMasterEnabled` / `ctrlPartnerEnabled` | `set_text(0, 0, ...)` con el formato `controller` |
| Control (vibración) | `rumbleEnabled` y `ctrlMasterEnabled` / `ctrlPartnerEnabled` | `rumble(patron)` |
| Serial | `serialEnabled` | `printf("%s\n", ...)` con el formato `serial` |
| Buffer | `bufferEnabled` | `appendBuffer` con el formato `buffer` |

> [!CUIDADO]
> @nov El control ignora órdenes que llegan con menos de 50 ms de diferencia: si loggeas muy seguido al control, algunos avisos se pierden.
>
> @dev Límite de la API de PROS sobre `set_text`/`rumble`. Además, el texto y la vibración comparten los mismos dos flags de qué control usar (`ctrlMasterEnabled`, `ctrlPartnerEnabled`).
