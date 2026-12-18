# Perfiles de log

`archivo.cfg` (cualquier nombre y carpeta dentro de la MicroSD)

@nov Un **perfil de log** es un archivo de texto que dice **a dónde va** un tipo de mensaje del robot y **cómo se escribe** en cada lugar. Hay un perfil por cada nivel (`INFO`, `WARN`, `ERROR`, `CRITIC`): por ejemplo, que los `ERROR` vibren el control y se muestren en su pantalla, mientras que los `INFO` solo se guarden en la tarjeta. Con este archivo puedes cambiar eso **sin recompilar**.

@dev Un perfil es un `Sysinternals::detail::LogProfile` serializado como [`.cfg`](../extconfig/configs.md). Lo lee `buildFromCfg` y lo escribe `buildForCfg` (ambas en `mainlog.cpp`), y lo usan tanto [MainLog](../sysinternals/mainlog.md) como [OtherLogs](../sysinternals/otherlogs.md). Cada nivel tiene su propio archivo; **no** hay un nombre obligatorio.

## Los destinos

Un mensaje puede ir a varios lugares a la vez; cada uno se enciende y se escribe por separado:

| Destino | Qué hace |
|---|---|
| `sdlog` | Lo anota en el archivo de la tarjeta |
| `string` | Lo deja en una variable de texto (`std::string`) del programa |
| `serial` | Lo imprime en la terminal de PROS |
| `controller` | Lo muestra como texto en la pantalla del control |
| `rumble` | Hace vibrar el control |
| `buffer` | Lo guarda en una copia en memoria, para leer lo último que pasó sin tocar la tarjeta |

## Formato del archivo

Es un `.cfg`: líneas `clave = valor`, secciones `[nombre]` opcionales (las claves de una sección quedan como `nombre.clave`) y comentarios con `#` o `;`. Todas las claves son **opcionales**: lo que el archivo no diga **se queda como estaba**.

```ini
[controller]
master = 1
partner = 1
rumble_pattern = ..

[enable]
buffer = 0
controller = 1
rumble = 1
sdlog = 1
serial = 1
string = 1

[format]
buffer = [%time%] %level% | %code%: %message%
controller = (%level.1%) %code%
sdlog = %level% | %code%: %message%
serial = %level% | %code%: %message%
string = %code%: %message%
```

## Campos

### `[enable]`: qué destinos están prendidos

| Clave | Tipo | Qué hace |
|---|---|---|
| `enable.sdlog` | booleano | Escribe en la tarjeta |
| `enable.string` | booleano | Deja el mensaje en la variable de texto |
| `enable.serial` | booleano | Imprime en la terminal de PROS |
| `enable.controller` | booleano | Muestra texto en el control |
| `enable.rumble` | booleano | Vibra el control |
| `enable.buffer` | booleano | Guarda en el buffer en memoria |

Los booleanos aceptan `1`/`0`, `true`/`false`, `si`/`yes`/`no`, `on`/`off` (en cualquier combinación de mayúsculas). Un valor que no se entiende cuenta como `false`.

### `[controller]`: qué control y cómo vibra

| Clave | Tipo | Qué hace |
|---|---|---|
| `controller.master` | booleano | Usa el control principal (para el texto y la vibración) |
| `controller.partner` | booleano | Usa el control secundario |
| `controller.rumble_pattern` | texto | El patrón de vibración: `.` corta, `-` larga, espacio pausa. Ej: `..`, `---`, `-.-` |

> [!CUIDADO]
> @nov Para que el control haga algo hacen falta **dos** cosas prendidas: el destino (`enable.controller` o `enable.rumble`) **y** el control (`controller.master` o `controller.partner`). Si prendes uno solo, no ocurre nada.

### `[format]`: cómo se escribe en cada destino

| Clave | Para | Por defecto |
|---|---|---|
| `format.sdlog` | La tarjeta | `%level% \| %code%: %message%` |
| `format.string` | La variable de texto | `%code%: %message%` |
| `format.serial` | La terminal | `%level% \| %code%: %message%` |
| `format.controller` | La pantalla del control | `(%level.1%) %code%` |
| `format.buffer` | El buffer | `[%time%] %level% \| %code%: %message%` |

Cada formato es una **plantilla**: texto fijo con pedazos entre `%` que se reemplazan por los datos del mensaje.

| Pedazo | Se reemplaza por |
|---|---|
| `%time%` | La hora `mm:ss.ms` (sin corchetes) |
| `%level%` | `INFO`, `WARN`, `ERROR` o `CRITIC` |
| `%code%` | El código del mensaje (`MD12`) |
| `%message%` | El mensaje |
| `%%` | Un `%` de verdad |

Agrega `.N` para quedarte con las primeras N letras: `%code.3%` con `MD12` da `MD1`; `%level.1%` da `E`.

> [!CUIDADO]
> @nov **No uses `%time%` en `format.sdlog`**: el archivo de la tarjeta ya agrega la hora solo, y saldría repetida. Úsalo en el buffer o la terminal.
>
> @dev Si cambias `format.sdlog` o `format.buffer` para que el nivel ya no vaya justo después de la hora, [`fetch_log_by_level`](../sysinternals/mainlog.md#fetch_log_by_level) deja de poder filtrar por nivel (busca el nombre del nivel en esa posición).

## Valores por defecto de cada nivel

Cada nivel arranca así (los formatos de arriba aplican a los cuatro):

| Nivel | `sdlog` | `string` | `serial` | `controller` | `rumble` | `buffer` | `rumble_pattern` | master / partner |
|---|---|---|---|---|---|---|---|---|
| `INFO` | 1 | 1 | 0 | 0 | 0 | 0 | `.` | 0 / 0 |
| `WARN` | 1 | 1 | 1 | 0 | 0 | 0 | `.` | 0 / 0 |
| `ERROR` | 1 | 1 | 1 | 1 | 1 | 0 | `..` | 1 / 1 |
| `CRITIC` | 1 | 1 | 1 | 1 | 1 | 1 | `---` | 1 / 1 |

## Cómo se usa un perfil

Hay tres formas de cargarlo:

| Cómo | Dónde |
|---|---|
| **Desde el [`.rebase`](rebase.md)**: pones la ruta en `sysinternals.mainlog.profiles.<nivel>` y se carga solo al arrancar | Sin tocar código |
| **Desde el código:** `MainLog::load_profile_from_file(Level::ERROR, "perfiles/error.cfg")` | Log principal |
| **Para un log secundario:** `OtherLogs::load_profile_from_file("logs/motores", Level::ERROR, "perfiles/error.cfg")` | [OtherLogs](../sysinternals/otherlogs.md) |

Y para **generar** un perfil de partida (con los valores actuales del nivel), en vez de escribirlo a mano:

```cpp
Sysinternals::MainLog::save_current_profile(Sysinternals::enums::Level::ERROR, "perfiles/error.cfg");
```

Queda ordenado en secciones, listo para editar en tu computador.

@dev `load_profile_from_file` parte de **una copia del perfil actual** y sobreescribe solo las claves presentes con valor: se puede ir cargando un archivo encima de otro. `save_current_profile` usa `Configs::save(..., styled = true)`.

## Ejemplos

**Que los avisos también vibren, y la terminal muestre la hora:**

```ini
# perfiles/warn.cfg
[enable]
rumble = 1

[controller]
master = 1
rumble_pattern = -.-

[format]
serial = %time% %level% %code%: %message%
```

**Que `ERROR` solo se guarde en la tarjeta (sin molestar el control):**

```ini
# perfiles/error_silencioso.cfg
[enable]
controller = 0
rumble = 0
```

**Que todos los niveles lleven buffer** (por defecto solo `CRITIC`; es lo que hace la [pantalla de pruebas](../sysinternals/mainlog.md#buffer)):

```ini
[enable]
buffer = 1
```

## Lo que un perfil NO guarda

@dev `stringPath` (la variable donde cae el destino `string`) es un puntero del programa, así que **no** se guarda ni se carga desde el archivo: se asigna en el código con `MainLog::set_string_pointer`. Mientras sea `nullptr`, el destino `string` se ignora aunque `enable.string = 1`. Tampoco existe una clave `enable.buffer` que funcione sin haber activado el buffer con [`enable_log_buffer`](../sysinternals/mainlog.md#enable_log_buffer).

## Ver también

- [.rebase](rebase.md): cargar perfiles al arrancar.
- [MainLog](../sysinternals/mainlog.md) y [OtherLogs](../sysinternals/otherlogs.md): las funciones que usan los perfiles.
- [Sysinternals (io)](../sysinternals/io.md#formato-de-salida-plantillas): el detalle de las plantillas.
- [Configs (.cfg)](../extconfig/configs.md): el formato de texto.
