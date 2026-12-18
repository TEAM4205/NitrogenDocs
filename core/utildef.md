# Utildef

`#include "nitrogen/utildef/extconfig.hpp"` · `#include "nitrogen/utildef/utils.hpp"`

@nov **Utildef** son unos atajos pequeños que comparte todo Nitrogen. No son funciones que llames cada día: son abreviaturas que hacen el código más corto y fácil de leer.

@dev Carpeta de macros y declaraciones de uso global. Casi todo se incluye solo al usar `Nitrogen.hpp`.

| Archivo | Qué trae |
|---|---|
| `utildef/extconfig.hpp` | Los atajos de ExtConfig: `resolvePath`, `cpath`, `openfile`, `filenoexist`, `filedontopen`, `sizevalid` (ver [Ayudas internas](../extconfig/io.md#ayudas-internas)) |
| `utildef/utils.hpp` | Utilidades globales: `quit()`, `str()` y el acceso a la API interna de VEX |
| `utildef/sysinternals_details.hpp` | Ayudas **internas** para cargar perfiles de log desde un `.cfg` (`setFormatConfig`, `setEnableConfig`). Solo se activa con `#define ___Sysinternals___INCLUDE_DETAILS___` antes de incluirlo |

## quit

```cpp
#define quit() vexSystemExitRequest()
```

@nov **Cierra el programa del robot**, como pulsar "salir". Lo usa el [Bootstrap](../elementals/bootstrap.md) cuando alguien decide no continuar.

@dev Macro sobre `vexSystemExitRequest()`, que `utils.hpp` declara como `extern "C"` (no está en la API pública de PROS). Pide al sistema VEX terminar el programa.

## str

```cpp
#define str(x) std::to_string(x)
```

@nov Convierte un número a texto, para no escribir `std::to_string` cada vez. `str(42)` da `"42"`.

```cpp
std::string archivo = "logs/log_" + str(ExtConfig::RunId::get()) + ".log";
```

@dev Macro sobre `std::to_string`: acepta cualquier tipo numérico que ella acepte (`int`, `long`, `float`, `double`...).

## Ayudas de Sysinternals (`sysinternals_details.hpp`)

@nov Dos atajos que usa [MainLog](../sysinternals/mainlog.md) para leer un perfil de log desde un archivo `.cfg`. **No son para uso normal.**

@dev Macros que asumen que existen las variables locales `cfg` (el `Configs::Map` ya cargado), `prf` (el `LogProfile` que se llena), `wst` (`std::string` de trabajo) y `wbl` (`bool` de trabajo). Se protegen con dos guardas: hay que definir `___Sysinternals___INCLUDE_DETAILS___` antes del `#include`, y el archivo se incluye una sola vez (`___Sysinternals___Details___`).

| Macro | Qué hace |
|---|---|
| `setFormatConfig(key, prop)` | Si la clave existe y no está vacía, copia el texto a `prf.prop` |
| `setEnableConfig(key, prop)` | Si la clave existe y no está vacía, la lee como `bool` (`Configs::get_bool`) y la guarda en `prf.prop`. Si no existe, no toca el campo |

> [!CUIDADO]
> @nov Los atajos quedan disponibles en todo el programa, así que no uses estos nombres (`quit`, `cpath`...) para tus propias variables.
>
> @dev Son macros del preprocesador: colisionan con cualquier identificador del mismo nombre.
