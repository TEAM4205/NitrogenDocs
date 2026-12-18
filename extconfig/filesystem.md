# ExtConfig::Filesystem

`#include "nitrogen/extconfig/filesystem.h"`

@nov Con estas funciones trabajas con **carpetas** de la tarjeta: ver si una carpeta existe, ver qué archivos tiene y **crear las carpetas que falten** antes de guardar algo ahí. Por dentro usan las funciones básicas de [`ExtConfig`](io.md).

@dev Manejo de carpetas, construido sobre [`dir_exists`](io.md#dir_exists) y [`list_files_string`](io.md#list_files_string) (que a su vez envuelven `pros::usd::list_files`). Mismas reglas que el resto de ExtConfig: sin excepciones, un fallo se devuelve como `false` o lista vacía.

| Función | En una frase |
|---|---|
| [`list_files`](#list_files) | La lista de archivos de una carpeta |
| [`dir_exists`](#dir_exists) | ¿Existe esta carpeta? |
| [`create_dir`](#create_dir) | Crear **una** carpeta |
| [`remove_dir`](#remove_dir) | Borrar una carpeta vacía (hoy no funciona en PROS) |
| [`copy_file`](#copy_file) | Copiar un archivo |
| [`ensure_path`](#ensure_path) | Crear las carpetas que falten (toda la ruta) |

> [!NOTA]
> @nov Las rutas funcionan igual que en el resto de ExtConfig: empiezan en la tarjeta. `"logs/boot"` y `"/usd/logs/boot"` son la misma carpeta. `""` o `"/"` es la raíz.
>
> @dev PROS pide las rutas de `usd_list_files` **sin** `/usd/` y con `/` inicial; ExtConfig lo arregla solo (`/usd/logs/` → `/logs`).

---

### list_files

```cpp
std::vector<std::string> ExtConfig::Filesystem::list_files(const char* path);
```

@nov Te da los **nombres de los archivos** que hay dentro de una carpeta, en una lista. **No incluye las subcarpetas.**

@dev Wrapper de [`ExtConfig::list_files_string`](io.md#list_files_string): parte el texto por `\n` con `::Text::split` y descarta los pedazos vacíos.

**Devuelve:** la lista de nombres. Vacía si la carpeta no existe, está vacía, o no hay tarjeta.

```cpp
for (const std::string& nombre : ExtConfig::Filesystem::list_files("logs")) {
    printf("%s\n", nombre.c_str()); // log_1.log, log_2.log...
}
```

> [!CUIDADO]
> @nov Solo lista **archivos**. Si una carpeta solo contiene subcarpetas, la lista sale vacía, igual que si no existiera. Para distinguirlo usa [`dir_exists`](#dir_exists).
>
> @dev Limitación de `usd_list_files` ("file names (NOT DIRECTORIES)").

### dir_exists

```cpp
bool ExtConfig::Filesystem::dir_exists(const char* path);
```

@nov Responde a "¿existe esta carpeta?".

@dev Wrapper de [`ExtConfig::dir_exists`](io.md#dir_exists).

**Devuelve:** `true` si existe. `false` si no existe, es un archivo, o no hay tarjeta.

### create_dir

```cpp
bool ExtConfig::Filesystem::create_dir(const char* path);
```

@nov Crea **una** carpeta. La carpeta de arriba tiene que existir ya: `create_dir("logs/boot")` solo funciona si `logs` existe. Si quieres crear toda la ruta de golpe, usa [`ensure_path`](#ensure_path).

@dev Wrapper de [`ExtConfig::create_dir`](io.md#create_dir).

**Devuelve:** `true` **solo si la creó ahora**. `false` si ya existía, si falta la carpeta de arriba, si no se pudo, o si no hay tarjeta.

> [!IMPORTANT]
> @nov Igual que `ensure_path`: **aún no está probada en un Brain real** y depende de que el Brain cree la carpeta al escribir un archivo adentro (ver la nota de [`ensure_path`](#ensure_path)). Además, la carpeta nueva puede quedar con un archivito vacío llamado `.mk` adentro; es inofensivo.

### remove_dir

```cpp
bool ExtConfig::Filesystem::remove_dir(const char* path);
```

@nov Borra una carpeta **vacía**. Si no existe, o no está vacía, devuelve `false`.

@dev Comprueba con `dir_exists` (para no borrar por error un archivo con ese nombre) y llama a [`ExtConfig::remove`](io.md#remove).

**Devuelve:** `true` si la borró. `false` en cualquier otro caso.

> [!CUIDADO]
> @nov **Hoy esta función siempre devuelve `false`.** El sistema de PROS 4.2 no permite borrar nada de la tarjeta desde el programa (ni carpetas ni archivos). Se deja escrita para que funcione sola el día que PROS lo permita. Mientras tanto, bórralas desde el computador.
>
> @dev `_unlink` de `libpros` (`file_system_stubs.c.o`) es un stub que solo pone `errno = ENOSYS` y devuelve `-1`; `remove()` de newlib pasa por ahí. Lo mismo vale para [`ExtConfig::remove`](io.md#remove).

### copy_file

```cpp
bool ExtConfig::Filesystem::copy_file(const char* from, const char* to, bool overwrite = false);
```

@nov Copia el archivo `from` a `to`. Si `to` ya existe **no lo pisa**, a menos que pongas `overwrite = true`. Sirve con archivos de cualquier tamaño.

@dev Si `overwrite` es `false` y [`exists(to)`](io.md#exists), devuelve `false`. Si no, llama a [`ExtConfig::copy_file`](io.md#copy_file).

**Devuelve:** `true` si se copió completo. `false` si el origen no existe, el destino existe (sin `overwrite`), `from` y `to` son el mismo archivo, la carpeta del destino no existe, o falló la escritura.

```cpp
ExtConfig::Filesystem::copy_file("robot.cfg", "respaldo/robot.cfg"); // la carpeta respaldo tiene que existir
ExtConfig::Filesystem::copy_file("robot.cfg", "robot_viejo.cfg", true); // pisa si ya estaba
```

> [!NOTA]
> @nov Esto **copia**, no mueve: el archivo original se queda. Para mover habría que borrar el original, y PROS 4.2 no permite borrar (ver [`remove_dir`](#remove_dir)).

### ensure_path

```cpp
bool ExtConfig::Filesystem::ensure_path(const char* path);
```

@nov Se asegura de que una carpeta exista: si faltan carpetas en el camino, **las crea**. `ensure_path("logs/boot/old")` crea `logs`, luego `logs/boot` y luego `logs/boot/old`, según haga falta. Si ya existía todo, no hace nada. Úsala **antes** de guardar un archivo dentro de una carpeta que quizá no exista.

@dev Recorre la ruta carpeta por carpeta. Por cada una: si `dir_exists` dice que ya está, sigue; si no, llama [`create_dir`](#create_dir) (que escribe un archivo vacío `<carpeta>/.mk`, intenta borrarlo y verifica con `dir_exists`). Si alguna no se puede crear, devuelve `false` en ese punto.

**Devuelve:** `true` si al final la carpeta existe. `false` si no pudo crearla, o no hay tarjeta. La raíz siempre devuelve `true` (con tarjeta).

```cpp
// La ruta es la de la CARPETA, no la del archivo
if (ExtConfig::Filesystem::ensure_path("logs/boot")) {
    ExtConfig::Text::append_text("logs/boot/inicio.txt", "arranque\n", true);
}
```

> [!IMPORTANT]
> @nov **Esto aún no está probado en un Brain real.** PROS no trae una función para crear carpetas, así que `ensure_path` y `create_dir` usan un truco: escribir un archivo dentro de la carpeta que falta, esperando que el Brain la cree por su cuenta. Si tu Brain no lo hace, `ensure_path` devuelve `false` y no se crea nada, sin romper nada más. En ese caso las carpetas hay que crearlas a mano desde el computador. Para saber si funciona en el tuyo, pulsa el botón **Filesystem** de la pestaña *Tests* de la pantalla de pruebas.
>
> @dev `mkdir` y `_stat` de `libpros` son stubs que devuelven `ENOSYS` (se comprobó desmontando `file_system_stubs.c.o`), así que no hay forma POSIX de crear ni consultar carpetas. La detección se hace con `usd_list_files` (si abre la carpeta, existe). Por eso `ensure_path` verifica el resultado en vez de asumirlo.

> [!CUIDADO]
> @nov La ruta que le das es la de una **carpeta**. Si le pasas la ruta de un archivo (`"logs/a.txt"`), intenta crear una carpeta llamada `a.txt`. Pasa solo la parte de la carpeta.
>
> @nov Si la tarjeta tiene el seguro de escritura puesto, no puede crear nada y devuelve `false`.

## Ejemplo

```cpp
#include "Nitrogen.hpp"

void initialize() {
    if (!ExtConfig::Filesystem::ensure_path("datos/pruebas")) {
        return; // sin carpeta no hay donde guardar
    }
    ExtConfig::Text::write_all("datos/pruebas/nota.txt", "hola\n");

    auto archivos = ExtConfig::Filesystem::list_files("datos/pruebas"); // {"nota.txt"}
}
```

## Dónde está cada archivo

| Header | Fuente |
|---|---|
| `include/nitrogen/extconfig/filesystem.h` | `src/nitrogen/extconfig/filesystem.cpp` |
| `dir_exists`, `list_files_string` (base) en `include/nitrogen/extconfig/io.h` | `src/nitrogen/extconfig/io.cpp` |
