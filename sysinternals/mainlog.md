# MainLog (log principal)

`#include "nitrogen/sysinternals/mainlog.h"`

@nov Es el **diario del robot**: tú dices *qué pasó* (`INFO`, `WARN`, `ERROR`, `CRITIC`) y MainLog lo anota donde quieras: la tarjeta SD, la pantalla del brain, una variable de texto, el control (en texto) y la vibración del control. Cada lugar puede mostrar el mensaje con **su propio formato**.

@dev Gestor de logs en `namespace MainLog`. Cada llamada recorre los destinos activos, arma el texto de cada uno con su plantilla y lo entrega. La SD usa [Sysinternals (io)](io.md) (`initMain` + `appendMain`), así que la hora la pone el `io` y no MainLog. **Es un estado global a propósito:** hay un solo log principal.

Un registro en la SD se ve así:

```
[00:12.830] ERROR | MD12: The motor has disconnected
[MM:SS.CCC] NIVEL | CODIGO: Mensaje
```

## Conceptos

| Concepto | Qué es |
|---|---|
| **Nivel** (`Level`) | `INFO`, `WARN`, `ERROR`, `CRITIC`, de menos a más grave |
| **Código** | Una etiqueta corta de quién habla: `"MD12"`, `"BAT"`... |
| **Destino** (`Dest`) | A dónde va: `SD`, `LCD`, `STR`, `CTRL_TEXT`, `CTRL_RUMBLE` |
| **Plantilla** | Cómo se escribe el mensaje en cada destino |

Estado inicial de los destinos:

| Destino | Prendido | Plantilla por defecto |
|---|---|---|
| `SD` | sí | `%level% \| %code%: %message%` |
| `LCD` | no (necesita `pros::lcd::initialize()`) | igual que SD |
| `STR` | sí | igual que SD |
| `CTRL_TEXT` | no | `[%level.1%] %code%` |
| `CTRL_RUMBLE` | no | `.` INFO, `..` WARN, `-` ERROR, `---` CRITIC |

@dev Todos arrancan con nivel mínimo `INFO`. En `CTRL_RUMBLE` la "plantilla" es el patrón de vibración: `.` corto, `-` largo, espacio pausa.

## Plantillas

Dentro de una plantilla puedes poner estos pedazos entre `%`:

| Pedazo | Se reemplaza por |
|---|---|
| `%time%` | La hora `[mm:ss.ms]` (la del `io`) |
| `%level%` | `INFO`, `WARN`, `ERROR` o `CRITIC` |
| `%code%` | El código |
| `%message%` | El mensaje |
| `%%` | Un `%` de verdad |

**Recortar:** agrega `.N` para quedarte con las primeras N letras. `%code.3%` con `MD12` da `MD1`; `%level.1%` da `E`.

También puedes poner **texto fijo** (`"ERROR OCURRED"`) o mezclar: `"[%level.1%] %code%"` se ve como `[I] MD12`.

> [!CUIDADO]
> @nov No uses `%time%` en la plantilla de la SD: el log de la tarjeta ya agrega la hora solo y saldría repetida.
>
> @dev `appendMain` antepone `timestamp()` por su cuenta. Un token desconocido (`%foo%`) se deja tal cual, solo se consume el `%` inicial.

| Función | En una frase |
|---|---|
| [`enable`](#enable) | Prende o apaga un destino |
| [`set_min_level`](#set_min_level) | Nivel mínimo de un destino |
| [`set_format`](#set_format) | Plantilla de un destino (o de un nivel) |
| [`log`](#log) | Loggea un texto tal cual |
| [`info` / `warn` / `error` / `critic`](#info-warn-error-critic) | Loggea con formato de C |
| [`get`](#get) | Todo el log en un string |
| [`last`](#last) | Las últimas N líneas |
| [`search`](#search) | Las líneas que contienen un texto |
| [`clear`](#clear) | Vacía la variable string |

---

### enable

```cpp
void MainLog::enable(Dest d, bool on = true);
```

@nov Prende (o apaga con `false`) un destino.

### set_min_level

```cpp
void MainLog::set_min_level(Dest d, Level lvl);
```

@nov Ese destino ignora todo lo que sea menos grave que `lvl`. Ej: la vibración solo en `ERROR` y `CRITIC`.

### set_format

```cpp
void MainLog::set_format(Dest d, const std::string& fmt);
void MainLog::set_format(Dest d, Level lvl, const std::string& fmt);
```

@nov La primera cambia la plantilla de **todos los niveles** del destino; la segunda, solo de un nivel (por ejemplo, un texto distinto para `CRITIC` en el control).

### log

```cpp
void MainLog::log(Level lvl, const char* code, const std::string& msg);
```

@nov Anota `msg` tal cual, sin interpretar `%`.

@dev Toma `g_mtx` (varias tasks pueden loggear). Por destino activo con `lvl >= min`: `expand` y entrega. `SD` → `initMain()` + `appendMain`; `LCD` → `set_text` rotando las 8 líneas (solo si el LLEMU está inicializado); `STR` → vector con tope de 200 líneas (se bota la más vieja); `CTRL_TEXT` → `set_text(0,0)` rellenado a 15 caracteres; `CTRL_RUMBLE` → `rumble(patron)`.

### info, warn, error, critic

```cpp
void MainLog::info(const char* code, const char* fmt, ...);
void MainLog::warn(const char* code, const char* fmt, ...);
void MainLog::error(const char* code, const char* fmt, ...);
void MainLog::critic(const char* code, const char* fmt, ...);
```

@nov Atajos de `log` que aceptan formato de C (`%d`, `%s`, `%.2f`...).

```cpp
MainLog::error("MD12", "The motor has disconnected");
MainLog::warn("BAT", "Bateria al %d%%", 18);
```

@dev El mensaje se arma con `vsnprintf` en un buffer de 256 bytes: lo más largo se corta. El formato de C aplica solo al mensaje, no a las plantillas.

### get

```cpp
std::string MainLog::get(Source src = MEM);
```

@nov Todo el log en un string, una línea por renglón. `src` puede ser `MEM` (la variable, lo por defecto) o `SDFILE` (el archivo de la tarjeta).

### last

```cpp
std::vector<std::string> MainLog::last(size_t n, Source src = MEM);
```

@nov Las últimas `n` líneas (o todas, si hay menos).

### search

```cpp
std::vector<std::string> MainLog::search(const std::string& text, Source src = MEM);
```

@nov Las líneas que contienen `text` (distingue mayúsculas).

### clear

```cpp
void MainLog::clear();
```

@nov Vacía la variable string. El archivo de la SD no se toca.

---

## Ejemplo

```cpp
MainLog::enable(MainLog::CTRL_TEXT);
MainLog::enable(MainLog::CTRL_RUMBLE);
MainLog::set_min_level(MainLog::CTRL_RUMBLE, MainLog::ERROR);       // Solo vibra en ERROR y CRITIC
MainLog::set_format(MainLog::CTRL_TEXT, MainLog::CRITIC, "ERROR OCURRED"); // Texto fijo para CRITIC

MainLog::error("MD12", "The motor has disconnected");
// SD:      [00:12.830] ERROR | MD12: The motor has disconnected
// Control: [E] MD12   (y vibra "-")

auto ultimas = MainLog::last(5);
auto errores = MainLog::search("ERROR", MainLog::SDFILE);
```

## Limitaciones

- @nov El control ignora órdenes que llegan con menos de 50 ms de diferencia: si activas texto y vibración a la vez, o loggeas muy seguido, algunos avisos del control se pierden.
- @dev `SDFILE` lee con `ExtConfig::Text::read_lines` (límite `MAX_READ`, 64 KB) y las últimas líneas pueden faltar: `appendMain` escribe en una task aparte.
- @dev `STR` guarda máximo 200 líneas (`MAX_HIST`).
- @dev La carpeta `logs/` debe existir en la SD (ver [io](io.md)).
