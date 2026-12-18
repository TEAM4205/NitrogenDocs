# Bootstrap

`#include "nitrogen/elementals/bootstrap.hpp"`

@nov El **Bootstrap** es el "encendido" de Nitrogen: lo primero que corre cuando el robot arranca. Revisa que todo esté listo, prepara los registros (logs) y, si algo falta (por ahora, la tarjeta MicroSD), le **pregunta a la persona** qué hacer en vez de fallar sin avisar. También lee un archivo opcional (`.rebase`) con el que puedes cambiar la configuración de los logs **sin recompilar**.

@dev Namespace `Bootstrap`: orquesta el arranque de los módulos, en etapas numeradas con etiquetas `goto` dentro de `initialize()`. Usa [`ExtConfig`](../extconfig/README.md), [`RunId`](../extconfig/runid.md), [`Sysinternals`](../sysinternals/mainlog.md) y [`NativeMenuManager`](native_menu_mgr.md). Se llama desde `initialize()` de PROS.

```cpp
void initialize(){
    Bootstrap::initialize();
}
```

| Elemento | En una frase |
|---|---|
| [`initialize`](#initialize) | La función principal de arranque |
| [`initExtconfig`](#initextconfig) | Revisa que haya MicroSD |
| [`configOverridePaths`](#configoverridepaths) | Lee el archivo `.rebase`, si existe |
| [`initSysinternals`](#initsysinternals) | Abre el log principal y su buffer |
| [`overrideMainlogConfig`](#overridemainlogconfig) | Aplica al log lo que diga el `.rebase` |
| [`firstLogChunks`](#firstlogchunks) | Escribe los primeros mensajes del log |
| [`notifySDDoesntExist`](#notifysddoesntexist) | Pregunta si se continúa sin MicroSD |

> [!NOTA]
> @nov Es un trabajo en progreso: el plan completo (cargar perfiles, autónomos, etc.) está en las notas del archivo `bootstrap.cpp`, pero todavía no está hecho.
>
> @dev Hoy están implementadas: la SD, el `.rebase`, el `RunId` y los logs de Sysinternals. `initialize` declara un `secureboot` local que aún no se usa.

## Etapas del arranque

| # | Etapa (etiqueta) | Qué hace |
|---|---|---|
| 1 | `extconfig_check` | Revisa la MicroSD. Si no está, avisa y salta a la etapa 7 (**modo seguro**, código `1`) |
| 2 | `extconfig_rebase` | Si existe `.rebase`, lo carga (código `2`) |
| 3 | `runid` | Lee el número de ejecución actual y deja listo el siguiente |
| 4 | `sysinternals_init` | Abre el log principal (`logs/log_<runid>.log`) y activa su buffer |
| 5 | `sysinternals_override` | Solo si hay `.rebase`: cambia la configuración del log con lo que diga |
| 6 | `log_firstchunk` | Escribe los primeros mensajes en el log |
| 7 | `finally` | Termina y devuelve el código |

@dev Sin `.rebase`, la etapa 4 salta directo a la 6. En modo seguro (etapa 1 falla) se salta todo hasta `finally`, así que ni el `RunId` ni los logs se inicializan: no hay SD donde escribirlos.

## El archivo `.rebase`

@nov Un archivo opcional en la **raíz de la MicroSD** (`/usd/.rebase`), en formato [`.cfg`](../extconfig/configs.md). Si existe, el arranque se llama "con configuraciones sobreescritas" y puedes cambiar cosas de los logs sin tocar el código. Si no existe, se usa todo por defecto.

| Clave | Qué hace | Por defecto |
|---|---|---|
| `sysinternals.mainlog.profiles.info` | Ruta de un `.cfg` con el perfil del nivel `INFO` | (no cambia) |
| `sysinternals.mainlog.profiles.warn` | Ídem, para `WARN` | (no cambia) |
| `sysinternals.mainlog.profiles.error` | Ídem, para `ERROR` | (no cambia) |
| `sysinternals.mainlog.profiles.critic` | Ídem, para `CRITIC` | (no cambia) |
| `sysinternals.mainlog.maxBufferSize` | Líneas máximas del buffer del log | `128` |

Ejemplo de `.rebase`:

```
[sysinternals]
mainlog.profiles.error=perfiles/error.cfg
mainlog.profiles.critic=perfiles/critic.cfg
mainlog.maxBufferSize=256
```

El formato de cada perfil (`perfiles/error.cfg`) está en [MainLog](../sysinternals/mainlog.md#formato-del-perfil-cfg).

> [!CUIDADO]
> @nov Un `.rebase` mal escrito puede desactivar logs o romper el robot en mitad de una partida, y nada lo protege. Úsalo solo en pruebas.
>
> @dev El arranque deja un aviso de advertencia en el log cuando está en este modo. Los archivos de perfil se cargan con `MainLog::load_profile_from_file`: una clave ausente deja el valor que ya tenía el perfil. Una ruta de perfil vacía o ausente se salta.

## Funciones

### initialize

```cpp
int Bootstrap::initialize();
```

@nov Arranca Nitrogen. **Devuelve**:

| Código | Significado |
|---|---|
| `0` | Todo salió bien |
| `1` | Modo seguro: el robot arrancó **sin MicroSD** |
| `2` | Arrancó con **configuraciones sobreescritas** (hay `.rebase`) |

@dev Recorre las [7 etapas](#etapas-del-arranque). Las variables locales `returning` (el código), `secureboot` y `rebase` llevan el estado entre etapas; `extconfig_rebase_result` se declara arriba porque un `goto` no puede saltarse la inicialización de una variable.

### initExtconfig

```cpp
int Bootstrap::initExtconfig();
```

@nov Revisa que la MicroSD esté puesta. **Devuelve** distinto de `0` si está, `0` si no.

@dev Wrapper de `ExtConfig::available()`.

### configOverridePaths

```cpp
int Bootstrap::configOverridePaths();
```

@nov Busca el archivo `.rebase` en la tarjeta. **Devuelve** `1` si existía (y lo carga), `0` si no.

@dev `ExtConfig::exists(".rebase")` y `ExtConfig::Configs::load(".rebase")` en la variable global `rebaseConfigs`, que después lee `overrideMainlogConfig`.

### initSysinternals

```cpp
int Bootstrap::initSysinternals();
```

@nov Abre el log principal, activa su buffer y lo deja con **128 líneas** de capacidad. Siempre **devuelve** `0`.

@dev `detail::initMain()`, `MainLog::enable_log_buffer()` y `MainLog::set_log_buffer_max_size(128)`. Depende de que el `RunId` ya esté leído (etapa 3).

### overrideMainlogConfig

```cpp
int Bootstrap::overrideMainlogConfig();
```

@nov Aplica lo que diga el `.rebase` sobre el log principal: carga los perfiles de cada nivel que tenga ruta, y cambia el tamaño del buffer. Siempre **devuelve** `0`.

@dev Lee las claves de [`.rebase`](#el-archivo-rebase) de `rebaseConfigs` con `Configs::get` / `Configs::get_int` (el tamaño por defecto es `128`), llama `MainLog::load_profile_from_file` por cada nivel con ruta no vacía y termina con `set_log_buffer_max_size`.

### firstLogChunks

```cpp
int Bootstrap::firstLogChunks(int code);
```

@nov Escribe los primeros mensajes del arranque en el log (bienvenida, número de ejecución, y si hubo `.rebase`). `code` es el código de estado que lleva el arranque en ese momento (`2` = con `.rebase`). Siempre **devuelve** `0`.

@dev Solo usa `MainLog::log_info` / `log_warn`; no cambia ningún estado.

### notifySDDoesntExist

```cpp
void Bootstrap::notifySDDoesntExist();
```

@nov Muestra en la pantalla del Brain el aviso **"Missing MicroSD"** con dos botones, `Yes` y `No`, y escribe `BOOT SD ERROR!` en el control. Si eliges **Yes** (o pasan **30 segundos** sin elegir), el robot sigue sin la SD. Si eliges **No**, el programa se cierra.

@dev Muestra `__menuSDDoesntExist` (un `NativeMenuManager::Dialog`) y espera hasta 30 s con polling de 50 ms. Si `selected > 0` (botón `No`) llama `quit()`; si no (Yes, timeout o abortado) hace `NMM::shutdown()` y limpia la línea 0 del control.

> [!CUIDADO]
> @nov Mientras el aviso está abierto, el arranque espera. Si no hay nadie para pulsar un botón, tarda 30 segundos.
>
> @dev Bloquea `initialize()` de PROS hasta 30 s.

## Variables internas

@dev `__menuSDDoesntExist` y `__finished_notifySDDoesntExist` están declaradas `extern` en el header y definidas en `bootstrap.cpp` (para que haya una sola copia). `__finished_notifySDDoesntExist` aún no se usa. `rebaseConfigs` (el `.rebase` ya cargado) es una variable global de `bootstrap.cpp`. No son parte de la API.
