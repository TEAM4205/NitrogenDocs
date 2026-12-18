# .rebase

`/usd/.rebase` (raíz de la MicroSD)

@nov El **`.rebase`** es un archivo de ajustes **opcional**. Si lo pones en la tarjeta, el robot lo lee al encender y cambia su configuración **sin que tengas que recompilar ni volver a subir el programa**. Si no existe, el robot arranca con todo por defecto y no pasa nada.

@dev Archivo de overrides en formato [`.cfg`](../extconfig/configs.md), leído por [`Bootstrap::configOverridePaths`](../elementals/bootstrap.md#configoverridepaths) en la etapa 2 del arranque. Su sola existencia activa el "modo rebase": `Bootstrap::initialize()` devuelve `2` y ejecuta `overrideMainlogConfig` (etapa 5). Se carga en la variable global `rebaseConfigs`.

¿Para qué sirve? Para cambiar a qué destinos va cada nivel de log, o cuántas líneas guarda el buffer, entre una prueba y otra, editando un texto en la tarjeta con tu computador en vez de recompilar.

> [!CUIDADO]
> @nov Un `.rebase` mal escrito puede apagar logs o romper el robot a mitad de una partida, y nada lo protege. Úsalo para pruebas, y bórralo (o renómbralo) antes de competir.
>
> @dev No hay validación: una clave mal escrita se ignora en silencio, y una ruta de perfil que no existe deja el perfil como estaba (el `.cfg` vacío no cambia nada). El arranque deja una advertencia en el log cuando está en este modo.

## Formato

Es un archivo de texto con líneas `clave = valor`, y secciones opcionales `[nombre]` (las claves de una sección quedan como `nombre.clave`). Las líneas que empiezan con `#` o `;` son comentarios. Más detalles en [Configs (.cfg)](../extconfig/configs.md).

Estas dos formas escriben **lo mismo**:

```ini
# Sin secciones
sysinternals.mainlog.maxBufferSize = 256
```

```ini
# Con sección
[sysinternals]
mainlog.maxBufferSize = 256
```

> [!NOTA]
> @nov Las rutas son relativas a la tarjeta: `perfiles/error.cfg` es `/usd/perfiles/error.cfg`. Las carpetas tienen que existir (Nitrogen no las crea).

## Campos

| Clave | Tipo | Por defecto | Qué hace |
|---|---|---|---|
| `sysinternals.mainlog.profiles.info` | ruta | (no cambia) | `.cfg` con el [perfil](profiles.md) del nivel `INFO` |
| `sysinternals.mainlog.profiles.warn` | ruta | (no cambia) | Ídem, para `WARN` |
| `sysinternals.mainlog.profiles.error` | ruta | (no cambia) | Ídem, para `ERROR` |
| `sysinternals.mainlog.profiles.critic` | ruta | (no cambia) | Ídem, para `CRITIC` |
| `sysinternals.mainlog.maxBufferSize` | entero | `128` | Cuántas líneas guarda el [buffer](../sysinternals/io.md#buffers) del log principal |

@dev Cada clave de perfil que exista y no esté vacía llama `MainLog::load_profile_from_file(nivel, ruta)`. `maxBufferSize` se lee con `Configs::get_int` y se aplica con `MainLog::set_log_buffer_max_size`. Cuando el `.rebase` existe pero no trae `maxBufferSize`, se aplica igualmente `128`.

## Ejemplo completo

```ini
# /usd/.rebase
[sysinternals]
mainlog.profiles.warn   = perfiles/warn.cfg
mainlog.profiles.error  = perfiles/error.cfg
mainlog.profiles.critic = perfiles/critic.cfg
mainlog.maxBufferSize   = 256
```

Con esto, al arrancar: `WARN`, `ERROR` y `CRITIC` usan lo que digan sus archivos, `INFO` sigue por defecto, y el buffer guarda 256 líneas.

## Cuándo se aplica

```mermaid
flowchart TD
  A[Arranca el robot] --> B{¿Hay MicroSD?}
  B -- no --> S[Modo seguro: no se lee nada]
  B -- sí --> C{¿Existe .rebase?}
  C -- no --> D[Todo por defecto]
  C -- sí --> E[Se lee .rebase]
  E --> F[Se abre el log principal]
  F --> G[Se cargan los perfiles y el tamaño del buffer]
```

@nov Los mensajes que se escriban **antes** de aplicar el `.rebase` (los primeros instantes del arranque) usan todavía los perfiles por defecto.

## Cómo crearlo

1. Saca la MicroSD y ábrela en tu computador.
2. Crea un archivo de texto en la raíz llamado exactamente `.rebase` (con el punto, **sin** `.txt` al final; en Windows el Bloc de notas suele agregarlo, revisa que no quede `.rebase.txt`).
3. Pon las claves de arriba que necesites.
4. Devuelve la tarjeta al Brain y reinicia el programa.

Para ver si se aplicó: el arranque devuelve `2` y deja un aviso de advertencia en el [log principal](../sysinternals/mainlog.md).

## Ver también

- [Perfiles de log](profiles.md): el formato de los archivos a los que apunta el `.rebase`.
- [Bootstrap](../elementals/bootstrap.md): cuándo y cómo se lee.
- [Configs (.cfg)](../extconfig/configs.md): el formato de texto.
