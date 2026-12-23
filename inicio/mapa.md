# Mapa del proyecto

@nov Dónde vive cada cosa: primero en el **código** (la carpeta del proyecto en tu computadora) y después en la **MicroSD** (lo que el robot lee y escribe mientras funciona).

@dev Estructura del repo y de `/usd/`, con la convención de archivos de los módulos.

## En el código

```
Nitrogen3/
├── include/
│   ├── main.h                  ← el de PROS (lo incluye todo)
│   ├── Nitrogen.hpp            ← incluye TODO Nitrogen de una vez
│   ├── pros/  liblvgl/         ← PROS y LVGL (no se tocan)
│   └── nitrogen/
│       ├── elementals/         ← headers de los cimientos
│       ├── extconfig/          ← headers de la MicroSD
│       ├── sysinternals/       ← headers de los logs
│       └── utildef/            ← atajos y macros compartidos
├── src/
│   ├── main.cpp                ← TU programa: initialize, autonomous, opcontrol
│   ├── testui.cpp              ← pantalla de pruebas manuales
│   ├── actions.cpp  hooks.cpp  profiles.cpp   ← borradores de NeoCode (comentados)
│   ├── *.generated.cpp         ← lo que generara NeoCode (no editar a mano)
│   └── nitrogen/
│       ├── elementals/         ← código de los cimientos
│       ├── extconfig/          ← código de la MicroSD
│       └── sysinternals/       ← código de los logs
├── documentation/              ← esta documentación (se sube con updatedocs.bat)
├── pendientes.txt              ← la lista de lo que falta, módulo por módulo
└── Makefile  project.pros      ← compilación de PROS
```

@nov **Regla de oro:** tu código va en `src/` (fuera de `src/nitrogen/`). Lo de `src/nitrogen/` e `include/nitrogen/` es la librería: lo usas, pero no lo cambias para un robot en particular.

@dev `src/nitrogen/` queda excluido del escaneo de NeoCode y de lo que se considera "código de usuario".

### Cada módulo es un par de archivos

@nov Cada pieza de Nitrogen tiene **dos archivos** con el mismo nombre: el *header* (`.h`), que es la lista de lo que puedes usar, como el índice de un libro, y el `.cpp`, donde está escrito cómo funciona.

@dev Convención: `include/nitrogen/<modulo>/<nombre>.h` declara (con un comentario por función) y `src/nitrogen/<modulo>/<nombre>.cpp` define con nombres totalmente calificados (`ExtConfig::Text::read_all(...)`), sin abrir el namespace. Cada header nuevo se agrega a `Nitrogen.hpp`.

| Módulo | Namespace | Archivos |
|---|---|---|
| Elementals | `Text`, `Bootstrap`, `NativeMenuManager`, `Taskmgr`, `Objects` | `textutils`, `bootstrap`, `native_menu_mgr`, `taskmgr`, `objects` |
| ExtConfig | `ExtConfig`, `ExtConfig::Text`, `::Filesystem`, `::RunId`, `::Configs`, `::CSV` | `io`, `text`, `filesystem`, `runid`, `cfg`, `csv` |
| Sysinternals | `Sysinternals::MainLog`, `::OtherLogs`, `::enums`, `::detail` | `io`, `mainlog`, `otherlogs` |

> [!NOTA]
> @nov Si ves un namespace que termina en `detail` (por ejemplo `Sysinternals::detail`), es la "cocina" del módulo: funciona por dentro, pero no está pensado para que lo uses directamente.
>
> @dev `::detail` = API interna, sin garantía de estabilidad. Lo público está fuera de `detail`.

## En la MicroSD

```
/usd/
├── .runid                 ← contador de encendidos (lo maneja RunId, no se edita)
├── .rebase                ← OPCIONAL: cambios de configuración al arrancar
├── logs/                  ← HAY QUE CREARLA a mano
│   └── log_<runid>.log    ← el diario principal de cada encendido
├── <ruta>_<runid>         ← logs secundarios (OtherLogs), donde tú digas
└── tus archivos           ← robot.cfg, datos.csv, perfiles de log...
```

| Archivo | Quién lo crea | Qué tiene | Página |
|---|---|---|---|
| `.runid` | Nitrogen, solo | El número de la próxima ejecución | [.runid](../config/runid.md) |
| `.rebase` | Tú (opcional) | Ajustes que pisan los de fábrica al encender | [.rebase](../config/rebase.md) |
| `logs/log_<n>.log` | Sysinternals | El log principal de la ejecución `n` | [MainLog](../sysinternals/mainlog.md) |
| Perfiles de log (`.cfg`) | Tú | A qué destinos va cada nivel de log | [Perfiles de log](../config/profiles.md) |
| `*.cfg` | Tú | Ajustes del robot (`kp = 0.8`) | [Configs](../extconfig/configs.md) |
| `*.csv` | Tú o el robot | Tablas de datos | [CSV](../extconfig/csv.md) |

@nov En el código, las rutas se escriben **sin** el `/usd/`: `"robot.cfg"` y `"/usd/robot.cfg"` son lo mismo, Nitrogen lo agrega solo.

@dev `resolvePath` antepone `/usd/` cuando falta. Ninguna función de ExtConfig crea directorios.

## Qué pasa al encender, de punta a punta

```mermaid
sequenceDiagram
  participant P as PROS
  participant B as Bootstrap
  participant E as ExtConfig
  participant S as Sysinternals
  participant U as Tu codigo
  P->>U: initialize()
  U->>B: Bootstrap::initialize()
  B->>E: hay MicroSD?
  alt sin tarjeta
    B->>U: menu "seguir sin SD?" y devuelve 1
  else con tarjeta
    B->>E: lee .rebase (si existe)
    B->>E: RunId: lee y sube .runid
    B->>S: abre logs/log_<runid>.log
    B->>S: aplica .rebase a los perfiles
    B->>S: primeros mensajes del log
    B->>U: devuelve 0 (o 2 con .rebase)
  end
  U->>U: carga .cfg, registra objetos, lanza tareas
  P->>U: autonomous() / opcontrol()
```
