# NativeMenuManager

`#include "nitrogen/elementals/native_menu_mgr.hpp"`

@nov El **Native Menu Manager** crea **menús en la pantalla del Brain** que se manejan con tres botones, como el menú de una consola vieja o de un reloj digital: uno para subir, otro para bajar y otro para elegir. Sirve para cosas como elegir qué autónomo va a hacer el robot, o activar y desactivar opciones antes de un partido.

@dev `NativeMenuManager` es una clase estática que dibuja menús de texto sobre **LLEMU** y los maneja con sus tres botones. Está pensada como respaldo cuando Molotov (los menús gráficos) no está disponible: modo binary, sin MicroSD o con recursos insuficientes.

@nov **¿Qué es LLEMU?** Es la pantalla de texto que PROS (el sistema de programación del robot) ofrece en el Brain. Funciona como una pantallita de calculadora: 8 renglones de texto y tres botones táctiles en la parte de abajo (izquierda, centro y derecha). Es sencilla y casi nunca falla, por eso se usa como plan B cuando los menús bonitos no pueden funcionar.

@dev LLEMU es el emulador LCD de PROS: 8 líneas de texto y 3 botones (`btn0`, `btn1`, `btn2`). El manager usa las líneas 0–6 para el contenido y la 7 para la leyenda de botones; recorta cada línea a 40 caracteres.

@nov Si un texto (título, mensaje, renglón de lista...) trae un `\n`, el menú salta al renglón siguiente en vez de mostrar el símbolo.

@dev `render` separa cada texto por `\n` en filas antes de llamar a `lcd::set_text`; lo que pase de 7 filas se corta. En un `MenuList` el scroll cuenta ítems y no filas, así que un `\n` dentro de un ítem puede tapar los de abajo.

## Los tres botones

| Botón | Qué hace |
|---|---|
| Izquierda (`Prev`) | Sube el cursor (el `>`) |
| Centro (`Enter`) | Elige la opción donde está el cursor |
| Derecha (`Next`) | Baja el cursor |

@nov Si llegas al final de la lista y sigues bajando, el cursor da la vuelta y aparece arriba.

@dev El cursor es circular. En una lista se salta los ítems no seleccionables (`Text` y `Blank`).

## Tres tipos de menú

@nov Hay tres "plantillas" para elegir según lo que necesites:

@dev Hay tres plantillas, que se muestran con las tres sobrecargas de `show`:

| Plantilla | Cuándo usarla |
|---|---|
| [`MenuList`](#menulist) | Una lista de renglones: textos, botones, interruptores y casillas. Sirve para configurar cosas |
| [`Pages`](#pages) | Una colección de "páginas" con título y descripción. Sirve para elegir entre opciones que necesitan explicación, como una lista de autónomos |
| [`Dialog`](#dialog) | Un aviso tipo "Warning": título, mensaje y unos cuantos botones. Sirve para confirmar o avisar algo |

### Cómo se ve un MenuList

```
> [ Iniciar autonomo ]
  [X] Usar vision
  - Alianza: Roja -
  " Listo para competir "

---   Prev / Enter / Next   ---
```

| En pantalla | Tipo | Qué hace |
|---|---|---|
| `" texto "` | Texto | Solo informa; no se puede seleccionar |
| `[ texto ]` | Acción | Al elegirla, el menú termina |
| `[X] texto` / `[ ] texto` | Interruptor sí/no (`Toggle`) | Al elegirla, cambia entre activado y desactivado |
| `- texto: opción -` | Selector (`Switch`) | Al elegirla, pasa a la siguiente opción de la lista |
| (renglón vacío) | Espacio | Separa visualmente; no se puede seleccionar |

El `>` marca dónde está el cursor.

### Cómo se ve una página (Pages)

```
[ Autonomo ]
Derecha

Empieza en la esquina
Toma 2 pines
Tiempo: 12 s

Prev / Enter / Next  (1/3)
```

Arriba va una etiqueta (`meta`), luego el título, luego tres renglones de descripción, y abajo el número de página.

### Cómo se ve un Dialog

```
[ Warning ]
Bateria baja
Continuar?


  Si      > No <

---   Prev / Enter / Next   ---
```

Arriba va el título, luego hasta 5 renglones de mensaje, y en el renglón 6 los botones en fila. El botón elegido va entre `>` y `<`.

## Cómo se usa

@nov El menú funciona en **tres pasos**: (1) lo muestras, (2) esperas a que el usuario elija, (3) lees qué eligió.

@dev El flujo es asíncrono respecto del llamador: `show` retorna al instante, el menú se maneja en los callbacks de los botones, y el resultado se consulta con `wait_menu_response` y `get_last_menu_response`.

```mermaid
sequenceDiagram
  participant P as Tu programa
  participant M as NativeMenuManager
  participant L as LLEMU (botones)
  P->>M: show(menú)
  M->>L: dibuja el menú
  M-->>P: (vuelve de inmediato)
  P->>M: wait_menu_response()
  loop hasta elegir una acción
    L->>M: botón Prev / Next / Enter
    M->>L: redibuja
  end
  M-->>P: (termina la espera)
  P->>M: get_last_menu_response()
  M-->>P: Response (qué se eligió)
```

### Ejemplo: elegir antes del partido

```cpp
using NMM = NativeMenuManager;

void initialize() {
    NMM::show(NMM::MenuList{{
        NMM::Item::text_item("Configuracion"),
        NMM::Item::blank_item(),
        NMM::Item::switch_item("Alianza", {"Roja", "Azul"}),
        NMM::Item::toggle_item("Usar vision", true),
        NMM::Item::action_item("Iniciar"),
    }});

    NMM::wait_menu_response();                        // espera a que elijan "Iniciar"
    NMM::Response r = NMM::get_last_menu_response();  // lee las elecciones

    bool esAzul = r.items[2].index == 1;  // el selector quedó en la opción 1 ("Azul")
    bool vision = r.items[3].value;       // el interruptor quedó activado o no
}
```

@nov En este ejemplo, la persona mueve el cursor con los botones, cambia la alianza y la visión, y al final elige **Iniciar**. Entonces el programa continúa y lee lo que quedó marcado.

@dev Los `Toggle` y `Switch` se modifican en el propio menú; solo la **acción** (o la selección de una página) cierra el menú. Por eso el estado de toggles y switches se lee desde `Response::items`, y el índice de la acción elegida desde `Response::selected`.

> [!NOTA]
> @nov Si usas un menú dentro de `initialize()`, el robot no seguirá con el resto del programa hasta que alguien elija una acción. Es lo esperado, pero asegúrate de que alguien pueda pulsar los botones.
>
> @dev Llamar `wait_menu_response()` bloquea el hilo llamador (polling cada 20 ms). Dentro de `initialize()` bloquea el arranque de PROS hasta que haya respuesta.

---

## Referencia

### ItemType

```cpp
enum class NativeMenuManager::ItemType { Text, Action, Switch, Toggle, Blank };
```

@nov Los cinco tipos de renglón que puede tener un `MenuList`: texto, acción, selector, interruptor sí/no y espacio en blanco (ver la tabla de arriba).

@dev Tipo de cada `Item`. `Text` y `Blank` no son seleccionables (el cursor los salta).

### Item

```cpp
struct NativeMenuManager::Item {
    ItemType type = ItemType::Blank;
    std::string text;
    std::vector<std::string> options;
    int index = 0;
    bool value = false;
};
```

@nov Un **renglón** del menú. No se suele llenar a mano: se usan las funciones de abajo, que ya lo arman bien.

@dev Un ítem del menú. Se construye con las fábricas estáticas. Los campos relevantes dependen del tipo:

| Campo | Se usa en | Qué es |
|---|---|---|
| `type` | todos | El tipo de renglón |
| `text` | todos menos `Blank` | El texto que se muestra |
| `options` | `Switch` | La lista de opciones del selector |
| `index` | `Switch` | La opción elegida (empieza en 0) |
| `value` | `Toggle` | `true` si está activado |

#### text_item

```cpp
static Item Item::text_item(std::string t);
```

@nov Crea un renglón de **texto** informativo. No se puede seleccionar.

@dev Ítem `Text`: solo informa.

#### action_item

```cpp
static Item Item::action_item(std::string t);
```

@nov Crea un **botón**. Al elegirlo, el menú termina y `Response::selected` dice cuál fue.

@dev Ítem `Action`: al pulsar Enter sobre él, el menú finaliza y `selected` es su posición en la lista.

#### blank_item

```cpp
static Item Item::blank_item();
```

@nov Crea un **renglón vacío**, para separar visualmente las partes del menú.

@dev Ítem `Blank`: línea vacía no seleccionable.

#### toggle_item

```cpp
static Item Item::toggle_item(std::string t, bool v);
```

@nov Crea un **interruptor sí/no**. `v` es cómo empieza: `true` activado (`[X]`), `false` desactivado (`[ ]`). Cada vez que se elige, cambia.

@dev Ítem `Toggle` con valor inicial `v`. Cada Enter invierte `value`.

#### switch_item

```cpp
static Item Item::switch_item(std::string t, std::vector<std::string> o, int idx = 0);
```

@nov Crea un **selector** con varias opciones (`o`). Cada vez que se elige, pasa a la siguiente y, al llegar a la última, vuelve a la primera. `idx` indica con cuál empieza (0 es la primera).

@dev Ítem `Switch`: cada Enter hace `index = (index + 1) % options.size()`. Si `options` está vacío, no cambia y se muestra sin valor.

### MenuList

```cpp
struct NativeMenuManager::MenuList { std::vector<Item> items; };
```

@nov La plantilla de **lista**: simplemente una lista de renglones (`Item`) en el orden en que aparecerán.

@dev Plantilla de lista. Muestra hasta 7 ítems a la vez y hace scroll para seguir al cursor.

### Page

```cpp
struct NativeMenuManager::Page { std::string meta, title; std::array<std::string, 3> desc; };
```

@nov Una **página** de la plantilla `Pages`: `meta` es una etiqueta pequeña arriba, `title` es el título y `desc` son tres renglones de descripción.

@dev Una página: `meta` se muestra como `[ meta ]` en la línea 0, `title` en la 1 y `desc[0..2]` en las líneas 3–5.

### Pages

```cpp
struct NativeMenuManager::Pages { std::vector<Page> pages; };
```

@nov La plantilla de **páginas**: una lista de `Page`. Con los botones laterales cambias de página y con el del centro eliges la que estás viendo.

```cpp
NMM::show(NMM::Pages{{
    {"Autonomo", "Derecha",   {"Empieza en la esquina", "Toma 2 pines", "Tiempo: 12 s"}},
    {"Autonomo", "Izquierda", {"Empieza en el centro", "Toma 1 pin", "Tiempo: 8 s"}},
}});
NMM::wait_menu_response();
int elegida = NMM::get_last_menu_response().selected; // 0 = Derecha, 1 = Izquierda
```

@dev En `Pages`, Enter siempre finaliza el menú con `selected` igual al índice de la página mostrada. `Response::items` queda vacío.

### Dialog

```cpp
struct NativeMenuManager::Dialog { std::string title, content; std::vector<std::string> buttons; };
```

@nov La plantilla de **aviso**: un título, un mensaje y los textos de los botones. Con los botones laterales cambias de botón y con el del centro eliges. El mensaje puede tener varios renglones separando con `\n` (máximo 5).

```cpp
NMM::show(NMM::Dialog{"Warning", "Bateria baja\nContinuar?", {"Si", "No"}});
NMM::wait_menu_response();
std::string r = NMM::get_last_menu_response().text; // "Si" o "No"
```

@dev Enter finaliza el menú con `selected` igual al índice del botón y `text` con su texto. `Response::items` queda vacío. No hay salto de línea automático: el mensaje y la fila de botones se recortan a 40 caracteres. Sin botones, termina al instante con `selected = -1`.

### Response

```cpp
struct NativeMenuManager::Response {
    int selected = -1;
    std::string text;
    std::vector<Item> items;
};
```

@nov La **respuesta** del menú: lo que el usuario eligió.

@dev Resultado del último menú.

| Campo | Qué es |
|---|---|
| `selected` | Posición (empezando en 0) de la acción, página o botón elegido. Vale **-1** si el menú no tuvo nada que elegir (lista sin botones, `Pages` sin páginas o `Dialog` sin botones), si fue [abortado](#abort_menu) o si todavía no se ha mostrado ninguno |
| `text` | En un `Dialog`, el texto del botón elegido. Vacío en los demás menús o si se abortó |
| `items` | En un `MenuList`, una copia de todos los renglones con sus valores finales (en qué quedó cada interruptor y cada selector). En `Pages` está vacío |

### show

```cpp
static void NativeMenuManager::show(MenuList menu);
static void NativeMenuManager::show(Pages menu);
static void NativeMenuManager::show(Dialog menu);
```

@nov **Muestra** el menú en la pantalla y regresa **de inmediato**, sin esperar a que el usuario elija nada. Para esperar, usa [`wait_menu_response`](#wait_menu_response). La primera vez que se usa, enciende la pantalla de LLEMU si estaba apagada.

@dev Instala el menú, resetea el cursor y lo dibuja; no bloquea. En la primera llamada inicializa LLEMU (si hace falta) y registra los callbacks de los tres botones. Si el menú no tiene nada seleccionable, termina al instante con `selected = -1`.

> [!CUIDADO]
> @nov Si llamas a `show` mientras otro menú sigue abierto, el menú nuevo **reemplaza** al anterior. Y como el administrador toma control de los tres botones de la pantalla, cualquier otra cosa que hubieras programado para esos botones deja de funcionar.
>
> @dev `show` pisa el menú activo sin avisar, y `register_btn0/1/2_cb` sobrescribe cualquier callback de LLEMU que hubiera registrado tu código.

### abort_menu

```cpp
static void NativeMenuManager::abort_menu();
```

@nov **Cierra el menú abierto** sin que nadie elija nada, por ejemplo si pasó mucho tiempo o el robot ya arrancó. Quien estaba esperando con [`wait_menu_response`](#wait_menu_response) continúa, y la respuesta trae `selected = -1`. Si no hay ningún menú abierto, no hace nada.

@dev Toma el mutex y, si `busy`, finaliza con `selected = -1` (y `text` vacío), lo que libera a `wait_menu_response`. Es seguro llamarla desde otra tarea. Funciona con cualquier plantilla. No borra la pantalla: el último dibujo se queda hasta el siguiente `show`.

```cpp
NMM::show(NMM::Dialog{"Warning", "Elige rapido", {"Si", "No"}});
pros::delay(5000);
NMM::abort_menu(); // si nadie eligió, se cierra
```

### shutdown

```cpp
static void NativeMenuManager::shutdown();
```

@nov **Apaga el Native Menu Manager** y también la pantalla de texto (LLEMU). Si había un menú abierto, se cierra como en [`abort_menu`](#abort_menu). Si después llamas a `show`, todo se vuelve a encender solo.

@dev Si `busy`, finaliza con `selected = -1`; luego llama `pros::lcd::shutdown()` (solo si estaba inicializado) y pone `inited = false` para que el siguiente `show` reinicialice LLEMU y vuelva a registrar los callbacks. Útil para liberar LLEMU o devolver los botones a otro código.

### is_menu_busy

```cpp
static bool NativeMenuManager::is_menu_busy();
```

@nov Responde: "¿hay un menú abierto esperando que alguien elija?".

@dev Lee el flag `busy` (volatile). Útil para hacer polling propio sin bloquear.

@nov **Devuelve:** `true` si el menú sigue abierto, `false` si ya terminó.

@dev **Devuelve:** `true` mientras el menú está activo.

```cpp
while (NMM::is_menu_busy()) {
    pros::delay(20); // aquí podrías hacer otras cosas mientras esperas
}
```

### wait_menu_response

```cpp
static void NativeMenuManager::wait_menu_response();
```

@nov **Pausa tu programa** hasta que el usuario termine de elegir. Mientras tanto, el menú sigue funcionando con los botones. Cuando elija una acción, el programa continúa.

@dev Bucle `while (busy) pros::delay(20)`. Bloquea el hilo llamador, no la tarea de los botones.

### get_last_menu_response

```cpp
static Response NativeMenuManager::get_last_menu_response();
```

@nov Entrega la [`Response`](#response) del **último menú** que terminó: qué se eligió y cómo quedó cada interruptor y selector.

@dev Devuelve una copia (bajo mutex) del último `Response`. Llámala después de `wait_menu_response` (o cuando `is_menu_busy()` sea `false`); durante un menú abierto, el resultado es el del menú anterior (o el valor inicial si no hubo ninguno).
