# ExtConfig::Configs

`#include "nitrogen/extconfig/cfg.h"`

@nov Un archivo de **configuración** (`.cfg`) es una lista de ajustes, cada uno con un nombre y un valor, por ejemplo `velocidad = 80`. Es como la pantalla de "Ajustes" de un celular, pero escrita en un archivo.

@dev Lectura y escritura de archivos `.cfg` con formato `clave = valor` (estilo INI, con secciones opcionales). Sirven para cambiar constantes del robot desde la SD **sin recompilar**.

@nov Su gran ventaja: puedes **cambiar un ajuste del robot sin tocar el programa**. Sacas la tarjeta, abres el archivo en tu computadora, cambias el número, la devuelves al Brain y el robot ya usa el valor nuevo, sin esperar a que el programa se vuelva a preparar y a pasar al robot.

@dev Los valores se guardan siempre como `std::string` en un `std::map` y se convierten al pedirlos con `get_*`.

| Elemento | En una frase |
|---|---|
| [`Map`](#map) | La lista de ajustes, ya cargada en la memoria del programa |
| [`load`](#load) / [`save`](#save) | Leer o guardar un archivo `.cfg` en la tarjeta |
| [`parse`](#parse) / [`dump`](#dump) | Convertir entre texto y lista de ajustes, sin usar la tarjeta |
| [`get`](#get) | Pedir un ajuste como texto |
| [`get_int`](#get_int) | Pedir un ajuste como número entero |
| [`get_double`](#get_double) | Pedir un ajuste como número con decimales |
| [`get_bool`](#get_bool) | Pedir un ajuste como sí/no |

## Cómo se escribe un archivo .cfg

@nov Es un archivo de texto normal que puedes crear con el Bloc de notas y guardar con la extensión `.cfg`. Un ejemplo:

@dev Archivo de texto plano, una entrada por línea:

```ini
# Esto es un comentario: el robot lo ignora, es una nota para las personas
nombre = Jexssa

[pid]
kp = 0.8
kd = 0.05

[drive]
puerto_izq = 1
invertido = si
mensaje = "  con espacios  "
```

@nov Las reglas, en lenguaje sencillo:

@dev Reglas del formato:

| Regla | Qué significa |
|---|---|
| `nombre = valor` | Cada ajuste va en su propia línea. Lo de la izquierda del `=` es el nombre; lo de la derecha, el valor. Si el valor tiene otro `=` adentro (como `url=a=b`), no hay problema: solo cuenta el primero |
| Espacios | Los espacios al principio y al final del nombre y del valor se ignoran, así que `kp=0.8` y `kp = 0.8` son lo mismo |
| Comentarios | Una línea que empieza con `#` o `;` es una nota para humanos y el robot la ignora. Los comentarios solo valen en su propia línea: si escribes algo después de un valor, eso se vuelve parte del valor |
| Secciones | Una línea como `[pid]` agrupa los ajustes que siguen. Dentro del programa, el ajuste `kp` de esa sección se llama `pid.kp` |
| Comillas | Si pones el valor entre comillas, el robot las quita al leerlo. Sirve para conservar espacios al principio o al final |
| Nombre repetido | Si un nombre aparece dos veces, se queda con el último |
| Líneas inválidas | Una línea sin `=`, o sin nombre, se ignora |

@nov Con el archivo de arriba, el robot entiende esto:

@dev Resultado de `load` sobre el archivo de arriba:

| Nombre | Valor |
|---|---|
| `nombre` | `Jexssa` |
| `pid.kp` | `0.8` |
| `pid.kd` | `0.05` |
| `drive.puerto_izq` | `1` |
| `drive.invertido` | `si` |
| `drive.mensaje` | `  con espacios  ` |

## Cómo se usa

```cpp
ExtConfig::Configs::Map cfg;

void initialize() {
    cfg = ExtConfig::Configs::load("robot.cfg"); // se lee UNA sola vez

    double kP = ExtConfig::Configs::get_double(cfg, "pid.kp", 0.5);
    int puerto = ExtConfig::Configs::get_int(cfg, "drive.puerto_izq", 1);
    bool inv = ExtConfig::Configs::get_bool(cfg, "drive.invertido", false);
}
```

@nov Fíjate en el último número o palabra de cada `get_...` (`0.5`, `1`, `false`): es el **valor por defecto**, el que se usa si algo falla. Así, aunque falte la tarjeta, el archivo o ese ajuste, el robot sigue funcionando con un valor razonable en vez de quedarse sin datos.

@dev El último argumento de cada `get_*` es el valor por defecto: se devuelve si falta la SD, el archivo o la clave, o si el valor no se puede convertir. Así el robot degrada con gracia en vez de fallar.

---

## Referencia

### Map

```cpp
using ExtConfig::Configs::Map = std::map<std::string, std::string>;
```

@nov Es la lista de ajustes cargada en la memoria del programa. Funciona como un diccionario: buscas por nombre y obtienes el valor. Los valores se guardan siempre como **texto**; las funciones `get_*` los convierten al tipo que necesites. Como es una lista normal de C++, también puedes cambiarla a mano:

@dev Mapa clave → valor, ordenado alfabéticamente. Las claves de sección van aplanadas (`seccion.clave`). Es un `std::map` normal, así que puedes modificarlo directamente:

```cpp
cfg["pid.kp"] = "0.9";      // cambia un ajuste
cfg.erase("drive.mensaje"); // elimina uno
```

### load

```cpp
Map ExtConfig::Configs::load(const char* path);
```

@nov Lee un archivo `.cfg` de la tarjeta y lo convierte en un `Map`.

@dev Equivale a `parse(read_all_string(path))`.

@nov **Devuelve:** la lista de ajustes. Si no hay tarjeta o no se pudo leer, devuelve una lista vacía (y entonces los `get_*` usarán sus valores por defecto).

@dev **Devuelve:** el `Map`, o uno vacío si no hay SD o falla la lectura (límite `MAX_READ`).

### save

```cpp
bool ExtConfig::Configs::save(const char* path, const Map& cfg, bool styled = true);
```

@nov Guarda los ajustes en un archivo `.cfg`. **Reemplaza el archivo** si ya existía. Por defecto lo escribe **ordenado y bonito**: agrupado en `[secciones]` con una línea en blanco entre cada una, como lo escribirías a mano. Con `styled = false` lo escribe plano, con el nombre completo de cada ajuste (`pid.kp=0.8`). Ver [`dump`](#dump) para un ejemplo de los dos.

@dev Escribe `dump(cfg, styled)` en `path`, truncando. A diferencia de `dump`, aquí `styled` viene **activado** por defecto.

**Devuelve:** `true` si se guardó, `false` si falló.

> [!CUIDADO]
> @nov `save` **no conserva** los comentarios ni el orden de tu archivo original: escribe uno nuevo y limpio (las secciones las vuelve a armar él, en orden alfabético). Si tú editas el archivo a mano y le pusiste notas, no lo sobrescribas desde el robot, o esas notas se perderán.
>
> @dev `save` no preserva comentarios ni orden: regenera el archivo desde el mapa (con `styled`, las cabeceras se reconstruyen a partir de las claves). No lo uses sobre archivos que se editan a mano.

```cpp
cfg["pid.kp"] = std::to_string(nuevoKp);
ExtConfig::Configs::save("robot.cfg", cfg);
```

### parse

```cpp
Map ExtConfig::Configs::parse(const std::string& text);
```

@nov Convierte un **texto** escrito con el formato `.cfg` en una lista de ajustes. No toca la tarjeta: trabaja con un texto que ya tienes en el programa. De hecho, `load` simplemente lee el archivo y llama a `parse`.

@dev Parser puro (no usa la SD), útil para probar sin tarjeta. Cada línea se recorta con `Text::trim`; se aplican las reglas de la tabla de arriba.

```cpp
auto cfg = ExtConfig::Configs::parse("[pid]\nkp = 0.8\n");
// cfg["pid.kp"] vale "0.8"
```

### dump

```cpp
std::string ExtConfig::Configs::dump(const Map& cfg, bool styled = false);
```

@nov Hace lo contrario de `parse`: convierte la lista de ajustes en un texto con el formato `.cfg`, una línea por ajuste. Si un valor empieza o termina con espacios, lo escribe entre comillas para que no se pierdan al volver a leerlo.

@dev Serializa una línea `clave=valor` por entrada. Los valores con espacio inicial o final se entrecomillan para que `parse(dump(m)) == m` (en los dos modos).

| `styled` | Resultado |
|---|---|
| `false` (por defecto en `dump`) | Plano: una línea por ajuste, con su nombre completo |
| `true` (por defecto en `save`) | Agrupado en `[secciones]`, con una línea en blanco entre bloques |

```cpp
Map cfg;
cfg["equipo"] = "4205A";
cfg["pid.kp"] = "1.5";
cfg["pid.kd"] = "0.2";
cfg["auton.lado"] = "derecha";
```

Con `dump(cfg)` (plano):

```
auton.lado=derecha
equipo=4205A
pid.kd=0.2
pid.kp=1.5
```

Con `dump(cfg, true)` (con estilo):

```
equipo=4205A

[auton]
lado=derecha

[pid]
kd=0.2
kp=1.5
```

@nov Con estilo, los ajustes que **no** tienen sección (como `equipo`) van arriba de todo, antes de la primera `[sección]`. Si fueran después, al volver a leer el archivo quedarían metidos en esa sección.

@dev Reglas de `styled`:
- La sección es lo que va antes del **primer** punto: `a.b.c` se escribe como `[a]` con `b.c=...` (`parse` lo vuelve a juntar igual).
- Las claves sin sección se escriben primero, sin cabecera: después de un `[..]`, `parse` les antepondría esa sección.
- No se agrupa a mano: el `std::map` está ordenado, así que las claves de una misma sección ya vienen seguidas. Solo se escribe una cabecera cuando la sección cambia.
- Las claves `.x` (sección vacía) y `x.` (clave vacía, que `parse` ignoraría) se escriben planas para no perderlas.

> [!NOTA]
> @nov Un valor no puede tener saltos de línea (no puede ocupar dos renglones): romperían el archivo.
>
> @dev Los valores con `\n` no se escapan y corrompen el archivo.

### get

```cpp
std::string ExtConfig::Configs::get(const Map& cfg, const std::string& key, const std::string& def = "");
```

@nov Pide un ajuste **como texto**.

@dev Devuelve `cfg[key]` sin conversión.

| Parámetro | Qué es |
|---|---|
| `cfg` | La lista de ajustes donde buscar |
| `key` | El nombre del ajuste (por ejemplo `"pid.kp"`) |
| `def` | El valor por defecto, que se usa si el ajuste no existe |

**Devuelve:** el valor del ajuste, o `def` si no existe.

### get_int

```cpp
int ExtConfig::Configs::get_int(const Map& cfg, const std::string& key, int def = 0);
```

@nov Pide un ajuste **como número entero** (sin decimales: `1`, `25`, `-3`).

@dev Convierte con `strtol` (base 10) y exige que se consuma toda la cadena.

**Devuelve:** el número, o `def` si el ajuste no existe o no es un entero completo. Por ejemplo `"12abc"`, `"1.5"` y `""` no cuentan como enteros.

### get_double

```cpp
double ExtConfig::Configs::get_double(const Map& cfg, const std::string& key, double def = 0.0);
```

@nov Pide un ajuste **como número con decimales** (`0.8`, `-3`, `1e-3`). Los decimales se escriben con **punto**, no con coma: `0.8`, nunca `0,8`.

@dev Convierte con `strtod` y exige consumir toda la cadena. Acepta notación científica; el separador decimal es el punto.

**Devuelve:** el número, o `def` si el ajuste no existe o no es un número completo.

### get_bool

```cpp
bool ExtConfig::Configs::get_bool(const Map& cfg, const std::string& key, bool def = false);
```

@nov Pide un ajuste **como sí o no** (verdadero o falso). No importa si lo escribes con mayúsculas o minúsculas.

@dev Compara el valor en minúsculas con una lista fija.

| Cuenta como "sí" (`true`) | Cuenta como "no" (`false`) |
|---|---|
| `true`, `1`, `si`, `yes`, `on` | `false`, `0`, `no`, `off` |

@nov **Devuelve:** `true` o `false`, o `def` si el ajuste no existe o tiene otro valor (por ejemplo, `"sí"` con tilde no se reconoce: escríbelo sin tilde).

@dev **Devuelve:** el booleano, o `def` si la clave falta o el valor no está en la lista (`"sí"` con tilde no se reconoce).
