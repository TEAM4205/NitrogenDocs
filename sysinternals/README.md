# Sysinternals

@nov **Sysinternals** es la parte de Nitrogen que lleva el **diario del robot**. Mientras el robot corre, tú (o la propia librería) avisan "pasó esto": un motor se desconectó, la batería está baja, empezó el autónomo. Sysinternals anota cada aviso con su **hora** y lo manda a donde tú quieras: la tarjeta SD, la pantalla del control, la vibración del control, la terminal de tu computador, o una variable del programa.

@dev **Sysinternals** es el subsistema de logging. Se divide en un motor interno (`Sysinternals::detail`: archivos, buffers, formatos, filtros y la clase `Log`) y dos capas públicas encima: `Sysinternals::MainLog` (el log principal) y `Sysinternals::OtherLogs` (logs secundarios). Los enumerados públicos viven en `Sysinternals::enums`.

¿Para qué sirve? Para entender **qué le pasó al robot** después de una prueba o de una partida, sin estar mirando la pantalla en ese momento. Si el robot se quedó quieto a mitad de un autónomo, el log dice qué falló y cuándo.

```cpp
#include "Nitrogen.hpp"
using namespace Sysinternals;

MainLog::log_info("AUTO", "Empezo el autonomo %d", 2);
MainLog::log_error("MD12", "The motor has disconnected");
```

En la tarjeta queda así:

```
[00:03.120] INFO | AUTO: Empezo el autonomo 2
[00:12.830] ERROR | MD12: The motor has disconnected
```

## Las ideas principales

| Idea | Qué es |
|---|---|
| **Nivel** | Qué tan grave es el aviso, de menos a más: `INFO`, `WARN`, `ERROR`, `CRITIC` |
| **Código** | Una etiqueta corta de quién habla (`"MD12"`, `"BAT"`). Sirve para buscar después |
| **Mensaje** | El texto del aviso. Acepta formato de C (`%d`, `%s`, `%.2f`) |
| **Destino** | A dónde va el aviso: tarjeta SD, texto en el control, vibración, terminal, variable de texto, o buffer |
| **Perfil** | La "receta" de un nivel: a qué destinos va y con qué formato. Hay uno por nivel |
| **Plantilla** | Cómo se escribe el aviso en un destino (`%level% \| %code%: %message%`) |
| **Buffer** | Una copia de las últimas líneas del log en memoria, para leerlas rápido sin tocar la tarjeta |

## Cómo funciona

```mermaid
flowchart LR
  A["log_error(codigo, mensaje)"] --> B[Se arma el mensaje<br/>con formato de C]
  B --> C[Se toma el perfil<br/>del nivel ERROR]
  C --> D{Destinos prendidos<br/>en ese perfil}
  D --> E[Tarjeta SD]
  D --> F[Texto en el control]
  D --> G[Vibración]
  D --> H[Terminal]
  D --> I[Variable de texto]
  D --> J[Buffer en memoria]
```

1. Llamas a `log_info`, `log_warn`, `log_error` o `log_critical`.
2. El mensaje se arma con el formato de C que pusiste.
3. Se toma el **perfil** de ese nivel, que dice qué destinos están prendidos.
4. Para **cada destino prendido**, el aviso se escribe con **su propia plantilla**. Por ejemplo, la SD puede llevar `ERROR | MD12: The motor has disconnected`, y el control solo `(E) MD12`.
5. La escritura en la tarjeta no frena al robot: se hace en una tarea aparte (`pros::Task`), y cada línea se guarda al instante para que no se pierda si el robot se apaga de golpe.

@dev El paso 4 lo hace `detail::Log`, una clase que guarda el nivel, el código, el mensaje y una **copia** del perfil, y se ejecuta (`flush`) en su destructor: `mainexec()` para el log principal, `secexec()` para los secundarios. La hora la antepone siempre `detail::buildLine`, no las plantillas.

### Quién lo arranca

@nov No tienes que preparar nada: el [Bootstrap](../elementals/bootstrap.md) abre el log principal al encender el robot, le activa el buffer y escribe los primeros avisos. Si en la tarjeta hay un archivo [`.rebase`](../config/rebase.md), también cambia la configuración de los perfiles al arrancar.

@dev `Bootstrap::initSysinternals()` llama `detail::initMain()`, `MainLog::enable_log_buffer()` y `MainLog::set_log_buffer_max_size(128)`; `overrideMainlogConfig()` aplica el `.rebase`.

### Los archivos en la tarjeta

| Log | Archivo |
|---|---|
| Principal | `logs/log_<runid>.log` |
| Secundario | `<ruta>_<runid>` (sin extensión) |

`<runid>` es el número de ejecución, que sube en 1 cada vez que el robot arranca (ver [.runid](../config/runid.md)): así cada prueba tiene su propio archivo y no se mezclan.

> [!CUIDADO]
> @nov La carpeta `logs/` tiene que existir en la tarjeta. Si no existe, el log no se abre y nada se escribe. Nitrogen no puede crearla con seguridad (ver [`Filesystem::ensure_path`](../extconfig/filesystem.md#ensure_path)).
>
> @dev `fopen` no crea directorios, y `mkdir` en PROS 4.2 es un stub (`ENOSYS`).

## Leer el log después

@nov Además de escribir, puedes **leer y buscar** en el log desde el programa: las últimas N líneas, las de un nivel, las de un rango de tiempo (`"00:10+00:30"`), o las que coinciden con un patrón (`"*MD12*"`). Se puede leer de dos fuentes: el **buffer** (rápido, solo lo reciente) o el **archivo** de la tarjeta.

## Qué hay en cada documento

| Documento | Para qué lo lees |
|---|---|
| [MainLog](mainlog.md) | **El que más vas a usar.** El log principal: las funciones `log_info`…`log_critical`, cambiar destinos y formatos de cada nivel, leer y filtrar el log, y manejar el buffer. |
| [OtherLogs](otherlogs.md) | Logs **secundarios** (uno para los motores, otro para la odometría…). Funciona igual que MainLog, pero cada función recibe la ruta del log. |
| [Logs (io)](io.md) | El **motor interno**: los enumerados (`Level`, `Dest`, `Source`), el perfil con sus valores por defecto, las plantillas (`%level%`, `%code.3%`…), los buffers, los filtros de hora, nivel y patrón, y la clase `Log`. Léelo para entender cómo funciona por dentro, o si vas a extenderlo. |

Otros documentos relacionados fuera de esta sección:

| Documento | Qué tiene |
|---|---|
| [Perfiles de log](../config/profiles.md) | El formato del archivo `.cfg` de un perfil, campo por campo |
| [.rebase](../config/rebase.md) | Cambiar la configuración de los logs al arrancar, sin recompilar |
| [.runid](../config/runid.md) | El contador que da nombre a los archivos de cada ejecución |
| [Bootstrap](../elementals/bootstrap.md) | Cómo y cuándo se abre el log al encender el robot |
| [Match Expression](../elementals/match.md) | Los patrones (`*`, `?`, `#`) para buscar en el log |

## Por dónde empezar

1. Si solo quieres **escribir avisos**: lee [MainLog](mainlog.md) hasta la sección "Loggear".
2. Si quieres **cambiar a dónde va cada nivel** (por ejemplo, que `WARN` también vibre): [MainLog → Configuración de perfiles](mainlog.md#configuración-de-perfiles), o un archivo [de perfil](../config/profiles.md).
3. Si necesitas **más de un log**: [OtherLogs](otherlogs.md).
4. Si quieres **leer o buscar** en el log: [MainLog → Leer el log](mainlog.md#leer-el-log).
5. Si algo no cuadra o quieres saber cómo está hecho: [Logs (io)](io.md).

## Límites que conviene conocer

- @nov El control ignora órdenes que llegan con menos de 50 ms de diferencia: si loggeas muy seguido al control, algunos avisos se pierden (en la tarjeta no).
- @nov Leer el log desde la tarjeta con filtros mira como máximo los primeros 64 KB del archivo.
- @dev Los filtros por nivel solo funcionan si la plantilla de la SD o del buffer deja el nivel justo después de la hora (como en el formato por defecto).
- @nov Por defecto solo los avisos `CRITIC` llenan el buffer. Para los demás niveles hay que prender el buffer en su [perfil](../config/profiles.md).
