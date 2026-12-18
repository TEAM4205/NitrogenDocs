# OtherLogs (logs secundarios)

`#include "nitrogen/sysinternals/otherlogs.h"`

@nov **OtherLogs** son logs **extra**, además del [log principal](mainlog.md). Por ejemplo, uno solo para los motores, otro para la odometría y otro para el autónomo. Funcionan igual que MainLog (mismos niveles, destinos, formatos y filtros), con una diferencia: cada función recibe **la ruta del log** como primer parámetro, para saber a cuál te refieres.

@dev `namespace Sysinternals::OtherLogs`. Cada log abierto tiene su `FILE*` (en `detail::files`), sus 4 perfiles (un `std::array<LogProfile, 4>` en un mapa estático, con clave `resolvePath(path)`) y, si se activa, su buffer. Las funciones usan `detail::Log` con el constructor de ruta (`_main = false`), que ejecuta `secexec()`.

El archivo en la SD se llama `<ruta>_<runid>` (la ruta tal cual, **sin extensión**; ver [RunId](../extconfig/runid.md)).

```cpp
using namespace Sysinternals;

OtherLogs::open_log("logs/motores");                              // abre logs/motores_<runid>
OtherLogs::log_error("logs/motores", "MD12", "Se desconecto el motor %d", 12);
// SD: [00:12.830] ERROR | MD12: Se desconecto el motor 12

OtherLogs::close_log("logs/motores");                             // al terminar
```

> [!CUIDADO]
> @nov Todas las funciones (menos `open_log`) **no hacen nada** si el log no está abierto. Abre siempre el log primero.
>
> @dev `getLogProfile` devuelve `nullptr` si la ruta no está en `profiles`, y cada función sale sin hacer nada. Pasa siempre la **misma ruta** con la que abriste: internamente se resuelve con `resolvePath`, así que `"logs/motores"` y `"/usd/logs/motores"` son la misma.

> [!CUIDADO]
> @nov La carpeta del log debe existir en la tarjeta (Nitrogen no crea carpetas).

## Estado inicial

@nov Al abrir un log, sus 4 niveles arrancan con **los mismos valores que MainLog** (ver [Estado inicial](mainlog.md#estado-inicial)): `INFO` y `WARN` a la SD y al string (`WARN` también al serial); `ERROR` y `CRITIC` además al control (texto y vibración); el buffer solo en `CRITIC`, y solo si lo activas.

## Funciones

| Función | En una frase |
|---|---|
| [`open_log`](#open_log) · [`close_log`](#close_log) | Abre o cierra un log secundario |
| [`enable_output`](#enable_output) · [`set_format`](#set_format) | Destinos y formatos de un nivel |
| [`load_profile_from_file`](#load_profile_from_file) · [`save_current_profile`](#save_current_profile) | Perfil desde/hacia un `.cfg` |
| [`set_control_rumble`](#set_control_rumble) · [`set_string_pointer`](#set_string_pointer) | Vibración y variable string |
| [`log_info` / `log_warn` / `log_error` / `log_critical`](#log_info-log_warn-log_error-log_critical) | Loggear |
| [`fetch_*`](#leer-el-log) | Leer y filtrar el log |
| [`enable_log_buffer`](#buffer) y compañía | El buffer en memoria |

---

### open_log

```cpp
bool Sysinternals::OtherLogs::open_log(const char* path);
```

@nov Abre el log (y lo crea si no existe) y le pone sus perfiles por defecto. **Devuelve** `false` si no se pudo abrir (por ejemplo, si no existe la carpeta).

@dev Llama `detail::initFile(resolvePath(path))`. Si el log ya estaba abierto, **no pisa** sus perfiles ni sus cambios.

### close_log

```cpp
bool Sysinternals::OtherLogs::close_log(const char* path);
```

@nov Cierra el log y **borra sus perfiles y su buffer**. **Devuelve** `false` si no estaba abierto.

@dev `closeBuffer`, `profiles.erase` y `closeFile`. Ver la limitación de `closeFile` en [io](io.md#closefile): cierra al final, cuando ya no haya escrituras pendientes.

## Configuración de perfiles

Igual que en [MainLog](mainlog.md#configuración-de-perfiles), pero con `path` primero:

```cpp
void enable_output(const char* path, Level profile, Dest destination, bool on = true);
void set_format(const char* path, Level profile, Dest destination, std::string& format);
void load_profile_from_file(const char* path, Level profile, const char* cfgpath);
void save_current_profile(const char* path, Level profile, const char* cfgpath);
void set_control_rumble(const char* path, Level profile, const char* rumble);
void set_string_pointer(const char* path, Level profile, std::string* string);
```

@nov `cfgpath` es el `.cfg` del perfil (formato en [Formato del perfil](mainlog.md#formato-del-perfil-cfg)). Los formatos se explican en [Formato de salida](io.md#formato-de-salida-plantillas).

@dev Comparten con MainLog `buildFromCfg` y `buildForCfg` (definidas en `mainlog.cpp`, declaradas `extern` en `otherlogs.cpp`).

## Loggear

### log_info, log_warn, log_error, log_critical

```cpp
void log_info(const char* path, const char* code, const char* msg, ...);
void log_warn(const char* path, const char* code, const char* msg, ...);
void log_error(const char* path, const char* code, const char* msg, ...);
void log_critical(const char* path, const char* code, const char* msg, ...);
```

@nov Igual que en [MainLog](mainlog.md#log_info-log_warn-log_error-log_critical): `msg` acepta formato de C.

@dev Un helper interno `emit` recibe el `va_list`, arma el mensaje, y crea el `Log` con el perfil del nivel y la ruta resuelta.

## Leer el log

```cpp
std::vector<std::string> fetch_all_log(const char* path, Source source = Source::BUFFER);
std::vector<std::string> fetch_log_by_lines(const char* path, size_t n, Source source = Source::BUFFER);
std::vector<std::string> fetch_log_by_timestamp(const char* path, const std::string& timefilter, size_t maxLines = 0, Source source = Source::BUFFER);
std::vector<std::string> fetch_log_by_level(const char* path, Level level, size_t maxLines = 0, Source source = Source::BUFFER);
std::vector<std::string> fetch_log_by_expression(const char* path, const std::string& expression, size_t maxLines = 0, Source source = Source::BUFFER);
```

@nov Funcionan igual que las de [MainLog](mainlog.md#leer-el-log), y los filtros usan los mismos formatos: [hora](io.md#picktimeexpression), [nivel](io.md#picklevel) y [patrón](../elementals/match.md). `Source::BUFFER` lee la copia en memoria (hay que activarla); `Source::SDFILE` lee el archivo.

@dev La clave del buffer (y el archivo que se lee con `SDFILE`) es `bufkey(path)` = `resolvePath(path) + "_" + runid`, el nombre real que abre `initFile`. Los límites de `SDFILE` son los mismos de MainLog (64 KB para los filtros).

## Buffer

```cpp
void enable_log_buffer(const char* path, bool on = true);
void set_log_buffer_max_size(const char* path, int maxLines);
int  get_log_buffer_max_size(const char* path);
void refresh_log_buffer(const char* path);
void clear_log_buffer(const char* path);
```

@nov Igual que el [buffer de MainLog](mainlog.md#buffer), pero de ese log. Actívalo y dale un tamaño antes de usar `Source::BUFFER`.

```cpp
OtherLogs::enable_log_buffer("logs/motores");
OtherLogs::set_log_buffer_max_size("logs/motores", 64);
auto ult = OtherLogs::fetch_log_by_lines("logs/motores", 10);
```

## Limitaciones

- @nov Los archivos secundarios se llaman `<ruta>_<runid>` y no llevan extensión (los del principal sí: `.log`).
- @dev El buffer de un log secundario solo se llena con el perfil que tenga `bufferEnabled` en `true` (por defecto solo `CRITIC`).
- @dev Un log abierto no se cierra solo al terminar el programa: llama `close_log` si quieres limpiar sus perfiles.
