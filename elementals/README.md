# Elementals

@nov Los **elementals** son las herramientas más básicas de Nitrogen: piezas pequeñas que casi todo lo demás necesita. Se llaman así porque son "elementales", como los ingredientes de una receta: una sola no hace un plato completo, pero sin ellas no puedes cocinar nada.

@dev Los **elementals** son las utilidades de base de Nitrogen: componentes pequeños y sin dependencias de otros módulos que reutiliza el resto de la librería (ExtConfig, el bootstrap, los menús).

```cpp
#include "Nitrogen.hpp" // incluye también los elementals

std::string limpio = Text::trim("   hola   "); // "hola"
```

## Qué incluyen

| Parte | Para qué sirve |
|---|---|
| [`Text`](textutils.md) | Herramientas para manipular texto: quitar espacios de los bordes, cortar un texto en pedazos y buscar con patrones |
| [`Match Expression`](match.md) | Un "regex" barato con comodines (`*`, `?`, `#`) para buscar entre líneas casi sin memoria |
| [`NativeMenuManager`](native_menu_mgr.md) | Menús que se manejan con los tres botones de la pantalla del Brain, sin necesidad de ningún programa gráfico |
| [`Bootstrap`](bootstrap.md) | El arranque: revisa la MicroSD, lee el `.rebase`, y deja listos el `RunId` y los logs al encender el robot |
| [`Taskmgr`](taskmgr.md) | El administrador de tareas: crea tareas con nombre y grupo, y deja listarlas, pausarlas, detenerlas o cambiarles la prioridad |
| [`Objects`](objects.md) | La agenda de objetos: busca motores, mecanismos y clases por su nombre, y lee o cambia sus propiedades por texto |

## Cuándo se usan

@nov Casi nunca los vas a llamar tú directamente para cosas complicadas. Lo normal es que otras partes de Nitrogen los usen por dentro. Por ejemplo, el lector de archivos de configuración (`Configs`) usa las herramientas de texto para limpiar cada línea, y el selector de autónomos usa el administrador de menús para mostrarte las opciones.

@dev Son dependencias internas de otros módulos: `ExtConfig::Configs` usa `Text::trim` y `Text::split`; el selector de autónomos y el bootstrap usan `NativeMenuManager` como respaldo cuando no hay recursos para menús gráficos. También puedes usarlos directamente en código de usuario.

## Dónde está cada archivo

| Header | Fuente |
|---|---|
| `include/nitrogen/elementals/textutils.h` | `src/nitrogen/elementals/textutils.cpp` |
| `include/nitrogen/elementals/native_menu_mgr.hpp` | `src/nitrogen/elementals/native_menu_mgr.cpp` |
| `include/nitrogen/elementals/bootstrap.hpp` | `src/nitrogen/elementals/bootstrap.cpp` |
| `include/nitrogen/elementals/taskmgr.h` | `src/nitrogen/elementals/taskmgr.cpp` |
| `include/nitrogen/elementals/objects.h` | `src/nitrogen/elementals/objects.cpp` |
