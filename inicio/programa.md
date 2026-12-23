# Armar un programa

@nov Esta página te lleva de un proyecto vacío a un robot que arranca con Nitrogen, lee sus ajustes de la tarjeta, anota lo que hace y corre tareas en paralelo. Cada paso enlaza a la página donde se explica a fondo.

@dev Recorrido de punta a punta de un programa con Nitrogen: fases de PROS, arranque, configuración desde la SD, logging, tareas y registro de objetos. Cada sección enlaza a la referencia del módulo.

## 1. Las fases de un programa de PROS

@nov Un programa de VEX no es una sola función que corre de arriba abajo. PROS lo divide en **fases**, y llama a la función de cada una cuando toca, según el momento de la partida:

@dev PROS llama a estas funciones según el estado del competition switch o del FMS. Cada una corre en su propia tarea; `autonomous` y `opcontrol` se matan al cambiar de modo.

| Función | Cuándo corre | Qué pones ahí |
|---|---|---|
| `initialize()` | Una vez, apenas enciende el programa. Bloquea todo lo demás hasta terminar | `Bootstrap::initialize()`, cargar ajustes, registrar objetos, lanzar tareas que viven todo el partido |
| `competition_initialize()` | Conectado al campo, antes del autónomo | Selector de autónomo |
| `autonomous()` | Los 15 s (o 60 s de skills) sin piloto | La ruta |
| `opcontrol()` | Cuando maneja el piloto | El control |
| `disabled()` | Cuando el campo deshabilita el robot | Casi nunca se usa |

> [!IMPORTANT]
> @nov Si el robot pasa de autónomo a piloto, PROS **corta** la función `autonomous()` donde esté. Las tareas que tú creaste con [Taskmgr](../elementals/taskmgr.md) **no** se cortan solas: si son del autónomo, detenlas al final con `Taskmgr::stop_service(...)`.
>
> @dev Las tareas de competición se borran al cambiar de modo; las creadas con `pros::Task` o `Taskmgr::start` sobreviven. Agrúpalas por servicio para limpiarlas en bloque.

## 2. Preparar la MicroSD

@nov Nitrogen guarda y lee archivos en la tarjeta. Antes de la primera prueba, en tu computadora:

1. Crea en la raíz de la tarjeta una carpeta llamada **`logs`**. Ahí se guarda el diario de cada encendido. Sin esa carpeta, no se escribe ningún log (el robot funciona igual).
2. (Opcional) Pon tus archivos de ajustes, por ejemplo `robot.cfg`.
3. Mete la tarjeta en el Brain.

@dev Requisitos: el directorio `/usd/logs/` debe existir (`fopen` no crea directorios y `mkdir` en PROS 4.2 es un stub). `.runid` se crea solo. `.rebase` es opcional. El resto de archivos son tuyos.

> [!NOTA]
> @nov Si el robot enciende **sin tarjeta**, el Bootstrap te pregunta en la pantalla si quieres seguir sin ella (si no respondes en 30 s, sigue). El robot funciona, pero sin logs ni ajustes de la tarjeta.
>
> @dev Sin SD, `Bootstrap::initialize()` muestra un `Dialog` de [NativeMenuManager](../elementals/native_menu_mgr.md) y devuelve `1` (modo seguro): se salta la carga de RunId y Sysinternals.

## 3. Encender Nitrogen

```cpp
#include "main.h"
#include "Nitrogen.hpp"

void initialize(){
    int status = Bootstrap::initialize();
    // 0 = todo bien, 1 = sin MicroSD (modo seguro), 2 = arranco con un .rebase
}
```

@nov Esa línea hace, en orden: revisa la tarjeta, lee el [`.rebase`](../config/rebase.md) si existe, sube el contador de encendidos ([RunId](../extconfig/runid.md)), abre el log principal y escribe los primeros mensajes. Tarda uno o dos segundos. Detalles en [Bootstrap](../elementals/bootstrap.md).

@dev Etapas: `extconfig_check` → `extconfig_rebase` → `runid` → `sysinternals_init` → `sysinternals_override` (solo con `.rebase`) → `log_firstchunk` → `finally`. Ver [Bootstrap → Etapas](../elementals/bootstrap.md#etapas-del-arranque).

## 4. Leer ajustes de la tarjeta

@nov En vez de escribir los números del robot dentro del código (y recompilar cada vez que cambian), ponlos en un archivo `.cfg` y léelos al encender:

@dev Carga el `.cfg` una vez en `initialize()` y guarda los valores en variables; nunca leas la SD en un bucle de control.

```ini
# robot.cfg (en la MicroSD)
[pid]
kp = 0.8
kd = 2.5
```

```cpp
double kP, kD;

void initialize(){
    Bootstrap::initialize();
    ExtConfig::Configs::Map cfg = ExtConfig::Configs::load("robot.cfg");
    kP = ExtConfig::Configs::get_double(cfg, "pid.kp", 0.5); // 0.5 si no esta en el archivo
    kD = ExtConfig::Configs::get_double(cfg, "pid.kd", 0.0);
}
```

Más en [Configs (.cfg)](../extconfig/configs.md).

## 5. Anotar lo que pasa

```cpp
void autonomous(){
    Sysinternals::MainLog::log_info("AUTO", "Ruta izquierda, kP=%.2f", kP);
    // ...
    if (bateria < 20) Sysinternals::MainLog::log_warn("BAT", "Bateria al %d%%", bateria);
}
```

@nov Cada aviso queda en `logs/log_<número>.log` con su hora. Después de la prueba, sacas la tarjeta y lees qué pasó. Los avisos graves (`log_error`, `log_critical`) se pueden mandar también al control o hacerlo vibrar. Más en [MainLog](../sysinternals/mainlog.md).

@dev Niveles `INFO`/`WARN`/`ERROR`/`CRITIC`, cada uno con su perfil de destinos. La escritura a la SD corre en una tarea aparte. Ver [Sysinternals](../sysinternals/README.md).

## 6. Hacer cosas en paralelo

@nov Para que algo corra "al mismo tiempo" que el resto (un intake automático, el cálculo de la posición...), créalo como tarea con [Taskmgr](../elementals/taskmgr.md). Así tiene nombre y lo puedes pausar o detener desde cualquier lado.

```cpp
void autonomous(){
    Taskmgr::start("autoIntake", "auto", [](){
        while (true){
            if (sensor.get_proximity() > 200) intake.move(127);
            pros::delay(20); // siempre un delay en un while(true)
        }
    });

    // ... la ruta

    Taskmgr::stop_service("auto"); // limpia todo lo que lanzo el autonomo
}
```

## 7. Darle nombre a tus objetos

@nov Si registras tus motores y mecanismos en [Objects](../elementals/objects.md), cualquier archivo los puede pedir por nombre, y sus propiedades se pueden cambiar como texto (útil para el `.rebase` y para las herramientas de calibración).

```cpp
pros::Motor intake(5);

void initialize(){
    Bootstrap::initialize();
    Objects::register_object("intake", "src/main.cpp", &intake);
}

// En otro archivo, sin extern:
void soltar(){
    if (pros::Motor* m = Objects::get_object<pros::Motor>("intake")) m->move(-127);
}
```

@dev Para clases propias, hereda de `Objects::Root`: se registran solas y publican propiedades con `add_property`. Con NeoCode (planeado), el registro y el acceso `.intake` serán automáticos.

## 8. Todo junto

```cpp
#include "main.h"
#include "Nitrogen.hpp"

pros::Motor intake(5);
pros::Optical sensor(3);
double kP;

void initialize(){
    Bootstrap::initialize();

    ExtConfig::Configs::Map cfg = ExtConfig::Configs::load("robot.cfg");
    kP = ExtConfig::Configs::get_double(cfg, "pid.kp", 0.5);

    Objects::register_object("intake", "src/main.cpp", &intake);
    Sysinternals::MainLog::log_info("INIT", "Listo, kP=%.2f", kP);
}

void autonomous(){
    Taskmgr::start("autoIntake", "auto", [](){
        while (true){
            if (sensor.get_proximity() > 200) intake.move(127);
            pros::delay(20);
        }
    });
    // ... ruta
    Taskmgr::stop_service("auto");
    Sysinternals::MainLog::log_info("AUTO", "Termino el autonomo");
}

void opcontrol(){
    pros::Controller master(pros::E_CONTROLLER_MASTER);
    while (true){
        intake.move(master.get_digital(DIGITAL_R1) ? 127 : 0);
        pros::delay(10);
    }
}
```

## Reglas que te ahorran problemas

| Regla | Por qué |
|---|---|
| Lee la tarjeta **una vez** en `initialize()` | Cada lectura tarda milisegundos; el control corre cada 10 ms |
| Todo `while (true)` lleva `pros::delay(...)` | Sin eso, las demás tareas no corren y el robot se congela |
| Revisa lo que devuelven las funciones | Nada lanza errores: un fallo es un `false`, `""` o `nullptr` |
| Crea tus tareas con `Taskmgr` y agrúpalas por servicio | Así las puedes encontrar y detener en bloque |
| Borra o renombra el `.rebase` antes de competir | No tiene validación y puede cambiar el comportamiento del robot |
| No detengas tareas ajenas | Si tenían un recurso agarrado (la SD), todo se traba |

## Qué viene después

@nov Cuando estén listos, los módulos de robot se sumarán a este mismo flujo: el **APS** se creará en `initialize()` y dará la posición del robot en todo momento; **LonTune** dará PIDs ya calibrados, y **NeoCode** permitirá escribir perfiles de control, acciones y hooks con una sintaxis más corta (los borradores están en `src/profiles.cpp`, `src/actions.cpp` y `src/hooks.cpp`).

@dev Los archivos `src/actions.cpp`, `src/hooks.cpp` y `src/profiles.cpp` contienen borradores comentados de la sintaxis de NeoCode; aún no se compilan ni se usan.
