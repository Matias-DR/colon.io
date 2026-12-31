# Desplegar las salas privadas en Vercel Hobby

El juego y su API se publican en **un solo proyecto de Vercel**: Vite sirve la web y una función atiende las salas en `/api/v1/private-room`. Upstash guarda las partidas; no necesitas Next.js ni un segundo servidor. Tanto `/` como `/online` abren las salas privadas. Costa Ámbar requiere que la API esté disponible.

## 1. Crear el proyecto en Vercel

1. Abre el repositorio [Matias-DR/colon.io](https://github.com/Matias-DR/colon.io) en su rama `main`. Comprueba que en la raíz aparecen `vercel.json` y la carpeta `api/`.
2. En tu cuenta personal de [Vercel Hobby](https://vercel.com/docs/plans/hobby), abre **New Project** e importa el repositorio. Este plan es para uso personal y no comercial.
3. Selecciona **Vite**, **Node.js 24.x** y la **raíz del repositorio** (`.`) como **Root Directory**. No elijas `prototype`: Vercel también necesita encontrar `api/` y [`vercel.json`](../vercel.json). Deja que ese archivo configure la compilación (`npm run build -- --mode vercel`) y la salida (`dist`).
4. Crea el proyecto o abre el existente. En **Settings → Environments → Production → Branch Tracking**, comprueba que diga `main`. Si dice `prod` u otra rama, cámbiala a `main` y guarda. En **Domains**, copia el dominio estable del proyecto; lo necesitarás en el paso 3. No uses la URL temporal de una vista previa. [Cómo elige Vercel la rama de producción](https://vercel.com/docs/git#production-branch).

Si Vercel hace un primer despliegue al importar el repositorio, todavía no lo uses para jugar: faltan las credenciales.

## 2. Conectar Upstash sin activar un plan de pago

1. Abre [Upstash for Redis en Vercel Marketplace](https://vercel.com/marketplace/upstash/upstash-kv). Crea una base **Redis** dedicada a este proyecto. Antes de confirmar, comprueba que el plan diga **Free ($0)**, no *Pay as You Go*.
2. Elige una región primaria cercana a la función de Vercel y **no añadas regiones de lectura**. Así, una invitación revocada no depende de que se actualice una réplica.
3. Conecta la base a **este proyecto** y selecciona **solo Production**. Deja **Preview** y **Development** sin acceso. Si la integración no permite restringir el entorno, no le des acceso a todos: usa la URL REST y el token de la base para configurarlos manualmente en el paso siguiente. [Instrucciones de la integración](https://upstash.com/docs/redis/howto/vercelintegration).

## 3. Configurar las variables y los secretos

Abre **Environment Variables** en el proyecto de Vercel. Activa **Enable access to System Environment Variables**: Vercel debe asignar `VERCEL_ENV=production` por sí mismo. **No crees esa variable a mano** para habilitar una vista previa. [Variables del sistema de Vercel](https://vercel.com/docs/environment-variables/system-environment-variables).

Comprueba estos cuatro valores. En cada uno, selecciona **Production** como único entorno:

| Variable | Qué poner |
| --- | --- |
| `COLONYWAR_PUBLIC_ORIGIN` | El origen HTTPS exacto que abrirán los jugadores. Ejemplo: `https://mi-juego.vercel.app`. Sustituye el ejemplo por tu dominio, **sin** `/online` ni barra final. |
| `KV_REST_API_URL` | La URL **HTTPS REST** de Upstash. Si el Marketplace ya la añadió, no la dupliques. No uses una URL `redis://`. |
| `KV_REST_API_TOKEN` | El token REST de **lectura y escritura** de esa misma base. No uses el token de solo lectura. |
| `COLONYWAR_ROOM_STATE_KEY` | Una clave independiente para cifrar las salas. No reutilices el token de Upstash. Conserva la misma clave entre despliegues. |

Si configuras Redis manualmente, también se admite el par `UPSTASH_REDIS_REST_URL` y `UPSTASH_REDIS_REST_TOKEN`. Usa **un solo par completo**: no mezcles un nombre `KV_` con otro `UPSTASH_` ni dejes un par incompleto.

Si solo cambias el nombre de la variable, conserva el valor anterior. Si cambia la clave o el origen público, la aplicación no encontrará las salas del entorno anterior.

Si aún no tienes una clave para `COLONYWAR_ROOM_STATE_KEY`, ejecuta esto **una sola vez en una terminal privada de tu equipo** con Node.js:

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
```

Copia los **43 caracteres** resultantes al campo de Vercel. No compartas la clave ni el token por chat, capturas de pantalla o registros; no los pongas en Git, en una URL ni en el comando de compilación. No uses el prefijo `VITE_` para secretos: deben quedarse en el servidor.

## 4. Desplegar y comprobar una partida

1. En **Deployments**, crea un **nuevo despliegue de la rama de producción** ya configurada. Si ya existe un despliegue **Production** de la rama correcta, puedes usar **Redeploy**. Los cambios de variables **no modifican** un despliegue anterior. Espera a que figure como **Ready**. [Cuándo se aplican las variables](https://vercel.com/docs/environment-variables/managing-environment-variables).
2. En un navegador, abre tu dominio de producción seguido de `/online`. Crea una sala y pulsa **Copiar enlace** o haz clic en el código para copiarlo por separado. Comparte la invitación en privado, nunca las credenciales del proyecto. La ruta del enlace puede quedar en los registros del alojamiento.
3. En otro perfil, abre el enlace `/online/<código>`. Comprueba que la ruta cambia a `/online` y que entras directamente en la sala sin pulsar ningún botón. Prueba también el ingreso manual desde `/online` en un tercer perfil. Cada invitado debe ocupar un puesto distinto. Inicia la partida desde el primer perfil, haz una jugada y recarga el segundo: **debe volver al mismo asiento y mostrar la jugada**.
4. En otro perfil sin sesión, comprueba que no se vea la sala y que no se pueda entrar si está llena, si la partida comenzó o si el código caducó o se reemplazó. En la pestaña **Red** de las herramientas del navegador, la respuesta de `/api/v1/private-room` debe llevar `Cache-Control: no-store`.

Si la web carga pero las salas no están disponibles, revisa primero que estés en **Production**, que uses exactamente el dominio de `COLONYWAR_PUBLIC_ORIGIN` y que hayas vuelto a desplegar después de guardar las variables. No habilites los secretos en **Preview** para resolverlo.

Si el `503` persiste incluso en una ventana privada, abre **Logs** en el proyecto de Vercel, selecciona **Production** y busca `[private-room]` justo después de volver a cargar `/online`. Un aviso `startup_failed` identifica la comprobación de arranque que falló; `request_failed` identifica un error inesperado al procesar la solicitud. La API sigue devolviendo el mismo error genérico. Comparte solo el código del aviso, nunca valores de variables, claves ni tokens.

## Límites gratuitos y prueba local

[Upstash Free](https://upstash.com/pricing/redis) incluye **500.000 comandos al mes**. Con cuatro pestañas visibles que consultan cada 1,25 segundos, una sala puede alcanzar unas 11.500 consultas por hora antes de contar la latencia. Una consulta autenticada normal envía cuatro comandos a Redis, incluida la renovación de la presencia. Las pestañas en segundo plano consultan cada 10 segundos mientras el navegador lo permita. Revisa el consumo en Upstash y Vercel: gratuito no significa ilimitado.

Para comprobar el proyecto **sin credenciales reales**, ejecuta `npm test`. Con Chromium de Playwright instalado, estos comandos de PowerShell prueban además la compilación de producción:

```powershell
$env:VERCEL_ENV = 'production'
npm run build -- --mode vercel
node --test scripts/vercel-room-browser.test.mjs
```

La prueba usa dos perfiles de navegador y un sustituto local de Redis. No reemplaza la prueba del paso 4 contra tu despliegue real.

## Privacidad y duración de las salas

- Como en el [modo de salas local](private-online-rooms.md), el servidor comprueba la pertenencia a la sala, la cookie de sesión, el origen y el host exactos, la protección CSRF, la estructura de las solicitudes y la revisión de cada jugada. Cada jugador recibe solo lo que puede ver desde su asiento. No hay directorio público de salas, cuentas ni chat.
- El servidor cifra y autentica el estado de cada sala con AES-GCM antes de guardarlo en Redis, y lo vincula a su identificador. **No es cifrado de extremo a extremo**: el servidor necesita ver manos y jugadas para validar las reglas. Los índices guardan resúmenes criptográficos de las credenciales e identificadores opacos, no cookies ni códigos de invitación en claro. Los proveedores conservan sus propias políticas de registro y retención.
- Redis guarda el nuevo estado y los cambios de miembros e invitaciones en una sola operación. Si varios invitados intentan entrar a la vez, cada solicitud puede hacer hasta tres intentos. Solo se repite el ingreso si Redis confirma que no escribió nada. En cada intento se comprueban de nuevo el código y los puestos libres. No se repiten jugadas ni escrituras de resultado incierto.
- Una invitación dura como máximo **15 minutos**. Antes de empezar, la sala caduca a los **30 minutos de inactividad** o a las **8 horas desde su creación**, lo que ocurra primero. Tras una victoria, el resultado se conserva durante 30 minutos desde el último cambio.
- **La sala se cierra tras 30 segundos sin nadie conectado**, antes o después de empezar. Cada consulta de un integrante o cambio aceptado renueva la presencia de toda la sala sin ampliar la vigencia del código ni reiniciar el turno. Redis aplica el plazo a la sala, los asientos, la invitación y la reserva de capacidad. La salida explícita del último integrante y el cierre por el anfitrión siguen siendo inmediatos.

## Referencia técnica para mantenimiento

No necesitas cambiar estas interfaces para desplegar:

- **Motor:** `createOnlineMatch(options)` devuelve `{view(seat), act(seat, action), checkpoint()}`; `restoreOnlineMatch(checkpoint, {random}?)` reconstruye la partida. La copia de estado está versionada, es independiente del objeto en memoria y se puede serializar como JSON. Contiene semilla, número de jugadores, estado de las reglas, historial y secuencia de eventos. Nunca se devuelve por HTTP. El servidor controla el azar de producción independientemente de la semilla pública.
- **HTTP:** `handlePrivateRoomRequest(request, {origin, repository, matchFactory, readBody?})` recibe una petición web o un objeto `{method, url, headers}` y devuelve una respuesta web. El adaptador opcional `readBody(maxBytes)` limita el cuerpo en Node. El protocolo exporta `roomApiPath`, `roomSecurityHeaders`, `roomRateScope(store, input)` y `createMemoryRoomRepository({now}?)`.
- **Persistencia:** `repository.run(input, transition)` recibe `{token, csrf, body}` (`body: null` para GET). Tras comprobar el alcance y el límite de frecuencia, la transición síncrona usa `PrivateRoomStore` y devuelve `{status, body, cookie?, changedRoomId?}`. Con `cookie: null` se borra la cookie; `changedRoomId` solo aparece tras un cambio aceptado. En Redis se compara el estado cifrado con el que se leyó antes de confirmar la escritura y devolver el resultado.
- **Contrato compartido:** del módulo de `PrivateRoomStore` se exportan `roomCredentialDigest`, `roomExpiresAt`, `ROOM_LIMIT` y `ROOM_MAX_AGE_MS` para no duplicar las reglas de identidad y caducidad. `createUpstashRoomRepository({redis, origin, key, now})` usa un cliente Redis con `command(args)` y las copias del motor. La función usa el origen HTTPS configurado, nunca el valor de una cabecera de host reenviada por el cliente.

Documentación oficial: [Vite en Vercel](https://vercel.com/docs/frameworks/frontend/vite), [funciones de Node.js](https://vercel.com/docs/functions/runtimes/node-js), [API REST de Upstash](https://upstash.com/docs/redis/features/restapi) y [regiones de lectura de Redis](https://upstash.com/docs/redis/features/globaldatabase).
