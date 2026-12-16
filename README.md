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
| F4 | Recetas y "¿Qué cenamos?" | ✅ Hecha |
| F5 | Notas, PWA, exportar copia y guía del README | ⏳ Pendiente ← **siguiente** |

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

### F5: Notas, PWA, exportar y README ⏳
- [ ] `js/views/notes.js`: lista de notas con autor y fecha, y operaciones `noteSave` y `noteDelete`
- [ ] `manifest.json` e `icons/` (192 y 512 px, y `apple-touch-icon`)
- [ ] `sw.js`: cachea solo los archivos de la app, **nunca** `api.github.com`. Registrarlo en `app.js`
- [ ] Botón **Exportar copia (JSON)** en *Más* (ya existe `store.exportData()`)
- [ ] Guía para alguien no técnico en este README (ver abajo)

---

## Cómo retomar el trabajo

1. Lee la tabla de estado y la primera fase pendiente.
2. Estructura actual:
   ```
   index.html          página única, CSP y barra inferior
   css/app.css         estilos (claro y oscuro según el sistema)
   js/app.js           arranque, router y rollover al abrir
   js/store.js         estado, localStorage, cola y sincronización con GitHub
   js/logic.js         lógica pura: fechas y semanas ISO, operaciones (OPS), migrate
   js/ui.js            helpers de DOM: el(), toast, openSheet, formatos de fecha
   js/views/*.js       una pantalla por archivo
   tests/logic.test.js tests con node:test
   ```
3. **Para añadir una funcionalidad:** crea la operación en `OPS` de `js/logic.js` (con `apply` y `msg`), llámala desde la vista con `store.dispatch('tipo', args)` y añade un test. `apply` solo puede depender de sus `args` (fechas incluidas), porque se reaplica si hay conflicto.
4. **Probar en local:** `npx serve .` en la raíz y abrir la dirección que indique (los módulos ES no funcionan con `file://`).
5. **Tests:** `node --test tests/logic.test.js`
6. **Publicar:** basta con hacer push a `main`. GitHub Pages se actualiza solo en un par de minutos. Cambiar el token **no** requiere publicar de nuevo.

---

## Guía de puesta en marcha (pendiente de completar en F5)

Pasos que se explicarán aquí, para alguien no técnico:
- [ ] Crear la organización gratuita y el repo privado `casa-datos`
- [ ] Activar GitHub Pages en este repo (`Settings → Pages → main / root`)
- [ ] Crear el token fine-grained: **Resource owner = la organización**, solo el repo `casa-datos`, permiso **Contents: Read and write**, y aprobarlo en la organización si queda "pending"
- [ ] Qué hacer si el token caduca: crear uno nuevo, *Más → Cerrar sesión* y pegarlo (no hace falta publicar de nuevo)
- [ ] Dar acceso a otra persona (invitarla a la organización y que cree su propio token)
- [ ] Recuperar una versión anterior de `data.json` desde el historial de Git
