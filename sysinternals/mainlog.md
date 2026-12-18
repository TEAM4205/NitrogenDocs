# MainLog (log principal)

`#include "nitrogen/sysinternals/mainlog.h"`

@nov Es el **diario del robot**: tú dices *qué pasó* (`INFO`, `WARN`, `ERROR`, `CRITIC`) y MainLog lo anota donde quieras: la tarjeta SD, una variable de texto, el control (texto y vibración), el puerto serial y una copia en memoria. Cada lugar puede mostrar el mensaje con **su propio formato**.

@dev `namespace Sysinternals::MainLog`. Cada `log_*` arma el mensaje con `printf` (`::Text::vfmtchars_to_string`), copia el perfil del nivel dentro de un `Sysinternals::detail::Log` y este escribe en los destinos activos al destruirse (ver [Sysinternals (io)](io.md)). **Es un estado global a propósito:** hay un solo log principal, y no hace falta inicializarlo en cada llamada: [`Bootstrap`](../elementals/bootstrap.md) lo abre una vez (`initMain`) al arrancar.

Un registro en la SD se ve así (la hora la pone el `io`):

```
[00:12.830] ERROR | MD12: The motor has disconnected
[MM:SS.CCC] NIVEL | CODIGO: Mensaje
```

El archivo es `logs/log_<runid>.log` (uno por ejecución, ver [RunId](../extconfig/runid.md)).

## Conceptos

| Concepto | Qué es |
|---|---|
| **Nivel** (`Level`) | `INFO`, `WARN`, `ERROR`, `CRITIC`, de menos a más grave |
| **Código** | Una etiqueta corta de quién habla: `"MD12"`, `"BAT"`... |
| **Destino** (`Dest`) | A dónde va: `SDLOG`, `STRING`, `CONTROLLER`, `RUMBLE`, `SERIAL` (y el buffer, que se maneja aparte) |
| **Perfil** | Los destinos prendidos y los formatos de **un nivel**. Hay 4, uno por nivel |
| **Plantilla** | Cómo se escribe el mensaje en un destino. Ver [Formato de salida](io.md#formato-de-salida-plantillas) |
| **Fuente** (`Source`) | De dónde se leen los logs: `BUFFER` (memoria, lo por defecto) o `SDFILE` (el archivo) |

Los enumerados están en `Sysinternals::enums`.

## Estado inicial

Cada nivel arranca con su propio perfil (el resto de campos usa los [valores por defecto](io.md#logprofile)):

| Nivel | SD | String | Serial | Control (texto) | Vibración | Buffer | Vibra con |
|---|---|---|---|---|---|---|---|
| `INFO` | sí | sí | no | no | no | no | `.` |
| `WARN` | sí | sí | sí | no | no | no | `.` |
| `ERROR` | sí | sí | sí | sí | sí | no | `..` |
| `CRITIC` | sí | sí | sí | sí | sí | sí | `---` |

@dev Para `ERROR` y `CRITIC`, `ctrlMasterEnabled` y `ctrlPartnerEnabled` están en `true`: el texto y la vibración van a **los dos controles**. En `INFO` y `WARN` los dos flags están en `false`.

> [!NOTA]
> @nov El buffer solo funciona si lo activas con [`enable_log_buffer`](#enable_log_buffer). Aunque un nivel lo tenga marcado, sin eso no se guarda nada.
>
> @dev `enable_log_buffer` crea la entrada en `buffers`; `appendBuffer` ignora el log si no existe.

## Funciones

| Función | En una frase |
|---|---|
| [`enable_output`](#enable_output) | Prende o apaga un destino en un nivel |
| [`set_format`](#set_format) | Cambia la plantilla de un destino |
| [`load_profile_from_file`](#load_profile_from_file) | Carga un perfil desde un `.cfg` |
| [`save_current_profile`](#save_current_profile) | Guarda un perfil a un `.cfg` |
| [`set_control_rumble`](#set_control_rumble) | Patrón de vibración |
| [`set_string_pointer`](#set_string_pointer) | A qué variable va el destino STRING |
| [`log_info` / `log_warn` / `log_error` / `log_critical`](#log_info-log_warn-log_error-log_critical) | Loggear con formato de C |
| [`fetch_all_log`](#fetch_all_log) | Todo el log |
| [`fetch_log_by_lines`](#fetch_log_by_lines) | Las últimas N líneas |
| [`fetch_log_by_timestamp`](#fetch_log_by_timestamp) | Líneas por hora |
| [`fetch_log_by_level`](#fetch_log_by_level) | Líneas por nivel |
| [`fetch_log_by_expression`](#fetch_log_by_expression) | Líneas por patrón |
| [`enable_log_buffer`](#enable_log_buffer) | Activa o desactiva el buffer |
| [`set_log_buffer_max_size`](#set_log_buffer_max_size) · [`get_log_buffer_max_size`](#get_log_buffer_max_size) | Tamaño del buffer |
| [`refresh_log_buffer`](#refresh_log_buffer) | Rellena el buffer desde la SD |
| [`clear_log_buffer`](#clear_log_buffer) | Vacía el buffer |

---

## Configuración de perfiles

### enable_output

```cpp
void Sysinternals::MainLog::enable_output(Level profile, Dest destination, bool on = true);
```

@nov Prende (o apaga con `false`) un destino **en un nivel**. Ej: `enable_output(Level::WARN, Dest::RUMBLE)` hace que las advertencias también hagan vibrar el control.

@dev Cambia el flag `...Enabled` del perfil global de ese nivel. Para el buffer usa [`enable_log_buffer`](#enable_log_buffer).

### set_format

```cpp
void Sysinternals::MainLog::set_format(Level profile, Dest destination, std::string& format);
```

@nov Cambia la plantilla de un destino en un nivel. Los pedazos válidos están en [Formato de salida](io.md#formato-de-salida-plantillas). Para `Dest::RUMBLE`, lo que pones es el **patrón de vibración**, no una plantilla.

```cpp
std::string fmt = "[%level.1%] %code%";
MainLog::set_format(Level::ERROR, Dest::CONTROLLER, fmt);
```

> [!CUIDADO]
> @nov No uses `%time%` en la plantilla de la SD: ese archivo ya agrega la hora solo y saldría repetida.

### load_profile_from_file

```cpp
void Sysinternals::MainLog::load_profile_from_file(Level profile, const char* path);
```

@nov Carga la configuración de un nivel desde un archivo `.cfg` de la SD (ver [formato del archivo](#formato-del-perfil-cfg)). Lo que el archivo no diga, se queda como estaba.

@dev `buildFromCfg(path, *perfil)`: parte de una copia del perfil actual y sobreescribe solo las claves que existen con valor.

### save_current_profile

```cpp
void Sysinternals::MainLog::save_current_profile(Level profile, const char* path);
```

@nov Guarda la configuración actual de un nivel en un `.cfg`, listo para editar a mano y recargar con `load_profile_from_file`.

@dev `buildForCfg` arma un `Configs::Map` y llama `Configs::save` (con `styled = true` por defecto, así queda agrupado en `[secciones]`).

### set_control_rumble

```cpp
void Sysinternals::MainLog::set_control_rumble(Level profile, const char* rumble);
```

@nov Define el patrón de vibración del nivel: `.` corto, `-` largo, espacio pausa. Ej: `"-.-"`.

### set_string_pointer

```cpp
void Sysinternals::MainLog::set_string_pointer(Level profile, std::string* string);
```

@nov Le dice al nivel **en qué variable** dejar el mensaje cuando el destino `STRING` está prendido. Si no hay variable (`nullptr`), el destino se ignora.

```cpp
std::string ultimoError;
MainLog::set_string_pointer(Level::ERROR, &ultimoError);
```

> [!CUIDADO]
> @nov La variable debe seguir existiendo mientras se loggee, y solo guarda el **último** mensaje (cada log reemplaza al anterior).
>
> @dev Es un puntero crudo: si la variable muere, queda colgado. Un puntero por nivel.

---

## Formato del perfil (.cfg)

Un perfil se guarda/carga con estas claves (todas opcionales al cargar):

```
[controller]
master=1
partner=1
rumble_pattern=..

[enable]
buffer=0
controller=1
rumble=1
sdlog=1
serial=1
string=1

[format]
buffer=[%time%] %level% | %code%: %message%
controller=(%level.1%) %code%
sdlog=%level% | %code%: %message%
serial=%level% | %code%: %message%
string=%code%: %message%
```

| Clave | Qué es |
|---|---|
| `format.buffer`, `format.sdlog`, `format.string`, `format.controller`, `format.serial` | La plantilla de cada destino |
| `controller.rumble_pattern` | El patrón de vibración |
| `enable.buffer`, `.sdlog`, `.string`, `.controller`, `.rumble`, `.serial` | `1`/`0` o `true`/`false` |
| `controller.master`, `controller.partner` | Qué control usa el texto y la vibración |

@dev Una clave ausente o vacía no toca el campo. Los booleanos se leen con `Configs::get_bool`. El `.cfg` se parsea con [Configs](../extconfig/configs.md), así que la sección es lo que va antes del primer punto de la clave.

---

## Loggear

### log_info, log_warn, log_error, log_critical

```cpp
void Sysinternals::MainLog::log_info(const char* code, const char* msg, ...);
void Sysinternals::MainLog::log_warn(const char* code, const char* msg, ...);
void Sysinternals::MainLog::log_error(const char* code, const char* msg, ...);
void Sysinternals::MainLog::log_critical(const char* code, const char* msg, ...);
```

@nov Anotan un mensaje en su nivel. `msg` acepta formato de C (`%d`, `%s`, `%.2f`, `%%` para un `%`...).

```cpp
MainLog::log_error("MD12", "The motor has disconnected");
MainLog::log_warn("BAT", "Bateria al %d%%", 18);
// SD: [00:12.830] WARN | BAT: Bateria al 18%
```

@dev Los `...` se pasan a `vfmtchars_to_string` por un `va_list`: mide primero con un buffer de 128 bytes en la pila y, si no cabe, reserva el tamaño justo (el mensaje no se corta). `code` nulo se trata como `""`. El perfil del nivel se **copia** al `Log`, y el flush ocurre al salir de la función. El formato de C aplica solo al mensaje, no a las plantillas.

> [!CUIDADO]
> @nov El formato de C es el de `printf`: si pones `%d` pero pasas un texto, o falta un argumento, el resultado es impredecible. Para un `std::string` usa `.c_str()` con `%s`.

---

## Leer el log

@nov Todas devuelven un `std::vector<std::string>` (una línea por elemento, con su hora). `source` dice de dónde leer: `Source::BUFFER` (la copia en memoria, rápido, lo por defecto) o `Source::SDFILE` (el archivo de la tarjeta).

> [!CUIDADO]
> @nov Con `BUFFER`, si no activaste el buffer ([`enable_log_buffer`](#enable_log_buffer)) devuelven una lista vacía.
>
> @dev Con `SDFILE`, los filtros (`timestamp`, `level`, `expression`) leen **todo** el archivo (tope de `MAX_READ`, 64 KB) y filtran en memoria; `fetch_log_by_lines` sí lee solo el final. Además, las últimas líneas pueden faltar: `appendMain` escribe en una task aparte.

### fetch_all_log

```cpp
std::vector<std::string> fetch_all_log(Source source = Source::BUFFER);
```

@nov Todo el log.

### fetch_log_by_lines

```cpp
std::vector<std::string> fetch_log_by_lines(size_t n, Source source = Source::BUFFER);
```

@nov Las **últimas `n` líneas** (o todas si hay menos). `n = 0` devuelve todas.

@dev Con `SDFILE` usa `read_lines(path, n, from_end=true)`: lee por bloques desde el final, sin cargar el archivo entero.

### fetch_log_by_timestamp

```cpp
std::vector<std::string> fetch_log_by_timestamp(const std::string& timefilter, size_t maxLines = 0, Source source = Source::BUFFER);
```

@nov Las líneas cuya hora cumple el filtro. `maxLines = 0` significa sin límite.

```cpp
MainLog::fetch_log_by_timestamp("00:12");            // todo el segundo 12 del minuto 0
MainLog::fetch_log_by_timestamp("00:10+00:20");      // del segundo 10 al 20
MainLog::fetch_log_by_timestamp("__:30", 5);         // el segundo 30 de cualquier minuto, máximo 5
```

El formato del filtro (exacto, comodines `__`, rangos con `+`, milésimas decimales) está explicado en [pickTimeExpression](io.md#picktimeexpression).

### fetch_log_by_level

```cpp
std::vector<std::string> fetch_log_by_level(Level level, size_t maxLines = 0, Source source = Source::BUFFER);
```

@nov Las líneas de ese nivel. `maxLines = 0` significa sin límite.

> [!CUIDADO]
> @nov Solo funciona si el formato del buffer/SD deja el nivel justo después de la hora (el formato por defecto lo hace). Ver [pickLevel](io.md#picklevel).

### fetch_log_by_expression

```cpp
std::vector<std::string> fetch_log_by_expression(const std::string& expression, size_t maxLines = 0, Source source = Source::BUFFER);
```

@nov Las líneas que coinciden con un [Match Expression](../elementals/match.md). `maxLines = 0` significa sin límite.

```cpp
MainLog::fetch_log_by_expression("*MD12*");   // cualquier línea que mencione MD12
MainLog::fetch_log_by_expression("*ERROR | M?#*");
```

> [!CUIDADO]
> @nov El patrón debe cubrir **toda la línea**, incluida la hora del inicio: por eso casi siempre empieza y termina con `*`.

---

## Buffer

@nov El buffer es una copia de las últimas líneas del log guardada en memoria, para poder leerlas rápido sin tocar la tarjeta (ver [Buffers](io.md#buffers)).

### enable_log_buffer

```cpp
void enable_log_buffer(bool on = true);
```

@nov Activa el buffer (o lo borra con `false`). Después, ponle un tamaño con `set_log_buffer_max_size`.

@dev Crea o cierra la entrada de `buffers` con clave `/usd/logs/log_<runid>.log`. `initBuffer` deja el máximo en `0`: define el tamaño enseguida (Bootstrap usa `128`).

### set_log_buffer_max_size

```cpp
void set_log_buffer_max_size(int maxLines);
```

@nov Cuántas líneas guarda como máximo (cuando se llena, se borra la más vieja).

### get_log_buffer_max_size

```cpp
int get_log_buffer_max_size();
```

@nov Devuelve ese máximo (`0` si el buffer no existe).

### refresh_log_buffer

```cpp
void refresh_log_buffer();
```

@nov Vuelve a llenar el buffer con las últimas líneas del archivo de la SD. Útil si se activó el buffer a mitad del programa.

### clear_log_buffer

```cpp
void clear_log_buffer();
```

@nov Vacía el buffer. El archivo de la SD no se toca.

---

## Ejemplo

```cpp
using namespace Sysinternals;

// Que las advertencias también hagan vibrar, y que ERROR guarde su último mensaje
MainLog::enable_output(enums::Level::WARN, enums::Dest::RUMBLE);
static std::string ultimoError;
MainLog::set_string_pointer(enums::Level::ERROR, &ultimoError);

MainLog::log_error("MD12", "The motor has disconnected");
// SD:       [00:12.830] ERROR | MD12: The motor has disconnected
// Control:  (E) MD12      (y vibra "..")
// ultimoError = "MD12: The motor has disconnected"

auto ultimas = MainLog::fetch_log_by_lines(5);
auto errores = MainLog::fetch_log_by_level(enums::Level::ERROR, 0, enums::Source::SDFILE);
```

## Limitaciones

- @dev `SDFILE` lee con `ExtConfig::Text::read_lines` (límite `MAX_READ`, 64 KB) y las últimas líneas pueden faltar: `appendMain` escribe en una task aparte.
- @dev `getProfile` devuelve un puntero sin inicializar si le pasan un `Level` fuera del enum.
- @nov El control ignora órdenes que llegan con menos de 50 ms de diferencia; algunos avisos del control pueden perderse.
- @dev La carpeta `logs/` debe existir en la SD (ver [io](io.md)).
- @nov Para más logs (de un subsistema, de un sensor) usa [OtherLogs](otherlogs.md): funciona igual, pero cada log lleva su archivo y sus perfiles.
