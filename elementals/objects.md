# Objects (índice de objetos)

`#include "nitrogen/elementals/objects.h"`

@nov **Objects** es como la agenda de contactos del robot. Cada objeto importante (un motor, el intake, el log, el APS...) se anota con un **nombre** y el **script** de donde viene. Después, cualquier parte del código lo puede pedir por su nombre (`Objects::get_object("intake")`) sin tener que pasarlo de función en función. Además, los objetos que heredan de `Objects::Root` pueden publicar **propiedades**: valores que se leen y cambian por nombre, como `"level"` o `"speed"`. Eso permite que el `.rebase`, LonTune o NeoCode cambien valores sin saber de qué clase es el objeto.

@dev `Objects` es un namespace con un registro global `nombre → (script, puntero, etiqueta de tipo, Root*)`, protegido por un `pros::Mutex`. No es dueño de nada: guarda direcciones. `Objects::Root` es una clase base que se registra en su constructor, se desregistra en su destructor y expone propiedades tipadas (puntero a miembro + conversión a texto).

```cpp
#include "Nitrogen.hpp"

pros::Motor intake(5);

void initialize(){
    Objects::register_object("intake", "src/main.cpp", &intake);
}

void autonomous(){
    pros::Motor* m = Objects::get_object<pros::Motor>("intake");
    if (m) m->move(127);
}
```

## Las tres formas de registrar

| Forma | Cómo se ve | Para qué |
|---|---|---|
| 1. En el constructor | `class Intake : public Objects::Root { Intake() : Root("intake", "src/main.cpp") {} };` | Clases propias que **siempre** se registran |
| 2. Con el método | `intake.register_object("intake", "src/main.cpp");` | Clases `Root` que a veces se registran y a veces no |
| 3. Desde el namespace | `Objects::register_object("intake", "src/main.cpp", &intake);` | **Cualquier cosa**: `pros::Motor`, `pros::Imu`, structs, clases propias |

@nov Primero va el **nombre** del objeto y después el **script**. El script sirve para filtrar: `Objects::list_script("main")` te da solo los objetos de `main.cpp`.

@dev El orden es `(nombre, script[, puntero])` en las tres. Si la forma 3 recibe un objeto que hereda de `Root`, delega en `register_object` del propio objeto, así que se desregistra solo igual que en las formas 1 y 2.

> [!NOTA]
> @nov Con la extensión **NeoCode** no necesitas escribir nada de esto: cualquier objeto de PROS o que herede de `Root` que declares en `src/` se registra solo, con el nombre de su variable y el script donde está. NeoCode también habilita `.intake` como atajo de `Objects::get_object("intake")` y la línea `using objects main;` (o `using objects all;`) para usar los objetos de un script como si fueran variables normales.
>
> @dev NeoCode escanea `src/` (menos `src/nitrogen/`) buscando los tres declaradores y transpila `NitroClase x(...);` a `NitroClase x(...); Objects::register_object("x", "main", &x);`. `.x` y `using objects <script|all>;` son sintaxis de NeoCode, no de C++: sin la extensión, usa `Objects::get_object<T>(...)`.

## Nombres y scripts

@nov El nombre tiene que poder usarse como una **variable de C++**: letras, números y `_`, sin empezar con un número y **sin espacios**. Esto es porque NeoCode lo convierte en `.nombre`. Si el nombre no sirve o ya lo tiene otro objeto, el registro falla y devuelve `false`.

@dev `valid_name` exige `[A-Za-z_][A-Za-z0-9_]*`. Los nombres son únicos: un segundo registro con el mismo nombre falla y el primero no se pisa.

| Nombre | ¿Sirve? |
|---|---|
| `intake`, `mainLog`, `motor_2` | Sí |
| `2motor` | No (empieza con número) |
| `mi motor`, `intake.left`, `aps-loop` | No (espacio, punto, guion) |

El script se guarda **limpio**, así que estas formas son la misma:

| Lo que escribes | Lo que se guarda |
|---|---|
| `"src/main.cpp"`, `"main.cpp"`, `"main"` | `main` |
| `"src/autos/left.cpp"`, `"src\\autos\\left.cpp"` | `autos/left` |

## Tabla de funciones

| Función | En una frase |
|---|---|
| [`register_object`](#register_object-y-unregister_object) | Anota un objeto con nombre y script |
| [`unregister_object`](#register_object-y-unregister_object) | Lo borra de la agenda |
| [`get_object`](#get_object) | Lo busca por nombre |
| [`exists`](#consultar) / [`list`](#consultar) / [`list_script`](#consultar) | Si existe, todos, los de un script |
| [`valid_name`](#utilidades) / [`script_name`](#utilidades) | Revisa un nombre / limpia un script |
| [`get_property`](#atajos-de-propiedades) / [`set_property`](#atajos-de-propiedades) | Lee / cambia una propiedad de un objeto por su nombre |
| [`Root`](#la-clase-root) | La clase padre con registro automático y propiedades |

---

### register_object y unregister_object

```cpp
template <class T> bool Objects::register_object(const std::string& name, const std::string& script, T* obj);
bool Objects::unregister_object(const std::string& name);
```

@nov `register_object` anota el objeto. `unregister_object` lo borra de la agenda (el objeto sigue existiendo, solo que ya no se puede buscar).

@dev Guardan / borran la entrada. El tipo `T` se guarda como etiqueta para que `get_object` pueda verificarlo después. `unregister_object` de un `Root` pasa por el método del objeto, para que también olvide su nombre.

**Devuelven:** `true` si funcionó; `false` si el nombre no es válido, ya estaba ocupado (al registrar) o no existía (al borrar).

```cpp
pros::Imu imu(10);
Objects::register_object("imu", "src/main.cpp", &imu);
```

> [!CUIDADO]
> @nov Objects guarda **dónde vive** el objeto, no una copia. Si registras un objeto que después desaparece (por ejemplo, una variable declarada dentro de una función), bórralo con `unregister_object` antes de que muera. Si no, quien lo busque recibe la dirección de algo que ya no existe y el robot puede colgarse. Lo más seguro es registrar **objetos globales**, que viven todo el programa. Los que heredan de `Root` se borran solos al morir.
>
> @dev El registro guarda un puntero crudo. Un objeto no-`Root` con vida más corta que el programa necesita `unregister_object` manual; si no, `get_object` devuelve un puntero colgante.

### get_object

```cpp
template <class T> T* Objects::get_object(const std::string& name);
Objects::Root* Objects::get_object(const std::string& name);
```

@nov Busca un objeto por su nombre. Entre `< >` dices de **qué tipo** es. Si el nombre no existe o el tipo no coincide, devuelve `nullptr` (un puntero vacío), así que **siempre** revisa antes de usarlo. Sin `< >` lo devuelve como `Root*`, que sirve para usar sus propiedades.

@dev La versión con plantilla compara la etiqueta de tipo con la del registro: solo devuelve el puntero si coinciden exactamente. Si el objeto se registró como `Root` (formas 1 y 2) y `T` hereda de `Root`, usa `dynamic_cast` para verificar que de verdad sea un `T`. La versión sin plantilla devuelve el `Root*`, o `nullptr` si el objeto no es `Root`.

```cpp
pros::Motor* m = Objects::get_object<pros::Motor>("intake"); // bien
pros::Imu*   i = Objects::get_object<pros::Imu>("intake");   // nullptr: intake no es un Imu

if (m) m->move(127); // siempre revisar

Objects::Root* log = Objects::get_object("mainLog");
if (log) log->set_property("level", 2);
```

> [!NOTA]
> @nov El tipo tiene que ser **el mismo** con el que se registró. Si registraste un `pros::Motor`, pídelo como `pros::Motor`, no como `pros::v5::Motor` ni como una clase padre.
>
> @dev Para objetos no-`Root` no hay herencia: la etiqueta es de `T` exacto. Registra y pide con el mismo tipo.

### Consultar

```cpp
bool Objects::exists(const std::string& name);
std::vector<Objects::Info> Objects::list();
std::vector<Objects::Info> Objects::list_script(const std::string& script);
```

@nov Para preguntar si un nombre está ocupado y para listar los objetos, todos o solo los de un script.

@dev `list_script` limpia el argumento con `script_name`, así que acepta `"main"` o `"src/main.cpp"`.

| Campo de `Info` | Qué es |
|---|---|
| `name` | El nombre |
| `script` | El script, limpio |
| `root` | `true` si hereda de `Root` (tiene propiedades) |

```cpp
for (const Objects::Info& o : Objects::list_script("main")){
    printf("%s (%s)%s\n", o.name.c_str(), o.script.c_str(), o.root ? " [root]" : "");
}
```

### Utilidades

```cpp
bool Objects::valid_name(const std::string& name);
std::string Objects::script_name(const std::string& path);
```

@nov `valid_name` te dice si un nombre se puede usar. `script_name` limpia un script igual que lo hace el registro (`"src/autos/left.cpp"` → `"autos/left"`).

@dev `script_name` cambia `\` por `/`, quita `./` y `src/` del inicio, y la extensión del último tramo.

---

## La clase Root

@nov `Root` es la **clase padre** para tus clases. Si tu clase hereda de ella, gana tres cosas: se anota sola en Objects al construirse, se borra sola al destruirse y puede publicar **propiedades**.

@dev Clase base polimórfica (destructor virtual), no copiable ni movible: el registro guarda su dirección y sus propiedades apuntan a sus propios miembros.

```cpp
class Intake : public Objects::Root {
    private:
        pros::Motor _motor;
        int _speed = 100;
        bool _invert = false;
    public:
        Intake(int port) : Root("intake", "src/main.cpp"), _motor(port) {
            add_property("speed", &_speed);
            add_property("invert", &_invert, [this](){ _motor.set_reversed(_invert); }); // se aplica al cambiar
        }
        void run(){ _motor.move(_speed); }
};

Intake intake(5);
```

| Miembro | Qué hace |
|---|---|
| `Root()` | Constructor sin registrar |
| `Root(name, script)` | Constructor que se registra (forma 1) |
| `register_object(name, script)` | Se registra después (forma 2). `false` si ya estaba registrado o el nombre no sirve |
| `unregister_object()` | Se borra de la agenda (el destructor lo hace solo) |
| `object_name()` / `object_script()` | Su nombre y script (`""` si no está registrado) |
| `add_property(name, &miembro, on_change)` | *(protegido)* Publica un miembro como propiedad |
| `has_property(name)` / `list_properties()` | Si existe / los nombres de todas |
| `get_property(name)` | El valor como texto |
| `get_property<T>(name)` | El valor como `T` |
| `set_property(name, valor)` | Cambia el valor |

> [!IMPORTANT]
> @nov Las clases que heredan de `Root` **no se pueden copiar**. `Intake b = a;` no compila. Esto es a propósito: una copia apuntaría a las propiedades del original y tendría el mismo nombre. Pásalas por referencia (`Intake&`) o por puntero.
>
> @dev Copia y asignación están borradas (y con eso también el movimiento implícito). `Intake x = Intake(5);` sí compila desde C++17 (elisión garantizada).

### Propiedades

```cpp
template <class T> bool add_property(const std::string& name, T* member, std::function<void()> on_change = {});
```

@nov En el constructor de tu clase, le dices a `Root` qué variables tuyas se pueden leer y cambiar desde afuera, y con qué nombre. Opcionalmente le das una función `on_change` que se ejecuta **cada vez que alguien cambia el valor**: sirve para aplicar el cambio (por ejemplo, avisarle al motor).

@dev Guarda el puntero al miembro, la etiqueta de `T`, y dos lambdas de conversión a texto y desde texto. Falla si el nombre está vacío, el puntero es nulo o la propiedad ya existe.

Tipos que se pueden leer y escribir **también como texto** (para el `.rebase` y NeoCode):

| Tipo | Como texto |
|---|---|
| `int`, `long`, `uint8_t`... | `"42"` |
| `double`, `float` | `"1.5"` |
| `bool` | `"true"` / `"false"` (también `"1"` / `"0"`) |
| `enum` | Su número: `"2"` |
| `std::string` | Tal cual |

@nov Puedes publicar miembros de otros tipos (structs, vectores...), pero esos solo se leen y escriben con su tipo exacto: como texto devuelven `""` y no aceptan cambios.

@dev Otros tipos funcionan con `get_property<T>` / `set_property` del tipo exacto. `to_text` devuelve `""` y `from_text` devuelve `false`.

### get_property y set_property

```cpp
std::string get_property(const std::string& name) const;
template <class T> T get_property(const std::string& name) const;
template <class T> bool set_property(const std::string& name, T value);
```

@nov `get_property("nombre")` te da el valor **como texto**. `get_property<T>("nombre")` te lo da como el tipo que pidas. `set_property("nombre", valor)` lo cambia, y acepta el valor con su tipo, con otro tipo numérico o como texto.

@dev Si el tipo coincide con el del miembro, la lectura o escritura es directa. Si no: el texto (`const char*`, `std::string`) pasa por `from_text`; los números y enums de otro tipo se convierten pasando por texto. `on_change` se llama solo si el cambio funcionó.

| Llamada | Qué pasa (si `level` es un `enum Level`) |
|---|---|
| `set_property("level", Level::CRITIC)` | Directo, mismo tipo |
| `set_property("level", 3)` | El `int` 3 se convierte a `Level` |
| `set_property("level", "3")` | El texto `"3"` se convierte a `Level` |
| `set_property("level", "CRITIC")` | **Falla**: el texto de un enum es su número |
| `set_property("nada", 1)` | **Falla**: no existe |

**Devuelve:** `set_property` devuelve `true` si cambió el valor. `get_property` devuelve `""` (texto) o `T{}` (0, `false`, vacío) si la propiedad no existe o el valor no se puede convertir.

```cpp
intake.set_property("speed", 80);        // int, directo
intake.set_property("speed", "60");      // desde texto (asi lo usaria el .rebase)
intake.set_property("invert", true);     // y se llama on_change -> set_reversed
int s = intake.get_property<int>("speed");
std::string t = intake.get_property("speed"); // "60"
```

> [!CUIDADO]
> @nov Si dos tareas cambian la misma propiedad al mismo tiempo, o una la lee mientras otra la cambia, el valor puede salir mezclado. Las propiedades están pensadas para configurarse en `initialize` o desde el menú, no para cambiarse cada 10 ms desde varias tareas.
>
> @dev El registro tiene mutex; las propiedades de cada objeto no. Si un miembro se escribe desde varias tareas, sincronízalo en la propia clase (por ejemplo, con un mutex en `on_change` y en sus lectores).

### Atajos de propiedades

```cpp
std::string Objects::get_property(const std::string& object, const std::string& property);
template <class T> T Objects::get_property(const std::string& object, const std::string& property);
template <class T> bool Objects::set_property(const std::string& object, const std::string& property, T value);
```

@nov Lo mismo, pero sin buscar el objeto a mano. Si el objeto no existe, no se cuelga: devuelve vacío o `false`.

@dev Equivalen a `get_object(object)->get_property(...)` con revisión de `nullptr`.

```cpp
Objects::set_property("mainLog", "level", 3);
std::string v = Objects::get_property("intake", "speed");
```

## Recetas

**Cambiar valores desde el `.rebase`** (cuando se conecte con el bootstrap):

```cpp
// .rebase:  objects.intake.speed = 60
Objects::set_property("intake", "speed", ExtConfig::Configs::get(rebaseConfigs, "objects.intake.speed", ""));
```

**Listar todo con sus propiedades (para depurar):**

```cpp
for (const Objects::Info& o : Objects::list()){
    printf("%s (%s)\n", o.name.c_str(), o.script.c_str());
    Objects::Root* r = Objects::get_object(o.name);
    if (!r) continue;
    for (const std::string& p : r->list_properties())
        printf("   .%s = %s\n", p.c_str(), r->get_property(p).c_str());
}
```
