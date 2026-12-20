# Taskmgr (gestor de tareas)

`#include "nitrogen/elementals/taskmgr.h"`

@nov El **Taskmgr** es el "administrador de tareas" del robot, como el de Windows. Una **tarea** es un pedazo de código que corre "al mismo tiempo" que el resto: por ejemplo, el APS calculando la posición cada 10 ms mientras el autónomo mueve el robot. PROS deja crear tareas, pero después no hay forma fácil de saber cuáles existen ni de pararlas desde otra parte del código. El Taskmgr les pone **nombre** y las agrupa, y con eso puedes listarlas, pausarlas, detenerlas o cambiarles la prioridad desde donde quieras.

@dev `Taskmgr` es un namespace (no una clase) que mantiene un registro global `id → handle` de tareas de PROS, protegido por un `pros::Mutex`. Cada tarea tiene un **id** único y un **servicio** (grupo). Las tareas creadas con `start` van envueltas y se sacan solas del registro al terminar; las de `add` son tareas externas que el registro solo referencia.

```cpp
#include "Nitrogen.hpp"

Taskmgr::start("apsLoop", "aps", [](){
    while (true){
        // ... calcular la posicion
        pros::delay(10);
    }
});

Taskmgr::pause("apsLoop");   // la pausa
Taskmgr::resume("apsLoop");  // la despausa
Taskmgr::stop("apsLoop");    // la detiene para siempre
```

## Ids y servicios

| Concepto | Qué es | Ejemplo |
|---|---|---|
| **id** | El nombre único de la tarea. Cualquier texto que no esté vacío | `"apsLoop"`, `"write_00002a"` |
| **servicio** | El grupo al que pertenece, normalmente el módulo que la creó | `"aps"`, `"sysinternals"`, `"lontune"` |
| **prefijo** | El inicio del id. Sirve para las tareas efímeras, que se crean muchas veces con ids distintos | `"write"` encuentra `write_000001`, `write_000002`... |

@nov Piensa en el servicio como una carpeta y en el id como el nombre del archivo: puedes detener una tarea sola (`stop("apsLoop")`) o toda la carpeta de golpe (`stop_service("aps")`).

@dev Los servicios no se declaran: existen mientras alguna tarea registrada los nombre. Las búsquedas por prefijo comparan el inicio del id (`id.rfind(prefix, 0) == 0`), sin comodines.

## Tabla de funciones

| Función | En una frase |
|---|---|
| [`start`](#start) | Crea una tarea con un nombre fijo |
| [`start_ephemeral`](#start_ephemeral) | Crea una tarea de usar y tirar, con nombre automático |
| [`add`](#add-y-remove) | Registra una tarea que creaste tú con `pros::Task` |
| [`remove`](#add-y-remove) | La saca del registro sin detenerla |
| [`stop`](#stop-pause-y-resume) | Detiene una tarea para siempre |
| [`pause`](#stop-pause-y-resume) / [`resume`](#stop-pause-y-resume) | La pausa / la despausa |
| [`set_priority`](#prioridad) / [`get_priority`](#prioridad) | Cambia / lee la prioridad |
| [`stop_service`](#varias-a-la-vez) / [`pause_service`](#varias-a-la-vez) / [`resume_service`](#varias-a-la-vez) | Lo mismo, para todo un servicio |
| [`stop_prefix`](#varias-a-la-vez) | Detiene todas las tareas que empiezan con un prefijo |
| [`exists`](#consultar) / [`get`](#consultar) / [`current`](#consultar) | Si existe, su información, cuál está corriendo |
| [`list`](#consultar) / [`list_service`](#consultar) / [`list_prefix`](#consultar) | Listas de tareas |

---

### start

```cpp
bool Taskmgr::start(const std::string& id, const std::string& service, std::function<void()> fn,
                    std::uint32_t priority = TASK_PRIORITY_DEFAULT, std::uint16_t stack = TASK_STACK_DEPTH_DEFAULT);
```

@nov Crea una tarea nueva que ejecuta `fn`, y la anota con el nombre `id` dentro del grupo `service`. Lo normal es pasarle una **lambda** (una función escrita ahí mismo, con `[](){ ... }`). Cuando `fn` termina, la tarea se borra sola del registro.

@dev Registra la entrada **antes** de crear la `pros::Task`, con el mutex tomado, así que aunque la tarea tenga más prioridad y termine al instante, su envoltura encuentra la entrada y la borra. `fn` se copia dentro de la tarea.

| Parámetro | Qué es |
|---|---|
| `id` | Nombre único. Si ya existe otra tarea con ese nombre, no se crea |
| `service` | Grupo (puede ser `""`) |
| `fn` | Lo que va a hacer la tarea |
| `priority` | Prioridad, de 1 a 16. Por defecto 8 (`TASK_PRIORITY_DEFAULT`) |
| `stack` | Memoria de la tarea. Por defecto 8192 (`TASK_STACK_DEPTH_DEFAULT`), sobra para casi todo |

**Devuelve:** `true` si se creó; `false` si el id está vacío, ya existe, `fn` está vacía o no hubo memoria.

```cpp
// Una tarea que vive todo el partido
Taskmgr::start("intakeAuto", "mecanismos", [](){
    while (true){
        if (sensor.get_proximity() > 200) intake.move(127);
        pros::delay(20);
    }
});

// Capturando variables: [&] usa las de afuera por referencia (¡que sigan vivas!), [=] las copia
int vueltas = 3;
Taskmgr::start("giro", "aps", [=](){ girar(vueltas); });
```

> [!CUIDADO]
> @nov Una tarea con `while (true)` **siempre** necesita un `pros::delay(...)` adentro. Sin eso no deja respirar a las demás tareas y el robot se congela.
>
> @dev Un bucle sin `delay` a prioridad ≥ 8 deja sin CPU a las tareas de igual o menor prioridad, incluidas las de PROS.

### start_ephemeral

```cpp
std::string Taskmgr::start_ephemeral(const std::string& prefix, const std::string& service, std::function<void()> fn,
                                     std::uint32_t priority = TASK_PRIORITY_DEFAULT, std::uint16_t stack = TASK_STACK_DEPTH_DEFAULT);
```

@nov Igual que `start`, pero para tareas **de usar y tirar** que se crean muchas veces (como escribir una línea en la MicroSD). No tienes que inventarles nombre: el Taskmgr les pone `prefix_` y seis dígitos que nunca se repiten, como `write_00002a`.

@dev El sufijo sale de un contador en hexadecimal de 6 dígitos (da la vuelta después de 16 777 216 tareas). Si alguien ya registró a mano ese id, prueba con el siguiente (hasta 8 veces).

**Devuelve:** el id que le tocó, o `""` si no se pudo crear.

```cpp
std::string id = Taskmgr::start_ephemeral("write", "sysinternals", [linea](){ escribir(linea); });
// id == "write_000000", luego "write_000001", ...

Taskmgr::list_prefix("write"); // todas las escrituras que siguen pendientes
```

### add y remove

```cpp
bool Taskmgr::add(const std::string& id, const std::string& service, pros::task_t handle);
bool Taskmgr::remove(const std::string& id);
```

@nov `add` sirve para anotar en el Taskmgr una tarea que ya creaste tú con `pros::Task`. `remove` la borra de la lista **sin detenerla**: la tarea sigue corriendo, solo que el Taskmgr ya no la conoce.

@dev `add` guarda el handle tal cual, sin envoltura: el registro **no se entera** cuando esa tarea termina. `remove` solo borra la entrada.

```cpp
pros::Task mia([](){ /* ... */ });
Taskmgr::add("mia", "pruebas", static_cast<pros::task_t>(mia));
```

> [!CUIDADO]
> @nov Si una tarea registrada con `add` **termina**, llama a `remove` con su id. Si no, el Taskmgr se queda con la "dirección" de una tarea que ya no existe, y pausarla o detenerla después puede colgar el robot. Si puedes, crea tus tareas con `start`, que se limpian solas.
>
> @dev Tras terminar, el handle queda colgando (la TCB se libera). Cualquier operación sobre él es comportamiento indefinido. Usa `add` solo para tareas que viven todo el programa, o llama a `remove` al salir.

### stop, pause y resume

```cpp
bool Taskmgr::stop(const std::string& id);
bool Taskmgr::pause(const std::string& id);
bool Taskmgr::resume(const std::string& id);
```

@nov `stop` **detiene la tarea para siempre** y la saca de la lista. `pause` la congela donde esté y `resume` la deja seguir desde ahí. Una tarea se puede detener o pausar a sí misma: en ese caso la función no regresa (o no regresa hasta que alguien la despause).

@dev `stop` = `task_delete`, `pause` = `task_suspend`, `resume` = `task_resume`. Sobre otra tarea se ejecutan con el mutex tomado (así no puede terminar entre la búsqueda y la operación). Sobre la tarea actual se ejecutan después de soltar el mutex, para que el registro no quede bloqueado.

**Devuelven:** `true` si la tarea existía; `false` si no.

```cpp
Taskmgr::pause("intakeAuto");  // el operador toma el control
// ...
Taskmgr::resume("intakeAuto"); // vuelve el automático
```

> [!PELIGRO]
> @nov Si detienes o pausas una tarea justo cuando está usando algo compartido (por ejemplo, escribiendo en la MicroSD), ese recurso queda "agarrado" y todas las demás tareas que lo necesiten se quedan esperando para siempre. Detén o pausa solo **tus propias tareas**, o las de otro módulo en una emergencia.
>
> @dev Una tarea borrada o suspendida mientras tiene un `pros::Mutex` lo deja tomado: deadlock para todos los que lo esperen. Además, al borrar una tarea de `start` la copia de su lambda no se libera (PROS no da forma de avisarle). Son pocos bytes, pero no hagas `start`/`stop` en un bucle.

### Prioridad

```cpp
bool Taskmgr::set_priority(const std::string& id, std::uint32_t priority);
std::uint32_t Taskmgr::get_priority(const std::string& id);
```

@nov La **prioridad** dice qué tarea va primero cuando dos quieren correr al mismo tiempo. Va de 1 (la menos importante) a 16 (la más importante). La normal es 8.

@dev Rango `TASK_PRIORITY_MIN` (1) a `TASK_PRIORITY_MAX` (16). `set_priority` rechaza valores fuera de rango. `get_priority` devuelve 0 si la tarea no existe.

```cpp
// Subirle uno a la prioridad
Taskmgr::set_priority("apsLoop", Taskmgr::get_priority("apsLoop") + 1);
```

> [!NOTA]
> @nov Más prioridad no significa más rápido. Una tarea de prioridad alta que nunca hace `delay` deja sin turno a todas las de abajo.
>
> @dev El scheduler es preemptivo por prioridad: una tarea lista de mayor prioridad siempre desaloja a las de menor. Reparte por round-robin solo entre tareas de igual prioridad.

### Varias a la vez

```cpp
int Taskmgr::stop_service(const std::string& service);
int Taskmgr::pause_service(const std::string& service);
int Taskmgr::resume_service(const std::string& service);
int Taskmgr::stop_prefix(const std::string& prefix);
```

@nov Hacen lo mismo que `stop`, `pause` y `resume`, pero con **todas** las tareas de un servicio (o, en `stop_prefix`, todas las que empiezan con un prefijo). Si la tarea que llama está en el grupo, se deja para el final, así primero se encarga de las demás.

@dev Toman una foto de la lista y operan una por una. La tarea actual, si está incluida, va al final, para que un `stop`/`pause` de sí misma no corte el recorrido.

**Devuelven:** cuántas tareas tocaron.

```cpp
Taskmgr::pause_service("aps");    // congela todo el APS
Taskmgr::stop_prefix("write");    // cancela las escrituras pendientes
```

### Consultar

```cpp
bool Taskmgr::exists(const std::string& id);
Taskmgr::Info Taskmgr::get(const std::string& id);
std::string Taskmgr::current();
std::vector<Taskmgr::Info> Taskmgr::list();
std::vector<Taskmgr::Info> Taskmgr::list_service(const std::string& service);
std::vector<Taskmgr::Info> Taskmgr::list_prefix(const std::string& prefix);
```

@nov Sirven para **preguntar**: si una tarea existe, cómo está, cuál es la que está corriendo ahora mismo (`current`), y listas de tareas. Cada elemento de la lista es un `Info`:

@dev `get` devuelve un `Info` con `id` vacío si no existe. `current` devuelve `""` si la tarea actual no está registrada. Los `Info` son copias: no se actualizan solos.

| Campo de `Info` | Qué es |
|---|---|
| `id` | El nombre de la tarea |
| `service` | Su grupo |
| `priority` | Su prioridad actual (1–16) |
| `state` | `pros::E_TASK_STATE_RUNNING`, `READY`, `BLOCKED` (esperando un delay o un mutex), `SUSPENDED` (pausada)... |
| `started` | El `pros::millis()` de cuando se creó o registró |

```cpp
for (const Taskmgr::Info& t : Taskmgr::list()){
    printf("%-14s %-12s prio=%lu estado=%d desde=%lums\n",
           t.id.c_str(), t.service.c_str(), t.priority, t.state, t.started);
}

if (!Taskmgr::exists("apsLoop")) Taskmgr::start("apsLoop", "aps", aps_loop);
```

## Recetas

**Reiniciar una tarea:**

```cpp
Taskmgr::stop("apsLoop");
Taskmgr::start("apsLoop", "aps", aps_loop);
```

**Una tarea que se apaga sola al terminar el autónomo:**

```cpp
void autonomous(){
    Taskmgr::start("autoIntake", "auto", [](){ while (true){ /* ... */ pros::delay(10); } });
    // ... ruta
    Taskmgr::stop_service("auto"); // limpia todo lo del autonomo
}
```

**Una tarea que se detiene a sí misma:**

```cpp
Taskmgr::start("calib", "aps", [](){
    calibrar();
    // no hace falta stop: al terminar fn, se borra sola del registro
});
```
