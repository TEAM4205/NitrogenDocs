# ExtConfig::Filesystem

`#include "nitrogen/extconfig/filesystem.h"`

@nov Con estas funciones trabajas con **carpetas** de la tarjeta: ver si una carpeta existe, ver qué archivos tiene y **crear las carpetas que falten** antes de guardar algo ahí. Por dentro usan las funciones básicas de [`ExtConfig`](io.md).

@dev Manejo de carpetas, construido sobre [`dir_exists`](io.md#dir_exists) y [`list_files_string`](io.md#list_files_string) (que a su vez envuelven `pros::usd::list_files`). Mismas reglas que el resto de ExtConfig: sin excepciones, un fallo se devuelve como `false` o lista vacía.

| Función | En una frase |
|---|---|
| [`list_files`](#list_files) | La lista de archivos de una carpeta |
| [`dir_exists`](#dir_exists) | ¿Existe esta carpeta? |
| [`ensure_path`](#ensure_path) | Crear las carpetas que falten |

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

### ensure_path

```cpp
bool ExtConfig::Filesystem::ensure_path(const char* path);
```

@nov Se asegura de que una carpeta exista: si faltan carpetas en el camino, **las crea**. `ensure_path("logs/boot/old")` crea `logs`, luego `logs/boot` y luego `logs/boot/old`, según haga falta. Si ya existía todo, no hace nada. Úsala **antes** de guardar un archivo dentro de una carpeta que quizá no exista.

@dev Recorre la ruta carpeta por carpeta. Por cada una: si `dir_exists` dice que ya está, sigue; si no, escribe un archivo vacío `<carpeta>/.mk`, lo borra, y vuelve a verificar con `dir_exists`. Si después de eso la carpeta sigue sin existir, devuelve `false` en ese punto.

**Devuelve:** `true` si al final la carpeta existe. `false` si no pudo crearla, o no hay tarjeta. La raíz siempre devuelve `true` (con tarjeta).

```cpp
// La ruta es la de la CARPETA, no la del archivo
if (ExtConfig::Filesystem::ensure_path("logs/boot")) {
    ExtConfig::Text::append_text("logs/boot/inicio.txt", "arranque\n", true);
}
```

> [!IMPORTANT]
> @nov **Esto aún no está probado en un Brain real.** PROS no trae una función para crear carpetas, así que `ensure_path` usa un truco: escribir un archivo dentro de la carpeta que falta, esperando que el Brain la cree por su cuenta. Si tu Brain no lo hace, `ensure_path` devuelve `false` y no se crea nada, sin romper nada más. En ese caso las carpetas hay que crearlas a mano desde el computador. Para saber si funciona en el tuyo, pulsa el botón **Filesystem** de la pestaña *Tests* de la pantalla de pruebas.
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
