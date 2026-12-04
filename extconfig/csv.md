# ExtConfig::CSV

`#include "nitrogen/extconfig/csv.h"`

@nov Un archivo **CSV** (`.csv`) es una **tabla** guardada como texto. Cada renglón del archivo es una fila de la tabla, y los valores de cada fila se separan con comas. Se puede abrir con Excel o con Google Sheets y se ve como una hoja de cálculo normal.

@dev Lectura y escritura de tablas `.csv` (RFC 4180), con separador configurable. Se abren directamente en Excel, Sheets o Python.

@nov Lo más útil para un robot es **registrar datos mientras funciona**: por ejemplo, anotar cada décima de segundo dónde está y qué tan rápido va. Después sacas la tarjeta, abres el archivo en tu computadora y haces gráficas para descubrir por qué el robot falló en cierto momento.

@dev Uso principal: **registrar datos** (odometría, PID, sensores) para analizarlos offline.

| Elemento | En una frase |
|---|---|
| [`Row`](#row) / [`Table`](#table) | Los tipos que representan una fila y la tabla completa |
| [`read_all`](#read_all) | Leer un `.csv` de la tarjeta |
| [`write_all`](#write_all) | Guardar una tabla completa en un archivo |
| [`append_row`](#append_row) | Agregar una fila nueva al final |
| [`parse`](#parse) / [`dump`](#dump) | Convertir entre texto y tabla, sin usar la tarjeta |

## Cómo se ve un archivo CSV

```
tiempo,x,y,nota
0,0.0,0.0,inicio
20,1.2,3.4,"giro, rápido"
40,2.0,5.1,"dijo ""hola"""
```

@nov Abierto en Excel, esto es una tabla de 4 columnas y 3 filas (más la primera, que hace de títulos).

@dev Tabla de 4 columnas; la primera fila es el encabezado por convención, no por el formato.

| Regla | Qué significa |
|---|---|
| Separador | Los valores de una fila se separan con coma (`,`). Todas las funciones permiten usar otro símbolo, por ejemplo `';'`, que es el que usa Excel en español en muchos países |
| Comillas | Si un valor contiene una coma, comillas o un salto de línea, se escribe entre comillas (`"giro, rápido"`) para que no se confunda con el separador. Una comilla dentro de un valor se escribe doble (`""`) |
| Filas | Cada fila va en su propia línea. Se aceptan `\n` y `\r\n` |
| Líneas vacías | Se ignoran |
| Títulos | No tienen nada especial: la primera fila es una fila más. Si quieres títulos, escríbelos tú como primera fila |
| Todo es texto | Los números también se leen como texto. Para usarlos como número, conviértelos con `std::stod` (decimales) o `std::stoi` (enteros) |

> [!NOTA]
> @nov Una comilla en medio de un valor que no está entre comillas (`ab"c`) se toma como una comilla normal.
>
> @dev Una `"` solo abre un campo entrecomillado si es el primer carácter del campo; en medio de un campo es literal.

## Cómo lee el texto

@nov La función `parse` recorre el texto **letra por letra** y va armando valores, filas y la tabla. No basta con cortar por líneas, porque un valor entre comillas puede contener comas e incluso saltos de línea sin que eso signifique una fila nueva.

@dev `parse` es una máquina de estados de un solo paso (dos estados: campo normal y campo entrecomillado), para que comas y saltos de línea dentro de comillas no partan el registro.

```mermaid
stateDiagram-v2
  [*] --> Campo
  Campo --> Campo: letra normal
  Campo --> Comillas: abre comillas (al inicio del valor)
  Comillas --> Comillas: cualquier letra
  Comillas --> Comillas: "" (una comilla de verdad)
  Comillas --> Campo: cierra comillas
  Campo --> Campo: coma = valor nuevo
  Campo --> Campo: salto de línea = fila nueva
```

## Ejemplo: registrar el recorrido del robot

{% raw %}
```cpp
void autonomous() {
    ExtConfig::CSV::write_all("odom.csv", {{"t_ms", "x", "y", "h"}}); // primera fila: títulos

    uint32_t t0 = pros::millis(); // hora de inicio, en milisegundos
    while (/* el autónomo sigue corriendo */ true) {
        ExtConfig::CSV::append_row("odom.csv", {
            std::to_string(pros::millis() - t0),
            std::to_string(x), std::to_string(y), std::to_string(h)
        });
        pros::delay(100); // espera 100 ms antes de anotar la siguiente fila
    }
}
```
{% endraw %}

@nov El "autónomo" es la parte del partido en la que el robot se mueve solo, sin control humano. Las variables `x`, `y` y `h` serían la posición y la dirección del robot, que aquí damos por conocidas.

@dev `x`, `y`, `h` son la pose de la odometría, que el ejemplo da por disponible.

> [!CUIDADO]
> @nov Cada `append_row` abre el archivo, escribe y lo cierra, y eso toma varios milisegundos. No la llames en cada vuelta rápida del programa (cada 10 ms): anota cada 50 o 100 ms. Otra opción es juntar las filas en una `Table` en memoria y guardarlas todas juntas al final con `write_all`.
>
> @dev Cada `append_row` hace open/write/close en la SD (varios ms). Muestra a 50–100 ms, o acumula filas en una `Table` y vuelca con `write_all` al final.

---

## Referencia

### Row

```cpp
using ExtConfig::CSV::Row = std::vector<std::string>;
```

@nov Una **fila**: una lista de textos, en orden. Por ejemplo `{"20", "1.2", "3.4", "giro"}`.

@dev Una fila: sus campos en orden.

### Table

```cpp
using ExtConfig::CSV::Table = std::vector<Row>;
```

@nov La **tabla completa**: una lista de filas. Para pedir un valor, se indica primero la fila y luego la columna: `table[fila][columna]`. Ambas empiezan en **0**. Las filas no tienen que tener todas la misma cantidad de valores.

@dev La tabla completa: `table[fila][columna]`, índices desde 0. Las filas pueden tener longitudes distintas, así que comprueba `size()` antes de indexar.

```cpp
ExtConfig::CSV::Table t = ExtConfig::CSV::read_all("odom.csv");
for (size_t i = 1; i < t.size(); i++) {          // empieza en 1 para saltarse la fila de títulos
    double x = std::stod(t[i][1]);               // columna 1 de esa fila, convertida a número
}
```

### read_all

```cpp
Table ExtConfig::CSV::read_all(const char* path, char sep = ',');
```

@nov Lee un archivo `.csv` de la tarjeta y lo convierte en una tabla.

@dev Equivale a `parse(read_all_string(path), sep)`.

| Parámetro | Qué es |
|---|---|
| `path` | El archivo a leer |
| `sep` | El símbolo que separa los valores. Si no lo escribes, es la coma |

@nov **Devuelve:** la tabla. Si no hay tarjeta, el archivo no existe o pesa más de 64 KB, devuelve una tabla vacía.

@dev **Devuelve:** la tabla; vacía si no hay SD, el archivo no existe o supera `MAX_READ`.

### write_all

```cpp
bool ExtConfig::CSV::write_all(const char* path, const Table& table, char sep = ',');
```

@nov Guarda una tabla en un archivo `.csv`. **Reemplaza lo que hubiera antes.** Solo pone comillas a los valores que las necesitan, para que el archivo quede limpio.

@dev Escribe `dump(table, sep)` truncando el archivo. Solo entrecomilla los campos que lo requieren.

**Devuelve:** `true` si se guardó, `false` si falló.

### append_row

```cpp
bool ExtConfig::CSV::append_row(const char* path, const Row& row, char sep = ',');
```

@nov Agrega **una fila nueva al final** del archivo, sin leer ni tocar lo que ya había. Si el archivo no existe, lo crea.

@dev Agrega `dump({row}, sep)` con `append_string`: no lee el archivo y lo crea si no existe.

**Devuelve:** `true` si se escribió, `false` si falló.

```cpp
ExtConfig::CSV::append_row("pid.csv", {"0.8", "0.05", "ok"});
```

### parse

```cpp
Table ExtConfig::CSV::parse(const std::string& text, char sep = ',');
```

@nov Convierte un **texto** en formato CSV en una tabla. No toca la tarjeta: trabaja con un texto que ya tienes en el programa.

@dev Parser puro, sin SD (útil para probar). Acepta `\n`, `\r` y `\r\n`, e ignora las líneas vacías.

```cpp
auto t = ExtConfig::CSV::parse("a,b\n1,\"x,y\"\n");
// t[1][1] vale "x,y"
```

### dump

```cpp
std::string ExtConfig::CSV::dump(const Table& table, char sep = ',');
```

@nov Hace lo contrario de `parse`: convierte una tabla en un texto CSV, con una línea por fila. Si conviertes una tabla a texto y luego de vuelta a tabla, obtienes la misma tabla, salvo las filas totalmente vacías, que `parse` ignora.

@dev Serializa una línea terminada en `\n` por fila. `parse(dump(t)) == t` salvo filas totalmente vacías, que `parse` descarta.
