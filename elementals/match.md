# Match Expression (patrones baratos)

`#include "nitrogen/elementals/textutils.h"`

@nov Un **Match Expression** es una forma de preguntarle a un texto: *"¿te pareces a esto?"*. Escribes un **patrón** con comodines (símbolos que significan "cualquier cosa") y Nitrogen te dice si el texto lo cumple. Sirve para buscar líneas en un log, filtrar nombres de archivo, revisar códigos... sin escribir bucles ni cortar textos a mano.

@dev Matcher tipo *glob*, anclado, iterativo y sin memoria dinámica. Es una alternativa deliberadamente limitada a `std::regex`: pensada para correr sobre muchas líneas con poca RAM y pocas iteraciones en un V5. Funciones: [`Text::match`](textutils.md#match) y [`Text::find_lines`](textutils.md#find_lines).

## Los 4 símbolos

| Símbolo | Significa | Ejemplo | Cumple | No cumple |
|---|---|---|---|---|
| `*` | Cualquier cosa, de cualquier largo (incluso nada) | `a*c` | `ac`, `abc`, `a123c` | `ab` |
| `?` | **Un** carácter, el que sea | `a?c` | `abc`, `a9c` | `ac`, `abbc` |
| `#` | **Un** dígito (`0` a `9`) | `MD##` | `MD12`, `MD07` | `MD1`, `MDx2` |
| `\` | El símbolo siguiente se toma **literal** | `a\*b` | `a*b` | `axb` |

Todo lo demás (letras, números, `[`, `]`, `.`, `|`, `:`...) significa **exactamente ese carácter**. Mayúsculas y minúsculas **son distintas**: `error` no cumple con `ERROR`.

@dev `[ ] . | + ( ) { }` no son especiales aquí, no hace falta escaparlos. Los únicos que sí lo piden son `*`, `?`, `#` y `\`.

## La regla más importante: el patrón cubre TODO el texto

@nov El patrón se compara con el texto **completo**, de principio a fin. Por eso `ERROR` solo cumple con un texto que sea exactamente `ERROR`. Para buscar algo que esté *en alguna parte*, ponle `*` a los lados:

| Quiero… | Patrón |
|---|---|
| Que **contenga** `ERROR` | `*ERROR*` |
| Que **empiece** con `ERROR` | `ERROR*` |
| Que **termine** en `.cfg` | `*.cfg` |
| Que sea **exactamente** `config.cfg` | `config.cfg` |
| Que contenga `ERROR` y después `MD` | `*ERROR*MD*` |

@dev Anclado en ambos extremos, igual que un glob de shell. No existe el "buscar dentro" implícito de `grep`: hay que pedirlo con `*`.

## Cómo se usa

### ¿Este texto cumple?

```cpp
Text::match("MD12", "MD##");        // true
Text::match("MDx2", "MD##");        // false
Text::match("config.cfg", "*.cfg"); // true
```

### ¿Qué líneas cumplen?

```cpp
auto lineas  = ExtConfig::Text::read_lines("logs/log_3.log"); // un vector con las líneas del archivo
auto errores = Text::find_lines(lineas, "*ERROR*");        // todas las de error
auto motores = Text::find_lines(lineas, "*| MD##:*", 5);   // solo las primeras 5 de motores
```

@nov El tercer número (`5`) es opcional: es el máximo de resultados. Si pones `0` o lo omites, devuelve todas. Con un máximo, la búsqueda **se detiene** apenas junta esas líneas, así que es más rápida.

### Con el log de Nitrogen

Una línea del log principal se ve así:

```
[00:12.830] ERROR | MD12: The motor has disconnected
```

| Quiero encontrar… | Patrón |
|---|---|
| Todos los errores | `*ERROR*` |
| Solo los de nivel `ERROR` (no los que mencionen la palabra en el mensaje) | `[##:##.###] ERROR*` |
| Lo que diga el motor 12 | `*MD12:*` |
| Cualquier motor | `*MD##:*` |
| Mensajes sobre desconexión | `*disconnect*` |
| Errores o críticos del motor 12 | llama dos veces: `*ERROR | MD12:*` y `*CRITIC | MD12:*` |

@dev Como no hay `|` (alternativas), "esto **o** aquello" se resuelve llamando `match` una vez por patrón y juntando los resultados.

## Trampas comunes

| Error | Qué pasa | Cómo arreglarlo |
|---|---|---|
| `Text::match(linea, "ERROR")` | Solo cumple si la línea **es** `ERROR` | `"*ERROR*"` |
| `MD#` para `MD12` | `#` es **un** dígito, no "uno o más". No cumple | `MD##` (exacto), o `MD#*` (permite más cosas después) |
| `"*error*"` para buscar `ERROR` | Mayúsculas ≠ minúsculas. No cumple | Escribe el patrón igual que el texto |
| `"a\*b"` en C++ | El compilador se come la `\` y el patrón queda `a*b` (con `*` comodín) | Doble barra en el código: `"a\\*b"` |
| `"?"` para un texto vacío | `?` exige un carácter. No cumple con `""` | Usa `"*"` si el vacío también vale |

> [!CUIDADO]
> @nov En C++ el símbolo `\` ya significa algo en los textos entre comillas, por eso para el patrón `\*` se escribe `"\\*"` en el código.
>
> @dev El patrón en memoria contiene un solo `\`; el literal de C++ necesita `\\`. Un `\` suelto al final del patrón se toma como un `\` normal.

## Por qué es barato

@nov Un regex completo (`std::regex`) arma una máquina interna por cada patrón, gasta bastante memoria y es lento para un robot. Este Match Expression **no reserva nada**: recorre el texto y el patrón una sola vez, mirando carácter por carácter.

@dev Detalles de la implementación:

| Cosa | Cómo |
|---|---|
| Memoria | Cero alocaciones: solo 2 punteros extra (`star`, `back`) |
| Recursión | Ninguna (no hay riesgo de desbordar el stack) |
| Retroceso | Se recuerda solo el **último** `*`; si algo falla, ese `*` se come un carácter más y se reintenta |
| Costo normal | Una pasada: `O(texto + patrón)` |
| Peor caso | `O(texto × patrón)` (por ejemplo `*a*a*a*b` contra una cadena larga de `a`), nunca exponencial |
| Comparar un carácter | `one()`: `static inline`, un `switch` sin llamada |
| `find_lines` | Saca el `c_str()` del patrón una sola vez y corta al llegar a `max` |

## Lo que NO puede hacer

| No existe | Alternativa |
|---|---|
| Rangos `[a-z]` | Usa `#` para dígitos, o `?` si cualquier carácter vale |
| "Uno o más" (`+`), repeticiones (`{3}`) | `#` repetido: `###`; o `*` si el largo no importa |
| Alternativas (`a\|b`) | Dos llamadas |
| Ignorar mayúsculas | Pasa ambos textos a minúsculas antes |
| Capturar lo encontrado | Usa `Text::split` / `Text::trim` sobre la línea cumplida |

@nov Si tu búsqueda necesita alguna de esas cosas, este no es el indicado: está hecho para ser simple y rápido, no completo.
