# ExtConfig (io)

`#include "nitrogen/extconfig/io.h"`

@nov Esta es la parte más básica de ExtConfig. Con ella el robot puede **ver si hay tarjeta, y leer, escribir, borrar o renombrar archivos completos**. Todo lo demás de ExtConfig está construido encima de estas funciones.

@dev La base del módulo: comprueba la SD y lee/escribe archivos **completos**, como texto o como bytes. Las demás partes de ExtConfig se apoyan en estas funciones.

Recuerda las [reglas generales](README.md#reglas-que-valen-para-todo-extconfig): las rutas empiezan en la tarjeta, nada se detiene si algo falla, y hay un límite de 64 KB al leer.

| Función | En una frase |
|---|---|
| [`available`](#available) | ¿Hay tarjeta en el Brain? |
| [`full_path`](#full_path) | La ruta completa de un archivo |
| [`exists`](#exists) | ¿Existe este archivo? |
| [`size`](#size) | ¿Cuánto pesa este archivo? |
| [`dir_exists`](#dir_exists) | ¿Existe esta carpeta? |
| [`create_dir`](#create_dir) | Crear una carpeta |
| [`list_files_string`](#list_files_string) | Los nombres de los archivos de una carpeta, en un texto |
| [`read_all_string`](#read_all_string) | Leer todo el archivo como texto |
| [`read_all_bytes`](#read_all_bytes) | Leer todo el archivo como datos crudos |
| [`read_range`](#read_range) | Leer solo un pedazo del archivo (sirve con archivos enormes) |
| [`write_all_bytes`](#write_all_bytes) | Escribir datos crudos (borra lo anterior) |
| [`append_bytes`](#append_bytes) | Agregar datos crudos al final |
| [`write_all_string`](#write_all_string) | Escribir texto (borra lo anterior) |
| [`append_string`](#append_string) | Agregar texto al final |
| [`write_bytes_atomic`](#write_bytes_atomic) | Escribir de forma extra segura |
| [`remove`](#remove) | Borrar un archivo |
| [`rename`](#rename) | Cambiar el nombre de un archivo |
| [`copy_file`](#copy_file) | Copiar un archivo |

> [!NOTA]
> @nov **Texto o bytes.** Un archivo de texto contiene letras y números que una persona puede leer. Los *bytes* son los datos "crudos", la forma en que la computadora guarda las cosas por dentro. Si abres un archivo de bytes en el Bloc de notas ves símbolos raros, y está bien. Si tienes dudas, usa las funciones de texto.
>
> @dev Las variantes `*_string` abren en modo texto (`"r"`, `"w"`, `"a"`); las `*_bytes`, en binario (`"rb"`, `"wb"`, `"ab"`).

---

## Constantes

### MAX_READ

```cpp
constexpr std::size_t ExtConfig::MAX_READ = 64 * 1024;
```

@nov Es el tamaño máximo de archivo que las funciones de lectura aceptan: 64 KB (64 × 1024 bytes), más o menos una página de texto muy larga. Si un archivo es más grande, la función lo trata como vacío en vez de llenar la memoria del Brain, que es pequeña.

@dev Tope en bytes de `read_all_string`, `read_all_bytes` y (por llamada) `read_range`. Un archivo vacío o mayor que `MAX_READ` devuelve vacío, para no agotar la RAM del Brain.

---

## Estado de la tarjeta

### available

```cpp
bool ExtConfig::available();
```

@nov Responde a la pregunta "¿hay una tarjeta MicroSD puesta en el Brain?".

@dev Envuelve `pros::usd::is_installed()`.

**Devuelve:** `true` si hay tarjeta, `false` si no.

```cpp
if (!ExtConfig::available()) {
    pros::lcd::print(0, "Sin MicroSD: usando valores por defecto");
}
```

@nov Ese `!` significa "no": el código dice "si no hay tarjeta, escribe un aviso en la pantalla del Brain".

### full_path

```cpp
std::string ExtConfig::full_path(const char* path);
```

@nov Te dice la ruta completa de un archivo, la que el Brain usa de verdad. No revisa si el archivo existe: solo arma la dirección.

@dev Devuelve `resolvePath(path)`: antepone `/usd/` salvo que ya lo tenga. No toca el sistema de archivos.

| Parámetro | Qué es |
|---|---|
| `path` | El nombre o la ruta del archivo, con o sin `/usd/` al inicio |

**Devuelve:** la ruta completa, que siempre empieza con `/usd/` (sin repetirlo).

```cpp
ExtConfig::full_path("logs/1.txt");      // "/usd/logs/1.txt"
ExtConfig::full_path("/usd/logs/1.txt"); // "/usd/logs/1.txt"
```

### exists

```cpp
bool ExtConfig::exists(const char* path);
```

@nov Responde a "¿existe este archivo?". Es útil para no intentar leer algo que no está.

@dev Intenta abrir el archivo en modo lectura; existe si se abre.

**Devuelve:** `true` si existe. `false` si no existe o si no hay tarjeta.

```cpp
if (!ExtConfig::exists("robot.cfg")) {
    ExtConfig::write_all_string("robot.cfg", "pid.kp=0.5\n"); // crea un archivo con valores básicos
}
```

### size

```cpp
long ExtConfig::size(const char* path);
```

@nov Te dice cuánto pesa un archivo, medido en **bytes** (un byte es, más o menos, una letra).

@dev Tamaño en bytes vía `fseek(SEEK_END)` + `ftell`.

**Devuelve:** el tamaño en bytes. `0` si no hay tarjeta o el archivo no existe; `-1` si el tamaño no se pudo determinar.

### dir_exists

```cpp
bool ExtConfig::dir_exists(const char* path);
```

@nov Responde a "¿existe esta carpeta?". `""` o `"/"` es la raíz de la tarjeta. Para crear carpetas que falten, mira [`Filesystem::ensure_path`](filesystem.md#ensure_path).

@dev Pide la lista de la carpeta a `pros::usd::list_files` (con un buffer de 256 bytes que no se lee) y la carpeta existe si la llamada devuelve `1`. PROS rechaza rutas con `/usd/` al inicio, así que se limpia la ruta primero. Si la ruta es un archivo, no cuenta como carpeta.

**Devuelve:** `true` si existe. `false` si no existe, es un archivo, o no hay tarjeta.

```cpp
if (!ExtConfig::dir_exists("logs")) { /* falta la carpeta de logs */ }
```

### create_dir

```cpp
bool ExtConfig::create_dir(const char* path);
```

@nov Crea **una** carpeta. La carpeta de arriba tiene que existir. Para crear una ruta completa usa [`Filesystem::ensure_path`](filesystem.md#ensure_path).

@dev Si la carpeta ya existe o falta la de arriba, devuelve `false` sin tocar nada. Si no, escribe un archivo vacío `<carpeta>/.mk` (PROS no tiene `mkdir`: devuelve `ENOSYS`), intenta borrarlo con `remove` y comprueba con `dir_exists`.

**Devuelve:** `true` solo si la creó ahora. `false` si ya existía, falta la de arriba, no se pudo o no hay tarjeta.

> [!IMPORTANT]
> @nov Aún no probado en un Brain real: depende de que el Brain cree la carpeta al abrir un archivo dentro. Mira [`ensure_path`](filesystem.md#ensure_path).

### list_files_string

```cpp
std::string ExtConfig::list_files_string(const char* path);
```

@nov Te da los **nombres de los archivos** de una carpeta, uno por línea. **No incluye las carpetas**, solo los archivos. Si quieres los nombres en una lista, usa [`Filesystem::list_files`](filesystem.md#list_files).

@dev Wrapper de `pros::usd::list_files`: pide con un buffer de 1 KB y, si la lista llena el buffer (puede estar cortada), lo duplica y pide otra vez, hasta `MAX_READ`. Los nombres vienen separados por `\n`.

**Devuelve:** el texto (`"a.txt\nb.cfg\n"`). `""` si la carpeta no existe, la ruta es un archivo, o no hay tarjeta.

> [!CUIDADO]
> @nov Una carpeta con muchísimos archivos puede quedar cortada al llegar al límite de 64 KB.

---

## Leer archivos

### read_all_string

```cpp
std::string ExtConfig::read_all_string(const char* path);
```

@nov Abre el archivo y te entrega **todo su contenido como un texto**. Un `std::string` es simplemente un trozo de texto dentro del programa.

@dev Lee el archivo completo en un `std::string` (modo `"r"`).

**Devuelve:** el contenido, o `""` si no hay SD, no se pudo abrir, el archivo está vacío o pesa más que [`MAX_READ`](#max_read).

```cpp
std::string notas = ExtConfig::read_all_string("notas.txt");
```

> [!NOTA]
> @nov El texto llega tal cual está en el archivo. Si el archivo se creó en Windows, los saltos de línea vienen con un carácter extra invisible (`\r`). La función [`Text::read_lines`](text.md#read_lines) ya se encarga de quitarlo.
>
> @dev No se normalizan los finales de línea: un archivo CRLF conserva los `\r`. [`Text::read_lines`](text.md#read_lines) los elimina.

### read_all_bytes

```cpp
std::vector<std::uint8_t> ExtConfig::read_all_bytes(const char* path);
```

@nov Igual que la anterior, pero entrega el contenido como **bytes crudos**, sin interpretarlo como texto. Se usa para guardar y recuperar datos tal como están en la memoria del programa, como los números de una posición. Un `std::vector` es una lista: aquí, una lista de bytes.

@dev Lee el archivo en binario (`"rb"`). Útil para volcar structs con [`write_all_bytes`](#write_all_bytes).

**Devuelve:** los bytes, o `{}` en los mismos casos de fallo que `read_all_string`.

```cpp
struct Pose { double x, y, h; }; // un "paquete" con tres números: x, y y la dirección h

std::vector<std::uint8_t> raw = ExtConfig::read_all_bytes("pose.bin");
Pose p{};
if (raw.size() == sizeof(Pose)) memcpy(&p, raw.data(), sizeof(Pose));
```

@nov Ese código lee los bytes y, solo si tienen el tamaño exacto esperado, los copia de vuelta al paquete `p`.

@dev Comprueba el tamaño antes del `memcpy` para no leer fuera de rango con un archivo corrupto.

### read_range

```cpp
std::string ExtConfig::read_range(const char* path, long offset, size_t len);
```

@nov Lee **solo un pedazo** del archivo, sin cargarlo entero. Le dices desde qué byte empezar (`offset`, el primero es el `0`) y cuántos bytes quieres (`len`). Es la forma de mirar un archivo muy grande, como un log de muchos MB, gastando casi nada de memoria.

| Parámetro | Qué es |
|---|---|
| `path` | La ruta del archivo |
| `offset` | El byte donde empezar a leer (`0` = el principio) |
| `len` | Cuántos bytes leer como máximo (se limita a [`MAX_READ`](#max_read)) |

@dev Abre en binario (`"rb"`), salta con `fseek(offset)` (sin leer lo anterior, así que el costo no depende del tamaño del archivo) y hace un `fread` de `len`. Si `len` supera `MAX_READ`, se recorta a `MAX_READ`. La usa [`Text::read_lines`](text.md#read_lines) con `max`.

**Devuelve:** el pedazo leído. Cerca del final del archivo trae menos de `len` bytes. Devuelve `""` si no hay tarjeta, no se pudo abrir, `offset` es negativo o está más allá del final.

```cpp
long total = ExtConfig::size("logs/log_3.log");
std::string final = ExtConfig::read_range("logs/log_3.log", total - 200, 200); // los últimos 200 bytes
```

@nov Si pides más de lo que queda, simplemente recibes lo que haya.

> [!CUIDADO]
> @nov Los bytes son bytes, no letras ni líneas: un pedazo puede empezar o terminar en la mitad de una línea. Si necesitas líneas completas, usa [`Text::read_lines`](text.md#read_lines) con `max`.
>
> @dev `read_range` no entiende de líneas; corta en el byte exacto (incluso en medio de un `\r\n` o de un carácter de varios bytes).

---

## Escribir archivos

@nov Todas las funciones de escritura **crean el archivo si no existe**. Devuelven `true` (todo salió bien) solo si se escribió **todo** lo pedido y el archivo se cerró correctamente. Si algo falla, devuelven `false`.

@dev Todas crean el archivo si no existe y devuelven `true` solo si `fwrite` escribió `len` bytes **y** `fclose` retornó 0 (el cierre también puede fallar al vaciar el búfer).

### write_all_bytes

```cpp
bool ExtConfig::write_all_bytes(const char* path, const void* data, size_t len);
```

@nov Escribe datos crudos en el archivo. **Borra lo que había antes** y deja solo lo nuevo.

@dev Trunca el archivo (`"wb"`) y escribe `len` bytes desde `data`.

| Parámetro | Qué es |
|---|---|
| `path` | El archivo donde se va a escribir |
| `data` | Dónde están los datos en la memoria del programa |
| `len` | Cuántos bytes hay que escribir |

```cpp
Pose p{12.5, -30.0, 90.0};
ExtConfig::write_all_bytes("pose.bin", &p, sizeof(p));
```

> [!CUIDADO]
> @nov Los datos guardados así solo se entienden si el "paquete" (`struct`) sigue siendo exactamente igual. Si le agregas o quitas un campo, los archivos viejos dejan de servir. Además una persona no puede leerlos. Si quieres algo que se pueda abrir y editar, usa [Configs](configs.md) o [CSV](csv.md).
>
> @dev Volcar un `struct` crudo depende del layout del compilador (tamaño, padding, endianness) y se rompe si el struct cambia. Para datos legibles o versionables, usa [Configs](configs.md) o [CSV](csv.md).

### append_bytes

```cpp
bool ExtConfig::append_bytes(const char* path, const void* data, size_t len);
```

@nov Igual que [`write_all_bytes`](#write_all_bytes), pero **sin borrar lo anterior**: los datos nuevos se agregan al final del archivo.

@dev Como `write_all_bytes` pero abre en `"ab"`: escribe al final sin truncar.

### write_all_string

```cpp
bool ExtConfig::write_all_string(const char* path, const std::string& text);
```

@nov Escribe un texto en el archivo. **Borra lo que había antes.**

@dev Trunca y escribe `text` (delega en `write_all_bytes`).

```cpp
ExtConfig::write_all_string("estado.txt", "autonomo: derecha\n");
```

@nov El `\n` al final significa "salto de línea" (como pulsar Enter).

### append_string

```cpp
bool ExtConfig::append_string(const char* path, const std::string& text);
```

@nov Agrega un texto **al final** del archivo, sin borrar lo anterior. No agrega un salto de línea por su cuenta: si lo quieres, escríbelo tú (`\n`).

@dev Agrega `text` al final (delega en `append_bytes`). No añade `\n`.

```cpp
ExtConfig::append_string("eventos.txt", "inicio de autonomo\n");
```

### write_bytes_atomic

```cpp
bool ExtConfig::write_bytes_atomic(const char* path, const void* data, size_t len);
```

@nov Es la forma más segura de reemplazar un archivo. Imagina que vas a corregir un documento importante: en vez de borrar el original y escribir encima (y si se corta la luz a la mitad, pierdes todo), primero escribes la versión nueva en una **hoja aparte** y solo cuando está completa, la cambias por la original. Eso hace esta función: guarda los datos en un archivo temporal (`archivo.tmp`) y, si salió bien, lo cambia por el archivo de verdad. Si algo falla antes del cambio, el archivo original queda intacto.

@dev Escribe primero en `path.tmp` y, solo si eso salió bien, borra el original y renombra el `.tmp`. Si la escritura falla, el original no se toca.

```mermaid
flowchart LR
  A[Escribe los datos en<br/>archivo.tmp] -->|falla| X[Devuelve false<br/>el original no se tocó]
  A -->|ok| B[Borra el archivo original]
  B --> C[Renombra .tmp<br/>con el nombre original]
  C -->|falla| D[Borra el .tmp<br/>devuelve false]
  C -->|ok| E[Devuelve true]
```

> [!NOTA]
> @nov No es perfecta: si el Brain se apaga justo entre borrar el original y renombrar el `.tmp`, solo quedará el archivo `.tmp`. Pero ese momento dura una fracción de segundo, así que es mucho más segura que escribir directo.
>
> @dev No es atómica de verdad (FatFs no ofrece rename que reemplace): queda una ventana corta entre `remove` y `rename` en la que un corte de energía deja solo el `.tmp`. Aun así reduce mucho el riesgo frente a escribir en sitio.

---

## Borrar y renombrar

### remove

```cpp
bool ExtConfig::remove(const char* path);
```

@nov Borra un archivo de la tarjeta. **No se puede deshacer.**

@dev Llama a `std::remove` con la ruta resuelta.

**Devuelve:** `true` si se borró. `false` si el archivo no existía, no hay tarjeta o falló.

### rename

```cpp
bool ExtConfig::rename(const char* from, const char* to);
```

@nov Cambia el nombre de un archivo, o lo mueve a otra carpeta. `from` es el nombre actual y `to` el nombre nuevo.

@dev Llama a `std::rename` con ambas rutas resueltas.

**Devuelve:** `true` si salió bien.

```cpp
ExtConfig::rename("log.txt", "logs/log_viejo.txt"); // la carpeta logs/ ya debe existir
```

> [!IMPORTANT]
> @nov **Hoy `rename` (y `remove`, y `write_bytes_atomic`) no funcionan en PROS 4.2**: el sistema del Brain no permite borrar ni renombrar archivos desde el programa, así que siempre devuelven `false`. Se dejan escritas para cuando PROS lo permita. Para reemplazar un archivo, escríbelo directo con `write_all_string` o `write_all_bytes`, que sí funcionan.
>
> @dev `_unlink` y `_link` de `libpros` (`file_system_stubs.c.o`) son stubs con `errno = ENOSYS`; `std::remove` y `std::rename` pasan por ellos. Comprobado desmontando la librería, no probado en un Brain. `write_bytes_atomic` escribe el `.tmp` y falla al renombrar, dejándolo en la tarjeta.

### copy_file

```cpp
bool ExtConfig::copy_file(const char* from, const char* to);
```

@nov Copia un archivo a otro nombre o carpeta. El original se queda. **Si el destino ya existe, lo reemplaza.** Si quieres que no lo pise, usa [`Filesystem::copy_file`](filesystem.md#copy_file).

@dev Lee `from` y escribe `to` por bloques de 1 KB (`fread`/`fwrite`), así que copia archivos de cualquier tamaño sin cargarlos enteros en memoria y **sin el límite de 64 KB**. Si `from` y `to` son el mismo archivo devuelve `false` (abrir el destino en `"wb"` vaciaría el origen).

**Devuelve:** `true` si se copió completo. `false` si el origen no existe, la carpeta del destino no existe, es el mismo archivo, o falló la escritura.

```cpp
ExtConfig::copy_file("robot.cfg", "respaldo.cfg");
```

---

## Ayudas internas

@nov Estos atajos viven ahora en `nitrogen/utildef/extconfig.hpp` (ver [Utildef](../core/utildef.md)), y `io.h` ya lo incluye. Sirven para ahorrar escritura en las funciones que las propias funciones usan para ahorrar escritura. Quedan disponibles en todo el programa, así que **no uses estos nombres para tus propias variables**, porque se mezclarían.

@dev Las macros auxiliares se movieron de `io.h` a `utildef/extconfig.hpp` (`io.h` incluye `utildef/utils.hpp`; `cfg.h`, `csv.h`, `runid.h` y `text.h` incluyen `extconfig.hpp`). Quedan visibles para todo el código que incluye `Nitrogen.hpp`; evita colisiones de nombres.

| Nombre | Para qué sirve |
|---|---|
| `resolvePath(path)` | Le pone `/usd/` a una ruta si no lo tiene |
| `cpath` | Es una abreviatura de `const char* path` (el parámetro "ruta del archivo") |
| `openfile(mode)` | Abre el archivo de `path` en el modo indicado (leer, escribir…) |
| `filenoexist(v)` | Si no hay tarjeta, termina la función devolviendo `v` |
| `filedontopen(v)` | Si el archivo no se pudo abrir, termina la función devolviendo `v` |
| `sizevalid(v)` | Si el tamaño del archivo no sirve (vacío o muy grande), lo cierra y termina devolviendo `v` |
