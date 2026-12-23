# Qué es Nitrogen

@nov **Nitrogen** es una plantilla para programar robots VEX V5 con PROS. PROS ya te da lo básico: mover motores, leer sensores, crear tareas. Nitrogen pone encima todo lo que un equipo termina escribiendo cada temporada: guardar ajustes en la tarjeta, llevar un diario de lo que pasó (logs), arrancar el robot de forma ordenada, menús, y, más adelante, saber dónde está el robot en la cancha (APS) y afinar controladores (LonTune). La idea es que **no reescribas lo mismo cada año** y que te concentres en lo que hace especial a tu robot.

@dev **Nitrogen v3** ("Arquitectura #3 - Override") es una librería en C++ sobre PROS 4, organizada en **módulos** independientes con namespaces propios. Se incluye entera con `#include "Nitrogen.hpp"` y se inicializa con `Bootstrap::initialize()` dentro de `initialize()`. Vive en `src/nitrogen/` e `include/nitrogen/` del proyecto PROS.

```cpp
#include "main.h"
#include "Nitrogen.hpp"

void initialize(){
    Bootstrap::initialize(); // revisa la tarjeta, abre los logs, lee el .rebase
}

void autonomous(){
    Sysinternals::MainLog::log_info("AUTO", "Empezo el autonomo");
}
```

## La filosofía en cuatro reglas

| Regla | Qué significa en la práctica |
|---|---|
| **Mínimo viable** | Cada módulo hace lo justo. Primero funciona, después se adorna. Nada de capas "por si acaso" |
| **Nunca se cae** | Ninguna función lanza excepciones. Si algo falla, devuelve `false`, `""`, `{}` o `0`, y el robot sigue andando |
| **Sin recompilar** | Lo que se ajusta seguido (logs, constantes, perfiles) se puede cambiar desde archivos de la MicroSD |
| **Por capas** | Los módulos de arriba usan a los de abajo, nunca al revés. Así cada pieza se entiende y se prueba sola |

## Cómo está armado: las capas

@nov Piensa en Nitrogen como un edificio. Abajo está PROS (el terreno). Encima, los **cimientos** (Elementals): herramientas pequeñas que todo el mundo usa. Después, los **servicios** (ExtConfig para la tarjeta, Sysinternals para los logs). Arriba van los módulos "grandes" que hacen cosas de robot (APS, LonTune...). Y en lo más alto, **tu código**.

@dev Las dependencias van en un solo sentido: un módulo solo incluye a los de su capa o de capas inferiores. `Bootstrap` es la excepción visible: está en Elementals pero orquesta el arranque de los servicios.

```mermaid
flowchart TD
  U[Tu codigo<br/>main.cpp, autonomos, perfiles] --> APS
  U --> LT
  U --> SI
  U --> EC
  U --> EL
  subgraph R["Modulos de robot (en diseno)"]
    APS[APS<br/>posicion en la cancha]
    LT[LonTune<br/>PID y calibracion]
  end
  subgraph S["Servicios"]
    SI[Sysinternals<br/>logs]
    EC[ExtConfig<br/>MicroSD]
  end
  subgraph E["Elementals (cimientos)"]
    EL[Text · Match · Taskmgr · Objects<br/>NativeMenuManager · Bootstrap]
  end
  APS --> SI
  APS --> EC
  LT --> EC
  SI --> EC
  SI --> EL
  EC --> EL
  EL --> P[PROS 4]
  EC --> P
  SI --> P
```

## Los módulos y en qué estado están

| Módulo | Para qué sirve | Estado |
|---|---|---|
| [Elementals](../elementals/README.md) | Cimientos: texto, patrones, menús en LLEMU, arranque, gestor de tareas, índice de objetos | ✅ Listo |
| [ExtConfig](../extconfig/README.md) | Leer y escribir en la MicroSD: archivos, texto, `.cfg`, `.csv`, contador de ejecuciones | ✅ Listo |
| [Sysinternals](../sysinternals/README.md) | El diario del robot (logs) a la SD, control, vibración, terminal o memoria | ✅ Listo |
| APS | Posición absoluta del robot (tracking wheels + IMU + filtro de Kalman) | 🛠 En diseño |
| LonTune | Controlador PID fácil de usar y herramientas de calibración | 📋 Planeado |
| Unity | Unidades (`24_in`, `90_deg`) y conversiones | 📋 Planeado |
| HeliosManager | Lanzador de perfiles de control, acciones y hooks | 📋 Planeado |
| NeoCode | Extensión de VS Code: sintaxis corta para acciones, hooks y perfiles | 📋 Planeado |
| Molotov | Librería gráfica para la pantalla del Brain (menús, cancha, gráficas) | 📋 Planeado |
| RecordNReplay | Grabar lo que hace el piloto y reproducirlo como autónomo | 📋 Planeado |

> [!NOTA]
> @nov Solo los módulos marcados como **Listo** tienen documentación. Los demás aparecerán en el menú cuando tengan código.
>
> @dev La lista viva de pendientes está en `pendientes.txt`, en la raíz del repo.

## Cómo leer esta documentación

@nov Arriba a la derecha hay un interruptor con dos modos. **Principiante** explica todo con ejemplos de la vida diaria y sin dar nada por sabido. **Programador** va al grano: tipos, detalles de implementación y casos límite. Puedes cambiar cuando quieras; cada párrafo existe en las dos versiones.

@dev Los párrafos marcados `@nov` / `@dev` (y los bloques `::: nov` / `::: dev`) se muestran según el interruptor de nivel. La búsqueda recorre todas las páginas del menú.

**Por dónde seguir:**

1. [Armar un programa](programa.md): cómo se ve un proyecto con Nitrogen, de `initialize()` a un autónomo, paso a paso.
2. [Mapa del proyecto](mapa.md): dónde está cada archivo, en el código y en la MicroSD.
3. Después, el módulo que necesites. Si no sabes cuál, esta tabla te ayuda:

| Quiero… | Ve a |
|---|---|
| Guardar o leer ajustes sin recompilar | [Configs (.cfg)](../extconfig/configs.md) |
| Anotar lo que pasa en el robot | [MainLog](../sysinternals/mainlog.md) |
| Guardar datos para graficarlos después | [CSV](../extconfig/csv.md) |
| Correr algo en paralelo (y poder pararlo) | [Taskmgr](../elementals/taskmgr.md) |
| Buscar un motor o mecanismo por su nombre | [Objects](../elementals/objects.md) |
| Hacer un menú simple en el Brain | [NativeMenuManager](../elementals/native_menu_mgr.md) |
| Entender qué pasa al encender el robot | [Bootstrap](../elementals/bootstrap.md) |
| Cambiar la configuración desde la tarjeta | [.rebase](../config/rebase.md) |
