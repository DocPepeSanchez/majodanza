# Koreia · Ágora del movimiento

> Del griego antiguo **χορεία (khoreía)**: danza coral, celebración colectiva del cuerpo.
> Koreia es la raíz etimológica de *coreografía*.

Plataforma web (responsive, con versión móvil via navegador) para **creadores de danza**, con acceso
controlado en **tres niveles de usuario**:

- **Admin** — gestiona usuarios, aprueba creadores, modera contenido.
- **Creador** — accede al mapa sistémico de la danza, compone coreografías manualmente
  siguiendo la metodología SCI (Sistema Coreográfico Integrado) y, como apartado
  complementario, usa el **generador algorítmico asistido**.
- **Espectador (usuario)** — explora y marca como favoritas las coreografías publicadas.

## Qué contiene

1. **Mapa sistémico de la danza** (base de conocimiento):
   - 5 categorías → subcategorías → técnicas formales → vocabulario de movimientos.
   - Cada subcategoría incluye características técnicas, requisitos técnicos,
     requisitos físicos, riesgos y ejemplos coreográficos.
   - Movimientos etiquetados como **base**, **acento** o **transición**.

2. **Creación manual** (metodología SCI · 7 fases):
   diagnóstico corporal → lenguaje coreográfico → vocabulario → tiempo y música →
   narrativa → espacio → ensamble. El creador diseña sección por sección con
   título, conteo (nx8), tempo, beat narrativo y lista ordenada de movimientos
   tomados del mapa.

3. **Generador algorítmico asistido** (apartado separado):
   - Toma una base + un complemento + un acento del mapa.
   - Filtra por nivel técnico (seguridad corporal).
   - Arma frases respetando reglas compositivas:
     - al menos 1 base por frase,
     - no más de 2 acentos consecutivos,
     - 1 transición por bloque,
     - alternancia de niveles espaciales,
     - operaciones de variación (original, inversión, retrogradación, ampliación, reducción).
   - Entrega un borrador con secciones, conteos y notas de seguridad.
   - **Nunca** guarda automáticamente: el creador revisa, ajusta y decide.

## Arquitectura

- **Backend**: Node.js + Express + SQLite (`better-sqlite3`). Sesiones por cookie httpOnly.
- **Auth**: bcrypt + tokens de sesión persistidos en SQLite.
- **Frontend**: HTML + CSS mobile-first + vanilla JS (SPA). Sin frameworks, sin build step.
- **Base de conocimiento**: sembrada desde `seed.js` (todo el contenido del mapa sistémico).

## Estructura del repo

```
.
├── package.json
├── server.js           # rutas auth, kb, choreos, generator, admin
├── db.js               # esquema SQLite
├── seed.js             # carga categorías, subcats, técnicas, movimientos y usuarios demo
└── public/
    ├── index.html
    ├── css/styles.css
    └── js/app.js
```

## Ver la aplicación (sin instalar nada en tu máquina)

Koreia ya trae configuración para **GitHub Codespaces**. Puedes abrirla en un
entorno de desarrollo en la nube con un clic — GitHub levanta la app y te da
una URL pública para usarla desde tu navegador (o tu celular).

1. Entra a tu repo en GitHub y cambia a la rama `claude/dance-creator-platform-oucnJ`.
2. Haz clic en el botón verde **`<> Code`** → pestaña **`Codespaces`** → **`Create codespace on claude/dance-creator-platform-oucnJ`**.
3. Espera ~1 minuto a que GitHub prepare el entorno. Cuando termine, verás VS Code en el navegador.
4. Automáticamente correrá `npm install` y después `npm start`. Aparecerá una notificación
   abajo a la derecha con el texto **"Your application running on port 3000 is available"**
   y un botón **`Open in Browser`**. Haz clic ahí.
5. Se abre una nueva pestaña con Koreia. Inicia sesión con cualquiera de los
   usuarios demo (ver tabla más abajo). Esa URL también funciona desde tu móvil.

> Si Codespaces no abre automáticamente el preview: en VS Code del navegador ve a
> la pestaña `PORTS`, busca el puerto **3000** y haz clic en el ícono del globo 🌐.

## Ejecutar localmente

Si prefieres correrla en tu computadora:

```bash
git clone https://github.com/DocPepeSanchez/majodanza.git
cd majodanza
git checkout claude/dance-creator-platform-oucnJ
npm install
npm start
# abre http://localhost:3000
```

La primera vez se crea la DB (`koreia.db`) y se siembran usuarios demo:

| usuario      | clave        | rol        |
|--------------|--------------|------------|
| `admin`      | `admin123`   | admin      |
| `creador`    | `creador123` | creator    |
| `espectador` | `user123`    | user       |

> Los registros públicos de **creador** quedan en estado `pending` y requieren
> aprobación del admin antes de poder iniciar sesión.

## Móvil

La UI es mobile-first (sticky top bar, nav horizontal scroll, grids fluidas,
targets táctiles grandes). Abre `http://<ip-local>:3000` desde tu teléfono en
la misma red para probarla como app móvil.

## Metodología implementada

El generador no "inventa arte": traduce los componentes artísticos a variables
organizables (técnica, movimiento, tiempo, espacio, energía, narrativa, transición)
y aplica reglas de compatibilidad biomecánica y progresión. La validación humana
es obligatoria — está documentada en el banner que aparece arriba del generador.
