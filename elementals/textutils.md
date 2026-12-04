# Text (textutils)

`#include "nitrogen/elementals/textutils.h"`

@nov Aquí hay dos herramientas para trabajar con **texto**. En programación, un texto (como `"hola mundo"`) se llama *string* o *cadena*. Estas herramientas sirven para dos tareas muy comunes: **limpiar** un texto quitándole los espacios sobrantes y **cortarlo** en pedazos.

@dev Utilidades de `std::string` en el namespace global `Text`: recorte de espacios en blanco y partición por separador. No dependen de PROS.

| Función | En una frase |
|---|---|
| [`trim`](#trim) | Quita los espacios del principio y del final |
| [`split`](#split) | Corta un texto en una lista de pedazos |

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
