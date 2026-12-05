# Utildef

`#include "nitrogen/utildef/extconfig.hpp"` · `#include "nitrogen/utildef/utils.hpp"`

@nov **Utildef** son unos atajos pequeños que comparte todo Nitrogen. No son funciones que llames cada día: son abreviaturas que hacen el código más corto y fácil de leer.

@dev Carpeta de macros y declaraciones de uso global. Casi todo se incluye solo al usar `Nitrogen.hpp`.

| Archivo | Qué trae |
|---|---|
| `utildef/extconfig.hpp` | Los atajos de ExtConfig: `resolvePath`, `cpath`, `openfile`, `filenoexist`, `filedontopen`, `sizevalid` (ver [Ayudas internas](../extconfig/io.md#ayudas-internas)) |
| `utildef/utils.hpp` | Utilidades globales: `quit()` y el acceso a la API interna de VEX |

## quit

```cpp
#define quit() vexSystemExitRequest()
```

@nov **Cierra el programa del robot**, como pulsar "salir". Lo usa el [Bootstrap](../elementals/bootstrap.md) cuando alguien decide no continuar.

@dev Macro sobre `vexSystemExitRequest()`, que `utils.hpp` declara como `extern "C"` (no está en la API pública de PROS). Pide al sistema VEX terminar el programa.

> [!CUIDADO]
> @nov Los atajos quedan disponibles en todo el programa, así que no uses estos nombres (`quit`, `cpath`...) para tus propias variables.
>
> @dev Son macros del preprocesador: colisionan con cualquier identificador del mismo nombre.
