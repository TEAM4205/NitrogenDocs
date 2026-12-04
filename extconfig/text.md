# ExtConfig::Text

`#include "nitrogen/extconfig/text.h"`

@nov Con estas funciones trabajas con archivos de texto **línea por línea**, como si fuera un cuaderno: puedes leer la línea 3, cambiar la línea 5 o agregar una línea nueva entre dos existentes. Por dentro usan las funciones básicas de [`ExtConfig`](io.md).

@dev Manejo de archivos de texto **por líneas**, construido sobre [`read_all_string`](io.md#read_all_string) y [`write_all_string`](io.md#write_all_string).

| Función | En una frase |
|---|---|
| [`read_all`](#read_all) | Leer todo el archivo como un solo texto |
| [`read_lines`](#read_lines) | Leer el archivo como una lista de líneas |
| [`write_all`](#write_all) | Reemplazar todo el contenido |
| [`write_lines`](#write_lines) | Reemplazar todo el contenido usando una lista de líneas |
| [`write_line`](#write_line) | Cambiar una línea |
| [`append_text`](#append_text) | Agregar texto al final |
| [`append_line`](#append_line) | Meter una línea nueva en el lugar que elijas |

> [!IMPORTANT]
> @nov **Dos formas de contar líneas.** `write_line` cuenta como lo hace una persona: la primera línea es la **1**. En cambio `append_line` cuenta como lo hace la computadora: la primera posición es la **0**. Es la confusión más común, así que revisa cuál estás usando.
>
> @dev **Numeración inconsistente por diseño:** `write_line` usa líneas desde **1**; `append_line` usa el **índice del vector** (desde 0, y negativos desde el final).

---

### read_all

```cpp
std::string ExtConfig::Text::read_all(const char* path);
```

@nov Lee todo el archivo y te lo entrega como un único texto largo. Es lo mismo que [`ExtConfig::read_all_string`](io.md#read_all_string).

@dev Wrapper de [`ExtConfig::read_all_string`](io.md#read_all_string).

### read_lines

```cpp
std::vector<std::string> ExtConfig::Text::read_lines(const char* path);
```

@nov Lee el archivo y lo corta en líneas. Te entrega una **lista** donde cada elemento es una línea del archivo.

@dev Lee el archivo y lo separa por `\n` (con `std::getline` sobre un `istringstream`), tras eliminar todos los `\r`.

Detalles de cómo lo hace:
- Las líneas llegan sin el salto de línea del final.
- Si el archivo se creó en Windows, quita los caracteres extra invisibles (`\r`).
- Las líneas en blanco del medio se conservan (como un texto vacío `""`).
- Si el archivo termina con un salto de línea, no se inventa una línea vacía extra al final.

@nov **Devuelve:** la lista de líneas, o una lista vacía `{}` si no se pudo leer o el archivo está vacío.

@dev **Devuelve:** el vector de líneas; `{}` si la lectura falla o el archivo está vacío.

```cpp
for (const std::string& linea : ExtConfig::Text::read_lines("autonomos.txt")) {
    printf("%s\n", linea.c_str());
}
```

@nov Ese `for` significa "para cada línea de la lista, imprímela".

### write_all

```cpp
bool ExtConfig::Text::write_all(const char* path, const std::string& text);
```

@nov Escribe un texto en el archivo y **borra todo lo que había antes**. Es lo mismo que [`ExtConfig::write_all_string`](io.md#write_all_string).

@dev Wrapper de [`ExtConfig::write_all_string`](io.md#write_all_string) (trunca).

### write_lines

```cpp
bool ExtConfig::Text::write_lines(const char* path, std::vector<std::string> text);
```

@nov Escribe una lista de líneas en el archivo, cada una en su propio renglón. **Borra lo que había antes.**

@dev Une las líneas poniendo `\n` tras cada una (incluida la última) y trunca el archivo.

```cpp
ExtConfig::Text::write_lines("autonomos.txt", {"izquierda", "derecha", "skills"});
```

@nov Queda un archivo con tres renglones: `izquierda`, `derecha` y `skills`.

### write_line

```cpp
bool ExtConfig::Text::write_line(const char* path, const std::string& text, int line);
```

@nov Cambia **una sola línea** y deja todas las demás como estaban.

@dev Reemplaza la línea `line` (desde 1): lee todas las líneas, modifica una y reescribe el archivo.

| Parámetro | Qué es |
|---|---|
| `text` | El texto nuevo de esa línea (sin salto de línea) |
| `line` | Qué línea cambiar. La primera es la **1** |

@nov **Devuelve:** `true` si se cambió. `false` si esa línea no existe (por ejemplo, pedir la línea 10 en un archivo de 3 líneas) o si no se pudo escribir.

@dev **Devuelve:** `false` si `line < 1` o `line > cantidad de líneas`, o si falla la escritura.

```cpp
// Antes:   izquierda / derecha / skills
ExtConfig::Text::write_line("autonomos.txt", "derecha_v2", 2);
// Después: izquierda / derecha_v2 / skills
```

> [!NOTA]
> @nov Para cambiar una línea, la función lee el archivo completo, modifica esa línea y vuelve a escribir todo. Por eso respeta el límite de 64 KB y no conviene usarla en un ciclo rápido.
>
> @dev Es O(tamaño del archivo) por llamada y queda acotada por `MAX_READ`; evítala en bucles de control.

### append_text

```cpp
bool ExtConfig::Text::append_text(const char* path, const std::string& text, bool addLinescape = false);
```

@nov Agrega un texto **al final** del archivo, sin borrar nada.

@dev Agrega `text` al final con [`append_string`](io.md#append_string); opcionalmente añade `\n`.

| Parámetro | Qué es |
|---|---|
| `text` | El texto a agregar |
| `addLinescape` | Si es `true`, agrega un salto de línea después del texto. Si no lo pones, vale `false` |

```cpp
ExtConfig::Text::append_text("eventos.txt", "autonomo terminado", true);
```

### append_line

```cpp
bool ExtConfig::Text::append_line(const char* path, const std::string& text, int line);
```

@nov **Mete una línea nueva** en la posición que elijas. Las líneas que estaban desde ahí hacia abajo se corren un lugar. Como se cuenta desde 0 (ver el aviso de arriba), el número indica "cuántas líneas quedan antes de la nueva".

@dev Inserta `text` en el índice `line` del vector de líneas y reescribe el archivo. Un índice mayor que el tamaño inserta al final; los negativos cuentan desde el final.

| Si `line` vale… | La línea nueva queda… |
|---|---|
| `0` | Al principio del archivo |
| `1`, `2`, `3`… | Después de esa cantidad de líneas. Si pides un número más grande que la cantidad de líneas, queda al final |
| `-1` | Al final del archivo |
| `-2` | Justo antes de la última línea |
| `-3`, `-4`… | Se cuenta hacia atrás desde el final. Si te pasas, queda al principio |

```cpp
// El archivo x.txt tiene:  a / b / c
ExtConfig::Text::append_line("x.txt", "NUEVA", 1);   // a / NUEVA / b / c
ExtConfig::Text::append_line("x.txt", "FIN", -1);    // ... / c / FIN
ExtConfig::Text::append_line("x.txt", "INICIO", 0);  // INICIO / a / ...
```

@nov Igual que [`write_line`](#write_line), lee y reescribe el archivo completo, así que no la uses en ciclos rápidos.

@dev Misma nota de coste que [`write_line`](#write_line): lee y reescribe todo el archivo.
