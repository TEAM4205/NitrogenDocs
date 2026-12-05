# Bootstrap

`#include "nitrogen/elementals/bootstrap.hpp"`

@nov El **Bootstrap** es el "encendido" de Nitrogen: lo primero que corre cuando el robot arranca. Revisa que todo esté listo y, si algo falta (por ahora, la tarjeta MicroSD), le **pregunta a la persona** qué hacer en vez de fallar sin avisar.

@dev Namespace `Bootstrap`: orquesta el arranque de los módulos. Hoy solo verifica la SD (`ExtConfig`) y usa [`NativeMenuManager`](native_menu_mgr.md) para preguntar si se continúa sin ella. Se llama desde `initialize()` de PROS.

```cpp
void initialize(){
    Bootstrap::initialize();
}
```

| Elemento | En una frase |
|---|---|
| [`initialize`](#initialize) | La función principal de arranque |
| [`initExtconfig`](#initextconfig) | Revisa que haya MicroSD |
| [`notifySDDoesntExist`](#notifysddoesntexist) | Pregunta si se continúa sin MicroSD |

> [!NOTA]
> @nov Es un trabajo en progreso: el plan completo (cargar perfiles, autónomos, etc.) está en las notas del archivo `bootstrap.cpp`, pero todavía no está hecho.
>
> @dev Solo está implementado el chequeo de la SD. `initialize` declara un `secureboot` local que aún no se usa.

---

### initialize

```cpp
int Bootstrap::initialize();
```

@nov Arranca Nitrogen. **Devuelve** `0` si todo salió bien, o `1` si el robot quedó en **modo seguro** (arrancó sin MicroSD).

@dev Llama a `initExtconfig()`; si falla, ejecuta `notifySDDoesntExist()` y devuelve `1`. Códigos de retorno: `0` = correcto, `1` = booteo en modo seguro.

### initExtconfig

```cpp
int Bootstrap::initExtconfig();
```

@nov Revisa que la MicroSD esté puesta. **Devuelve** distinto de `0` si está, `0` si no.

@dev Wrapper de `ExtConfig::available()`.

### notifySDDoesntExist

```cpp
void Bootstrap::notifySDDoesntExist();
```

@nov Muestra en la pantalla del Brain el aviso **"Missing MicroSD"** con dos botones, `Yes` y `No`, y escribe `BOOT SD ERROR!` en el control. Si eliges **Yes** (o pasan **30 segundos** sin elegir), el robot sigue sin la SD. Si eliges **No**, el programa se cierra.

@dev Muestra `__menuSDDoesntExist` (un `NativeMenuManager::Dialog`) y espera hasta 30 s con polling de 50 ms. Si `selected > 0` (botón `No`) llama `quit()`; si no (Yes, timeout o abortado) hace `NMM::shutdown()` y limpia la línea 0 del control.

> [!CUIDADO]
> @nov Mientras el aviso está abierto, el arranque espera. Si no hay nadie para pulsar un botón, tarda 30 segundos.
>
> @dev Bloquea `initialize()` de PROS hasta 30 s.

### Variables internas

@dev `__menuSDDoesntExist` y `__finished_notifySDDoesntExist` están declaradas `extern` en el header y definidas en `bootstrap.cpp` (para que haya una sola copia). `__finished_notifySDDoesntExist` aún no se usa. No son parte de la API.
