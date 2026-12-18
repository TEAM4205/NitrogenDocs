# .runid

`/usd/.runid` (raíz de la MicroSD)

@nov El **`.runid`** es el archivo donde el robot guarda su **contador de encendidos**: un número que sube en 1 cada vez que arranca el programa. Sirve para que cada ejecución tenga su propio número, y así sus archivos (por ejemplo, el log `logs/log_7.log`) no se mezclen con los de otras pruebas. El Brain no tiene fecha ni hora real, por eso se usa este contador.

@dev Archivo binario mantenido por [`ExtConfig::RunId`](../extconfig/runid.md). Contiene un `int` crudo (`sizeof(int)` = **4 bytes**), no texto. Lo leen `get()` y lo escriben `reset()` y `next()`.

> [!CUIDADO]
> @nov **No es un archivo de texto**: si lo abres en el Bloc de notas verás símbolos raros en vez de un número. Es normal. **No lo edites a mano**; para cambiar el número usa `RunId::reset(n)` en el código, o borra el archivo para empezar de cero.
>
> @dev Si el archivo no mide exactamente 4 bytes (se corrompió, o lo guardaron como texto), `get()` lo trata como inexistente y la cuenta se reinicia.

## Formato

| Detalle | Valor |
|---|---|
| Nombre | `.runid` (con el punto inicial, sin extensión) |
| Ubicación | La raíz de la MicroSD |
| Tamaño | 4 bytes |
| Contenido | Un entero de 32 bits, en el orden de bytes del Brain (little-endian) |

Ejemplo: el número `7` se guarda como los bytes `07 00 00 00`.

## Para qué sirve

| Dónde se usa | Resultado |
|---|---|
| Log principal | `logs/log_<runid>.log` (por ejemplo, `logs/log_7.log`) |
| Logs secundarios ([OtherLogs](../sysinternals/otherlogs.md)) | `<ruta>_<runid>` (por ejemplo, `logs/motores_7`) |
| Tus propios archivos | Cualquier nombre que quieras que sea distinto en cada ejecución |

## Cómo cambia el número

El [Bootstrap](../elementals/bootstrap.md) lee el contador y lo avanza **al arrancar**, así que el número guardado en la tarjeta siempre es **el de la ejecución actual**:

```mermaid
flowchart LR
  A[Arranque] --> B[get: lee el número guardado] --> C[next: sube 1 y lo guarda] --> D[Esa ejecución usa el número nuevo]
```

| Situación | Qué pasa |
|---|---|
| No existe `.runid` (primera vez) | `get()` crea el archivo con `0`, y el arranque lo sube a `1`: el primer log es `log_1.log` |
| Existe con un `5` | El arranque lo sube a `6` y guarda; ese encendido usa `log_6.log` |
| Se reinicia el programa sin apagar | Cada arranque cuenta como una ejecución nueva |
| Modo seguro (sin MicroSD) | No se lee ni se guarda nada |

@dev `get()` cachea el valor en `RunId::runid` (`-1` = no leído), así que solo la primera llamada toca la SD. El arranque llama `get()` y luego `next()`; `next()` es `reset(runid + 1)`, que escribe los 4 bytes con `write_all_bytes`.

## Cómo reiniciar la cuenta

- **Borrar el archivo** `.runid` de la tarjeta: el próximo arranque empieza de nuevo (primer log `log_1.log`).
- **Desde el código:** `ExtConfig::RunId::reset(n)` pone el contador en `n` y lo guarda.

> [!NOTA]
> @nov Si reinicias la cuenta pero en la tarjeta quedan logs viejos (`log_1.log`...), el nuevo programa **agrega al final** del archivo existente en vez de crear uno limpio. Borra o mueve los logs viejos antes de reiniciar la cuenta.
>
> @dev Los logs se abren en modo `"a"` (append).

## Ver también

- [ExtConfig::RunId](../extconfig/runid.md): las funciones `get`, `reset` y `next`.
- [Sysinternals (io)](../sysinternals/io.md#nombres-de-archivo): cómo se nombran los logs.
