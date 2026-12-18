# Casa

App web para móvil que sirve para repartir las tareas del hogar entre 2 y 4 personas.

- **Código:** este repo (público), servido con GitHub Pages desde `main` / raíz.
- **Datos:** un repo **privado** aparte (`ORG/casa-datos`) con un único archivo `data.json`, que se lee y escribe con la API de GitHub.
- **Acceso:** cada persona pega en la app el repo de datos y su token *fine-grained*. El token se guarda solo en su móvil (localStorage).
- HTML, CSS y JavaScript sin frameworks, sin build y sin npm. Gratis.

> Nunca subas tokens ni datos personales a este repo: es público.

---

## Estado del proyecto

| Fase | Contenido | Estado |
|------|-----------|--------|
| F1 | Base, login con token, router y sincronización | ✅ Hecha (commit `c8dcc8c`) |
| F2 | Tareas por semana y backlog, rollover e historial | ✅ Hecha (commit `73eee1e`) |
| F3 | Lista de la compra con autocompletado | ✅ Hecha (commit `4701a8c`) |
| F4 | Recetas y "¿Qué cenamos?" | ✅ Hecha (commit `a17f5f1`) |
| F5 | Notas con buscador, PWA, exportar copia y guía del README | ✅ Hecha (commit `7912ce7`) |
| F6 | Registrar compra e historial de compras | ✅ Hecha (commit `645f1f8`) |
| F7 | Tareas: "Pendiente" en vez de "Backlog", borrar desde la tarjeta y apuntar periódicas hechas antes de tiempo | ✅ Hecha (commit `2935180`) |
| F8 | Duración de las tareas, estadísticas, nuevo diseño de la compra y plan de limpieza | ✅ Hecha |

Al terminar cada fase: commit, actualizar esta tabla y anotar qué probar desde el móvil.

### F1: Base, login y sincronización ✅
- [x] `index.html` con una CSP en una etiqueta meta: solo `'self'` y `https://api.github.com`
- [x] Pantalla **Configurar** (repo de datos y token). `GET /user` da el login, que se usa como autor
- [x] Sin token válido la app no muestra nada. Botón **Cerrar sesión** en *Más*
- [x] Router por hash (`#/tareas`, `#/compra`…) y barra inferior fija
- [x] Estado en memoria más copia en localStorage: la app abre al instante y funciona sin red
- [x] Cada cambio es una operación que se aplica en local, se encola y se guarda con un debounce de 1,5 s (PUT con `sha`)
- [x] Conflicto (409/422): se relee el remoto, se reaplica la cola y se reintenta
- [x] Cola offline conservada en localStorage y reenviada al volver la conexión
- [x] Recarga al volver a la pestaña y cada 60 s. Indicador: guardado / guardando / sin conexión
- [x] Mensajes de commit descriptivos (`ana: hecho 'Fregar baño'`)
- [x] `version` en `data.json` y `migrate(state)`
- [x] Sin `innerHTML` con datos de usuario (helper `el()` en `js/ui.js`)

### F2: Tareas, rollover e historial ✅
- [x] Pestañas **Semana** y **Backlog**. Selector de semanas anteriores y de la siguiente
- [x] Alta y edición: título, puntual o periódica (atajos semanal, quincenal y mensual), urgencia y destino (backlog, esta semana o las 4 siguientes)
- [x] Orden por urgencia, con color por nivel
- [x] **Me la quedo** / **Soltar**
- [x] **Hecha** (en la tarjeta) y **Descartada** (en la hoja de edición), con quién y cuándo en el historial
- [x] Mover: backlog → esta semana desde la tarjeta; cualquier otro movimiento desde el campo "Cuándo" de la edición
- [x] Periódicas: `nextDue = hoy + everyDays` y vuelta al backlog (o se quedan si vuelven a tocar esa semana)
- [x] Rollover semanal idempotente: las pendientes pasadas vuelven al backlog ("devuelta") y las periódicas que tocan entran en la semana
- [x] Limpieza automática del historial y de las tareas cerradas de hace más de un año (siguen en el historial de Git)
- [x] Pantalla **Historial** (en *Más*): lista, filtro por persona y hechas por persona en las últimas 4 semanas
- [x] Tests de `logic.js`: semana ISO, rollover (también idempotencia), `nextDue`, ordenación y conteos

### F3: Compra ✅
Archivos: `js/views/shopping.js`, con las operaciones y `suggest()` en `js/logic.js`.
- [x] Operaciones en `logic.js`: `shopAdd` (lista de productos), `shopSet` (comprado o pendiente), `shopClear` (vaciar comprados), `catalogRemove`
- [x] Función pura de sugerencias: filtrar `catalog` por prefijo o subcadena normalizada (`normalize`) y ordenar por `uses` y `last`
- [x] Sin duplicados: si ya está pendiente (comparando con `normalize`), no se añade; si estaba comprado, vuelve a pendiente
- [x] Cada producto añadido crea o actualiza su entrada en `catalog` (`uses++`, `last = hoy`)
- [x] Input arriba con **lista de sugerencias propia** bajo el input (sin `<datalist>`)
- [x] Pendientes como **tarjetas cuadradas rojas** en una cuadrícula de 2-3 columnas, con texto grande
- [x] Al pulsar: transición a **verde** (unos 400 ms, color y escala con CSS) y después pasa a **Comprados** (lista compacta y atenuada). Pulsar un comprado lo devuelve
- [x] Botón **Vaciar comprados**
- [x] Borrar productos del catálogo: botón **Editar sugerencias** al final de la pantalla
- [x] Tests: deduplicación del catálogo y orden de las sugerencias

### F4: Recetas y cenas ✅
Archivos: `js/views/recipes.js`, con las operaciones, `recommend()` y `splitMissing()` en `js/logic.js`.
- [x] Operaciones: `recipeSave` (alta y edición), `recipeDelete`, `recipeCooked` (`lastCooked = hoy`)
- [x] Formulario: nombre, ingredientes (uno por línea, con autocompletado del catálogo reutilizando el de F3), pasos (textarea) y casilla **Es cena**
- [x] **Añadir a la compra**: añade los ingredientes que no estén pendientes y avisa "5 añadidos, 2 ya estaban" (`splitMissing` + `shopAdd`)
- [x] **¿Qué cenamos?**: 3 recetas con `isDinner`, puntuación = días desde `lastCooked` + componente aleatorio (una receta nunca cocinada cuenta como 60 días; el azar suma hasta 10 días)
- [x] En cada propuesta: **Cenamos esto**, **🛒 A la compra** y **Otra** (la siguiente mejor que aún no haya salido). En la ficha de cada receta: **La hemos cocinado hoy**
- [x] Tests del recomendador (pasando el aleatorio como parámetro para que sea determinista)

### F5: Notas, PWA, exportar y README ✅
- [x] `js/views/notes.js`: lista de notas con autor y fecha, y operaciones `noteSave` y `noteDelete`
- [x] **Buscador de notas**: todas las palabras, sin mirar mayúsculas ni acentos (`searchNotes()`)
- [x] `manifest.json` e `icons/` (192 y 512 px, y `apple-touch-icon`)
- [x] `sw.js`: primero la red y, sin conexión, la copia guardada. Solo archivos de la app, **nunca** `api.github.com`
- [x] Botón **Exportar copia (JSON)** en *Más*
- [x] Guía para alguien no técnico en este README (ver abajo)

### F6: Registrar compra e historial ✅
Archivos: `js/views/purchases.js` (ruta `#/compras`), y la operación `shopRegister` y el campo `purchases` en `js/logic.js`.
- [x] Botón **🧾 Registrar compra** en *Comprados* (sustituye a "Vaciar"): guarda `{id, ts, user, items}` en `purchases` y quita los comprados de la lista
- [x] Si dos personas registran a la vez, la segunda no hace nada (ya no quedan comprados)
- [x] Pantalla **Historial de compras** (enlace al final de *Compra*): fecha, quién y qué productos, más recientes primero
- [x] Las compras de hace más de un año se borran con la limpieza semanal (siguen en el historial de Git)

### F7: Mejoras en tareas ✅
- [x] La pestaña **Backlog** se llama **Pendiente** (tareas sin semana). En el código y en los datos sigue siendo `week: null`
- [x] Botón **🗑** para borrar en cada tarjeta, con confirmación
- [x] Periódicas: en su ficha, **¿Ya la has hecho?** con un selector de fecha (hoy o un día anterior). `taskDone` acepta `doneOn` y el contador vuelve a empezar desde ese día (`nextDue = doneOn + everyDays`)
- [x] Al marcar una periódica como hecha, el aviso dice cuándo toca la próxima vez
- [x] En el historial, "hecha" cuenta en la semana en que se hizo, no en la que estaba planificada

### F8: Duración, estadísticas, compra y plan de limpieza ✅
- [x] Tareas: **duración aproximada** opcional (minutos, con atajos 5, 15, 30 y 60). Se ve en la tarjeta (⏱) y la semana muestra el total pendiente
- [x] Al marcar "hecha", el historial guarda la duración de ese momento (`minutes`), para que cambiarla después no altere lo ya hecho
- [x] Pantalla **Estadísticas** (`#/estadisticas`, en *Más*): tareas hechas y tiempo dedicado por persona, por semana, 4 semanas, 3 meses o todo (`stats()`)
- [x] **Compra** rediseñada: resumen (por comprar / en el carro), campo con botón +, chips de **Frecuentes**, lista con casillas, ✕ para quitar sin comprar (`shopRemove`) y **Registrar compra** al pie del carro
- [x] **Planes de tareas** (`js/seeds.js`, operación `seed`): se cargan solos una vez al abrir la app. El plan `limpieza-2026-12` (18 tareas periódicas con su duración) empieza la semana del 21 de diciembre de 2026. Si una se hace antes, la cuenta empieza desde ese día
- [x] Las mensuales y quincenales del plan se reparten en semanas distintas (`weeksLater`). Para los móviles que ya lo habían cargado todo junto, `seedShift` (una sola vez) mueve las que siguen sin tocar
- [x] Las tareas de un plan son tareas normales: se editan, se borran o se hacen como cualquier otra, y el plan no las vuelve a crear
- [x] Tests: duración, `stats`, `seed` (una sola vez, sin duplicar títulos) y `shopRemove`

### Ideas para más adelante (no hechas)
- Cantidad en la compra (el campo `qty` existe en los datos, pero la pantalla aún no lo usa)
- Recordatorios o notificaciones

---

## Cómo retomar el trabajo

1. Lee la tabla de estado. Las 5 fases del plan original están hechas; las mejoras nuevas, como una fase más (F6…).
2. Estructura actual:
   ```
   index.html          página única, CSP y barra inferior
   css/app.css         estilos (claro y oscuro según el sistema)
   js/app.js           arranque, router y rollover al abrir
   js/store.js         estado, localStorage, cola y sincronización con GitHub
   js/logic.js         lógica pura: fechas y semanas ISO, operaciones (OPS), migrate
   js/ui.js            helpers de DOM: el(), toast, openSheet, fillPicks, formatos de fecha
   js/seeds.js         planes de tareas que se cargan una vez (p. ej. el de limpieza)
   js/views/*.js       una pantalla por archivo (tasks, history, stats, shopping, purchases, recipes, notes, more, setup)
   manifest.json, sw.js, icons/   PWA (instalable y abre sin conexión)
   tests/logic.test.js tests con node:test
   ```
3. **Para añadir una funcionalidad:** crea la operación en `OPS` de `js/logic.js` (con `apply` y `msg`), llámala desde la vista con `store.dispatch('tipo', args)` y añade un test. `apply` solo puede depender de sus `args` (fechas incluidas), porque se reaplica si hay conflicto.
4. **Archivos nuevos:** si creas un archivo de la app, añádelo a la lista `FILES` de `sw.js` para que funcione sin conexión.
5. **Probar en local:** `npx serve .` en la raíz y abrir la dirección que indique (los módulos ES no funcionan con `file://`).
6. **Tests:** `node --test tests/logic.test.js`
7. **Publicar:** basta con hacer push a `main`. GitHub Pages se actualiza solo en un par de minutos. Cambiar el token **no** requiere publicar de nuevo.

---

## Guía de puesta en marcha

Esta guía es para alguien que no ha usado nunca GitHub. Todo es gratis. Necesitas un ordenador para la preparación (unos 15 minutos); después, todo se usa desde el móvil.

### 1. Crear la organización y el repo privado de datos
La organización es un "espacio compartido" en GitHub para la familia. Los datos irán en un repo **privado** dentro de ella, que solo veréis vosotros.

1. Entra en [github.com](https://github.com) con tu cuenta (o crea una con *Sign up*).
2. Ve a <https://github.com/organizations/plan> y elige el plan **Free**.
3. Ponle un nombre (por ejemplo `casa-apellido`), tu email y marca *My personal account*. Pulsa **Next** y, en la pantalla siguiente, **Complete setup** (puedes saltarte las invitaciones).
4. Dentro de la organización, pulsa **Repositories → New repository**.
5. Nombre: `casa-datos`. Marca **Private**. Pulsa **Create repository**. No hace falta añadir nada: la app crea el archivo `data.json` la primera vez que guarda algo.

### 2. Publicar la app con GitHub Pages
1. Entra en el repo de **código** (este, el público) → **Settings** → **Pages** (menú de la izquierda).
2. En *Source* elige **Deploy from a branch**. En *Branch* elige **main** y **/ (root)**. Pulsa **Save**.
3. Espera 1 o 2 minutos y recarga la página: arriba aparecerá la dirección de la app, del tipo `https://TU-USUARIO.github.io/NOMBRE-DEL-REPO/`. Esa es la dirección que abriréis en el móvil.

### 3. Crear tu token (la "llave" de la app)
El token permite a la app leer y guardar `data.json`, y nada más. Cada persona crea el suyo.

1. Ve a <https://github.com/settings/personal-access-tokens/new>.
2. Rellena:
   - **Token name:** por ejemplo `casa-movil`.
   - **Resource owner:** elige **la organización**, no tu usuario. *Si se queda tu usuario, el token no verá el repo de datos.*
   - **Expiration:** la fecha más lejana que te deje (o *No expiration* si aparece).
   - **Repository access:** *Only select repositories* → marca **casa-datos**.
   - **Permissions → Repository permissions → Contents:** **Read and write**.
3. Pulsa **Generate token** y **copia el token** (empieza por `github_pat_`). GitHub no te lo volverá a enseñar: si lo pierdes, crea otro.
4. Si junto al token pone **pending** (pendiente), hay que aprobarlo: quien sea dueño de la organización entra en la organización → **Settings** → **Personal access tokens** → **Pending requests** y lo aprueba.

### 4. Abrir la app en el móvil
1. Abre la dirección del paso 2 en el navegador del móvil.
2. En *Repositorio de datos* escribe `NOMBRE-ORGANIZACION/casa-datos`. En *Token* pega el token del paso 3.
3. Para tenerla como una app más:
   - **Android (Chrome):** menú **⋮** → **Añadir a pantalla de inicio** (o **Instalar app**).
   - **iPhone (Safari):** botón **Compartir** → **Añadir a pantalla de inicio**.

El token se guarda solo en ese móvil. *Más → Cerrar sesión* lo borra.

### 5. Dar acceso a otra persona
1. La otra persona necesita una cuenta de GitHub (gratis).
2. En la organización: **People** → **Invite member** → escribe su usuario o email → rol **Member** → envía la invitación. Tiene que aceptarla desde el email o desde github.com.
3. En el repo **casa-datos**: **Settings** → **Collaborators and teams** → **Add people** → elige a esa persona con el rol **Write**.
4. Esa persona crea **su propio** token (paso 3) y abre la app (paso 4). Si su token queda *pending*, apruébalo tú.

### Si el token caduca
La app dirá *"El token no es válido o ha caducado"*. Crea uno nuevo (paso 3). En la app ve a **Más → Cerrar sesión** y vuelve a entrar pegando el nuevo. **No** hace falta tocar el código ni publicar nada: tus datos siguen en `casa-datos`.

### Copias de seguridad y recuperar una versión anterior
Cada cambio que hacéis en la app es un "commit" en el repo `casa-datos`, con un mensaje que dice quién hizo qué (por ejemplo `ana: hecho 'Fregar baño'`). Así que GitHub guarda automáticamente todas las versiones de los datos.

Además, en **Más → Exportar copia (JSON)** puedes descargar todos los datos en un archivo cuando quieras.

**Para volver a una versión anterior** (por ejemplo, si alguien borró algo por error):
1. En github.com abre el repo **casa-datos** y pulsa en el archivo **data.json**.
2. Pulsa **History** (arriba a la derecha). Verás la lista de cambios con su fecha y mensaje.
3. Busca el último cambio **bueno** (justo antes del error) y pulsa en su título.
4. En la página del cambio, en el archivo `data.json`, pulsa **⋯ → View file**. Estás viendo los datos tal como estaban entonces.
5. Pulsa el botón **Copy raw file** (icono de copiar) para copiar todo el contenido.
6. Vuelve al `data.json` actual (pestaña **Code** → `data.json`), pulsa el **lápiz** (*Edit this file*), selecciona todo, borra y pega lo copiado.
7. Pulsa **Commit changes…** y confirma.
8. En la app, pulsa **Más → Recargar ahora** (o espera un minuto). Los demás móviles se actualizan solos.

Para restaurar desde una copia exportada, haz lo mismo, pero en el paso 6 pega el contenido del archivo `.json` descargado.

> Ojo: al volver atrás se pierde lo que se cambió después de esa versión (aunque sigue en el historial, por si lo necesitas).
