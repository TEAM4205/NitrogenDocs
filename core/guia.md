# Guía del core

Este es el motor de la documentación de Nitrogen. Cada página es un archivo `.md` y no hay nada que compilar.

## Abrir la documentación

Desde la raíz del repo:

```bash
python -m http.server 8000 -d documentation
```

Luego abre <http://localhost:8000/core/>.

> [!IMPORTANT]
> Abrir `index.html` con doble clic **no funciona**: el navegador bloquea la lectura de los `.md` con `file://`. Siempre usa el servidor.

## Agregar una página

1. Crea el `.md` donde quieras dentro de `documentation/`, por ejemplo `documentation/odometria/01-intro.md`.
2. Agrégalo al menú en `core/nav.json` (las rutas son relativas a `documentation/`):

```json
[
  { "seccion": "Core", "paginas": { "Guía del core": "core/guia.md" } },
  { "seccion": "Odometría", "paginas": {
      "Introducción": "odometria/01-intro.md",
      "Calibración": "odometria/02-calibracion.md"
  } }
]
```

La primera página del primer bloque es la portada. Una página que no está en el menú igual se puede abrir con su enlace.

**Enlaces entre páginas:** usa rutas relativas normales, `[ver calibración](02-calibracion.md)` o `[ver sección](02-calibracion.md#pid)`. Las imágenes también son relativas al `.md`.

## Markdown

Todo lo de GitHub: **negrita**, *cursiva*, ~~tachado~~, `código`, [enlaces](https://www.vexrobotics.com), listas, tablas, imágenes y bloques de código con colores.

| Sensor | Puerto | Unidad |
|---|---|---|
| IMU | 10 | grados |
| Rotation | 4 | centigrados |

- [x] Lista de tareas
- [ ] Pendiente

```cpp
double degreesToInches(double centi, double diam) {
    return (centi / 100.0) * (M_PI * diam) / 360.0;
}
```

### Avisos

```md
> [!NOTA]
> Texto del aviso.
```

> [!NOTA]
> Información extra.

> [!CONSEJO]
> Una forma más fácil de hacerlo.

> [!IMPORTANTE]
> Algo que no hay que saltarse.

> [!CUIDADO]
> Puede romper algo.

> [!PELIGRO]
> Puede dañar el robot o a alguien.

También sirven los nombres de GitHub: `NOTE`, `TIP`, `IMPORTANT`, `WARNING`, `CAUTION`.

## Dos niveles de explicación

Arriba a la derecha hay un interruptor **Principiante / Programador** (el navegador recuerda cuál elegiste). Cada párrafo puede tener dos versiones y solo se ve la del nivel elegido.

Para un párrafo o un ítem de lista, empieza con `@nov` (principiante) o `@dev` (programador). Lo normal es escribir las dos versiones una tras otra:

```md
@nov Un *header* es la lista de lo que puedes usar, como el índice de un libro.

@dev Declaraciones de la interfaz pública; la implementación va en el `.cpp`.
```

Un párrafo **sin** marca se ve siempre, en los dos niveles.

Para bloques enteros (tablas, código, listas largas, un aviso completo) usa `::: nov` o `::: dev` y ciérralo con `:::`:

```md
::: nov
| Palabra | Significa |
|---|---|
| Brain | El cerebro del robot |
:::
```

Dentro de los avisos también funciona:

```md
> [!NOTA]
> @nov Texto sencillo.
>
> @dev Texto técnico.
```

> [!CONSEJO]
> @nov Si una explicación sirve igual para todos, no le pongas marca. Solo duplica lo que de verdad cambia entre quien empieza de cero y quien ya programa.
>
> @dev Duplica solo lo que cambia con el nivel. Lo que es igual para todos (tablas de referencia, código) va sin marca.

El buscador de la barra lateral busca en las dos versiones.

## Diagramas

Bloque `mermaid` (diagramas de flujo, secuencia, estados, clases, gantt...). Referencia: <https://mermaid.js.org/intro/>.

````md
```mermaid
flowchart LR
  ...
```
````

```mermaid
flowchart LR
  A[initialize] --> B{¿Modo?}
  B -- Autónomo --> C[autonomous]
  B -- Manual --> D[opcontrol]
  C --> D
```

```mermaid
sequenceDiagram
  participant IMU
  participant Odom as Odometría
  participant PID
  loop cada 10 ms
    IMU->>Odom: heading
    Odom->>PID: x, y, h
    PID-->>Odom: potencia a motores
  end
```

## Widgets (simuladores)

Un widget es un bloque de código cuyo lenguaje empieza con `@`. Lo de adentro es su configuración (JSON o texto):

````md
```@field
{ "robot": { "x": -48, "y": -48, "h": 0 } }
```
````

### `@field` — campo VEX y pruebas de autónomo

Campo de 144×144 in con origen al centro, **X a la derecha, Y hacia arriba, heading horario con 0 = +Y** (igual que `geo.cpp`). Edita el guion y dale ▶. Clic en el campo agrega un `ir x y`.

```@field
{
  "robot": { "x": -60, "y": -36, "h": 90, "color": "rojo" },
  "vel": 50,
  "giro": 270,
  "auton": [
    "ir -36 -36",
    "apuntar 45",
    "avanzar 10     // los comentarios van con //",
    "esperar 500",
    "ir_atras -60 -36"
  ]
}
```

La pista por defecto es **Override 2026-27** ([`campos/override.json`](widgets/campos/override.json)). Los goals, pines del midfield, toggles, loaders y las 20 posiciones iniciales de pins/cups salen de las coordenadas oficiales de [VEX VR Override](https://api.vex.com/vr/home/playgrounds/v5rc_override.html). Las medidas salen del [manual](https://manuals.vex.com/v5/override/v2.1/game/). Rojo a la izquierda y azul a la derecha.

> [!NOTA]
> Hay cosas aproximadas: el tamaño de los goals y de los loaders, la forma exacta de la cinta (línea de autónomo y midfield) y los loaders azules, que se ubicaron por simetría. Los marcadores grises son posiciones iniciales de pin o cup, sin distinguir cuál es cuál. Cuando tengamos el Apéndice A del manual, se corrige solo en ese JSON.

| Clave | Qué es |
|---|---|
| `robot` | `x`, `y`, `h` iniciales; `ancho`, `largo` en pulgadas; `color` |
| `vel`, `giro` | velocidad en in/s y en °/s (constantes, sin aceleración) |
| `auton` | texto o lista de líneas: `avanzar d`, `girar g` (relativo), `apuntar h` (absoluto), `ir x y`, `ir_atras x y`, `esperar ms` |
| `elementos` | se dibujan encima de la pista: círculo `{x,y,r}` (con `color2` es un pin de dos colores), polígono regular `{x,y,r,lados}`, rectángulo `{x,y,w,h}`, línea `{x,y,x2,y2,grosor}`, polígono `{puntos:[[x,y],...], contorno}`, texto `{x,y,texto,tam}`; todos con `color` |
| `campo` | pista base de `core/widgets/campos/<nombre>.json`. Por defecto `"override"`; `false` = campo vacío |

### `@cpp` — C++ en el navegador

Intérprete de C++ básico (iostream, cmath, funciones, arrays, structs). No corre PROS: sirve para enseñar lógica, no para probar el robot.

```@cpp
#include <iostream>
using namespace std;

int main() {
    double kP = 0.5, meta = 24, pos = 0;
    for (int i = 0; i < 8; i++) {
        pos += kP * (meta - pos);
        cout << "ciclo " << i << ": pos = " << pos << endl;
    }
    return 0;
}
```

Como JSON también acepta `{ "codigo": "...", "entrada": "texto para cin" }`.

### `@lab` — simulación propia en JS

Para cualquier simulación rápida sin crear un archivo: escribe JS dentro del bloque. Recibe `lab` con `lab.ctx` (canvas de 640×320), `lab.slider(nombre, min, max, valor, paso)`, `lab.loop((dt, t) => ...)` (para cuando devuelve `false`), `lab.texto(str)` y `lab.color(token)`. Mover un slider reinicia la simulación.

Ejemplo: un PD llevando el robot a 100 in.

```@lab
const kP = lab.slider('kP', 0, 3, 0.8, 0.05);
const kD = lab.slider('kD', 0, 0.5, 0.05, 0.01);
const meta = 100;
let x = 0, v = 0, errPrev = meta;
const px = t => t / 4 * lab.w, py = x => lab.h - 20 - x * (lab.h - 40) / 150;
const { ctx } = lab;

ctx.strokeStyle = lab.color('muted');
ctx.setLineDash([6, 6]);
ctx.beginPath(); ctx.moveTo(0, py(meta)); ctx.lineTo(lab.w, py(meta)); ctx.stroke();
ctx.setLineDash([]);
ctx.strokeStyle = lab.color('accent');
ctx.lineWidth = 2;
ctx.beginPath(); ctx.moveTo(px(0), py(0));

lab.loop((dt, t) => {
  const err = meta - x;
  const u = Math.max(-100, Math.min(100, kP * err + kD * (err - errPrev) / dt));
  errPrev = err;
  v += (u - v) * 5 * dt;   // el motor tarda en llegar a la velocidad pedida
  x += v * dt;
  ctx.lineTo(px(t), py(x)); ctx.stroke();
  if (t > 4) { lab.texto(`Final: ${x.toFixed(1)} in (error ${(meta - x).toFixed(1)} in)`); return false; }
});
```

### `@circuit` — circuitos

Simulador de Falstad. Arma el circuito en <https://www.falstad.com/circuit/>, exporta con *File → Export As → Text* y pega el texto en el bloque. Opcional: `{ "texto": "...", "alto": 420 }`.

```@circuit
$ 1 0.000005 10.20027730826997 50 5 50 5e-11
v 112 368 112 48 0 0 40 5 0 0 0.5
r 112 48 400 48 0 1000
r 400 48 400 368 0 2000
w 400 368 112 368 0
```

### `@embed` — cualquier simulador web

Incrusta una página `https://` (Wokwi, Desmos, GeoGebra, YouTube...): pon la URL, o `{ "url": "...", "alto": 400 }`.

```@embed
{ "url": "https://www.desmos.com/calculator", "alto": 360 }
```

## Crear un widget nuevo

1. Crea `core/widgets/<nombre>.js`.
2. Llama a `Nitro.widget('<nombre>', fn)`.
3. Úsalo en cualquier `.md` con un bloque `@<nombre>`. Se carga solo la primera vez que aparece; no hay que registrarlo en ningún lado.

```js
// core/widgets/hola.js  ->  se usa con ```@hola
Nitro.widget('hola', (el, cfg, raw) => {
  // el: div donde dibujar · cfg: el JSON del bloque (o el texto si no es JSON) · raw: el texto tal cual
  el.append(Nitro.el('button', { class: 'w-btn main', onclick: () => alert(cfg.mensaje) }, 'Saludar'));
});
```

Si la función lanza un error, se muestra en rojo en lugar del widget. Puede ser `async`.

**Ayudas disponibles**

| Ayuda | Para qué |
|---|---|
| `Nitro.el(tag, attrs, ...hijos)` | crear elementos (`on*` son eventos) |
| `Nitro.editor(codigo, filas)` | textarea de código (Tab = 4 espacios) |
| `Nitro.script(url)` | cargar una librería una sola vez |
| `Nitro.color('accent')` | color del tema actual (`fg`, `muted`, `line`, `soft`, `accent`, `field`, `peligro`...) |
| `Nitro.dark()` | `true` en modo oscuro |
| `Nitro.core` | URL de la carpeta `core/` (para leer JSON propios) |
| `Nitro.widgets.otro` | reutilizar otro widget ya cargado |

**Clases CSS listas:** `w-btn` (y `w-btn main`), `w-row`, `w-code`, `w-out`, `w-info`, `w-error`, `embed`.

## Archivos del core

| Archivo | Qué hace |
|---|---|
| `core/index.html` | la página; no hay que tocarla |
| `core/core.js` | Markdown, menú, buscador, niveles de explicación, índice, avisos, diagramas y carga de widgets |
| `core/core.css` | estilos y colores (parecido a Read the Docs; modo claro y oscuro automático) |
| `core/nav.json` | el menú |
| `core/widgets/*.js` | un archivo por widget |
| `core/widgets/campos/*.json` | presets de campo para `@field` |
