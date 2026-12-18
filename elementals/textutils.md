# Text (textutils)

`#include "nitrogen/elementals/textutils.h"`

@nov Aquí hay dos herramientas para trabajar con **texto**. En programación, un texto (como `"hola mundo"`) se llama *string* o *cadena*. Estas herramientas sirven para dos tareas muy comunes: **limpiar** un texto quitándole los espacios sobrantes y **cortarlo** en pedazos.

@dev Utilidades de `std::string` en el namespace global `Text`: recorte de espacios en blanco y partición por separador. No dependen de PROS.

| Función | En una frase |
|---|---|
| [`trim`](#trim) | Quita los espacios del principio y del final |
| [`split`](#split) | Corta un texto en una lista de pedazos |
| [`match`](#match) | Verifica si un texto cumple un patrón (un "regex" barato) |
| [`find_lines`](#find_lines) | Las líneas que cumplen un patrón |
| [`fmtchars_to_string`](#fmtchars_to_string) | Arma un texto con formato de C (`%d`, `%s`, `%.2f`...) |
| [`vfmtchars_to_string`](#vfmtchars_to_string) | Lo mismo, para funciones que reciben `...` |

> [!IMPORTANT]
> @nov **No confundir con `ExtConfig::Text`.** Existen dos cosas llamadas `Text`: este (`Text::trim`, `Text::split`) que trabaja con textos en la memoria del programa, y [`ExtConfig::Text`](../extconfig/text.md) que trabaja con archivos de la tarjeta. Si escribes código dentro de `ExtConfig`, escribe `::Text::trim` (con los dos puntos delante) para asegurarte de usar este.
>
> @dev Hay dos namespaces `Text`: el global (este) y `ExtConfig::Text`. Dentro del código de `ExtConfig`, el nombre sin calificar `Text` se resuelve primero a `ExtConfig::Text`, así que para llamar a estas funciones desde ahí hay que escribir `::Text::trim` / `::Text::split`.

---

### trim

```cpp
std::string Text::trim(const std::string& s);
```

@nov Quita los espacios del **principio y del final** de un texto. Los espacios del medio no se tocan. Cuenta como "espacio" cualquier carácter en blanco: el espacio normal, el tabulador, el salto de línea y otros que no se ven.

@dev Elimina el whitespace inicial y final. Los caracteres considerados son `" \t\n\r\f\v"`. No modifica el original: devuelve una copia.

@nov **Devuelve:** el texto limpio. Si el texto era vacío o solo tenía espacios, devuelve un texto vacío (`""`).

@dev **Devuelve:** el substring recortado, o `""` si `s` es vacío o todo whitespace.

```cpp
Text::trim("   hola mundo  ");  // "hola mundo"
Text::trim("\t x \r\n");        // "x"
Text::trim("     ");            // ""
```

@nov Es muy útil con archivos creados en Windows, donde cada línea termina con un carácter invisible (`\r`) que `trim` también quita.

@dev Como `\r` está en el conjunto, sirve también para limpiar el final de línea CRLF.

### split

```cpp
std::vector<std::string> Text::split(const std::string& s, std::string separator);
```

@nov Corta un texto en **pedazos**, usando un separador. Imagina la frase `"rojo,azul,verde"` y que la cortas cada vez que ves una coma: obtienes tres pedazos, `"rojo"`, `"azul"` y `"verde"`. El resultado es una **lista** (`std::vector`) con los pedazos en orden.

@dev Parte `s` en cada aparición de `separator` y devuelve los tramos en orden. El separador puede tener más de un carácter (`"::"`, `"\r\n"`).

| Parámetro | Qué es |
|---|---|
| `s` | El texto a cortar |
| `separator` | Lo que marca dónde cortar. Puede ser una letra o varias (`","`, `"::"`) |

Cómo se comporta en los casos especiales:

| Si pasa esto… | El resultado |
|---|---|
| Hay dos separadores seguidos (`"a,,b"`) | Se conserva un pedazo vacío: `{"a", "", "b"}` |
| El texto termina con el separador (`"a,b,"`) | El último pedazo es vacío: `{"a", "b", ""}` |
| El texto no tiene el separador | Una lista con el texto completo |
| El texto está vacío (`""`) | Una lista con un solo pedazo vacío: `{""}` |
| El separador está vacío (`""`) | Una lista con el texto completo (no hay dónde cortar) |

```cpp
auto partes = Text::split("rojo,azul,verde", ",");
// partes[0] == "rojo", partes[1] == "azul", partes[2] == "verde"

auto lineas = Text::split("uno\ndos\ntres", "\n"); // cortar por líneas
```

@nov Los pedazos se entregan tal cual, **sin limpiar**: si el texto era `"a, b"`, el segundo pedazo es `" b"` con su espacio. Si no lo quieres, pásale cada pedazo a [`trim`](#trim).

@dev Los tramos no se recortan; combina con `trim` si hace falta. La lista nunca queda vacía: como mínimo tiene un elemento.

```cpp
for (const std::string& p : Text::split("a, b, c", ",")) {
    printf("[%s]\n", Text::trim(p).c_str()); // [a] [b] [c]
}
```

### match

> Guía completa con ejemplos, trampas y recetas: [Match Expression](match.md).

```cpp
bool Text::match(const char* s, const char* pattern);
bool Text::match(const std::string& s, const std::string& pattern);
```

@nov Dice si un texto **cumple un patrón**. Es como un buscador con comodines: en el patrón, algunos símbolos significan "cualquier cosa". Es mucho más simple que un regex de verdad, pero rapidísimo y casi no gasta memoria.

@dev Matcher tipo glob, anclado (el patrón tiene que cubrir **todo** el texto). Iterativo, sin recursión ni memoria dinámica: guarda un solo punto de regreso (el último `*`). Casi siempre es lineal; el peor caso es `O(texto × patrón)`.

| Símbolo | Significa |
|---|---|
| `*` | Cualquier cosa, de cualquier largo (también nada) |
| `?` | Exactamente un carácter, el que sea |
| `#` | Exactamente un dígito (`0`–`9`) |
| `\` | El siguiente símbolo es literal: `\*`, `\?`, `\#`, `\\` |
| Lo demás | Tiene que ser exactamente ese carácter (distingue mayúsculas) |

```cpp
Text::match("[00:12.830] ERROR | MD12: x", "*ERROR*"); // true  (contiene ERROR)
Text::match("MD12", "MD##");                           // true
Text::match("MDx2", "MD##");                           // false
Text::match("config.cfg", "*.cfg");                    // true  (termina en .cfg)
Text::match("a*b", "a\\*b");                           // true  (el * literal)
```

> [!IMPORTANT]
> @nov El patrón tiene que calzar con el texto **entero**. Para buscar algo que esté *en alguna parte* de la línea, ponle `*` a los dos lados: `"*ERROR*"`.
>
> @dev Anclado por ambos lados, igual que un glob. No hay clases (`[a-z]`), alternativas (`|`), repeticiones (`+`, `{n}`) ni capturas: si las necesitas, esto no es lo tuyo.

### find_lines

```cpp
std::vector<std::string> Text::find_lines(const std::vector<std::string>& lines, const std::string& pattern, size_t max = 0);
```

@nov Revisa una lista de líneas y **devuelve las que cumplen** el patrón, en orden. Con `max` puedes pedir solo las primeras X (con `0`, o sin ponerlo, devuelve todas).

@dev Recorre `lines` con `match` y deja de recorrer apenas junta `max` resultados. Devuelve copias.

```cpp
auto lineas = ExtConfig::Text::read_lines("logs/log_3.log");
auto errores = Text::find_lines(lineas, "*ERROR*");       // Todas las de error
auto motores = Text::find_lines(lineas, "*| MD##:*", 5);  // Las primeras 5 de motores
```

### fmtchars_to_string

```cpp
std::string Text::fmtchars_to_string(const char* fmt, ...);
```

@nov Arma un texto rellenando huecos, igual que `printf`, pero en vez de imprimirlo **te lo devuelve** como `std::string`. En `fmt` escribes el texto con huecos (`%d` para un número entero, `%s` para un texto, `%.2f` para un decimal con 2 cifras, `%%` para un `%`) y después pasas los valores en orden.

@dev Equivalente a `printf` que devuelve un `std::string`. El compilador revisa que el formato y los argumentos coincidan (`__attribute__((format(printf, 1, 2)))`).

```cpp
Text::fmtchars_to_string("Bateria al %d%%", 18);  // "Bateria al 18%"
Text::fmtchars_to_string("%s=%.2f", "kP", 1.5);   // "kP=1.50"
```

@nov **Devuelve:** el texto armado, o `""` si `fmt` es nulo o el formato es inválido.

@dev Primero formatea en un buffer de 128 bytes del stack, sin reservar memoria. Si el resultado cabe, que es lo normal, se formatea una sola vez. Si no cabe, `vsnprintf` ya dio el largo exacto: reserva justo eso y formatea una segunda vez, directo en el string. No hay límite de largo.

> [!CUIDADO]
> @nov Nunca pases como `fmt` un texto que no escribiste tú (por ejemplo, algo leído de la tarjeta): si trae un `%`, el programa buscaría un valor que no existe y puede colgarse. Para eso usa `fmtchars_to_string("%s", texto)`.
>
> @dev Un `fmt` que no controlas es una vulnerabilidad de formato. Pásalo como argumento de `"%s"`.

### vfmtchars_to_string

```cpp
std::string Text::vfmtchars_to_string(const char* fmt, va_list args);
```

@nov Lo mismo que [`fmtchars_to_string`](#fmtchars_to_string), pero para cuando **tu propia función** recibe `...` y quiere pasárselos. En C++ los `...` no se pueden reenviar directamente: primero se juntan en un `va_list`.

@dev Versión `va_list`, como `vsnprintf`. Hace su propia copia (`va_copy`) para la primera pasada; quien llama sigue encargándose de `va_start` / `va_end`.

```cpp
void log_info(const char* code, const char* fmt, ...){
    va_list args; va_start(args, fmt);                       // junta los ... que vienen después de fmt
    std::string msg = Text::vfmtchars_to_string(fmt, args);
    va_end(args);                                            // siempre, después de usarlos
    // ... usar msg
}
```
