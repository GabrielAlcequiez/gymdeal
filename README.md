# GymDeal

SaaS multi-tenant para gimnasios en RD$: registro autónomo del gimnasio, cuentas de recepción con permisos, planes, socios, cobros con vigencia automática, check-in con semáforo, anulaciones con auditoría, reporte de ingresos, cierre de turno y dashboard de KPIs.

Cubre las **10 historias de usuario y los 96 escenarios** del proyecto Jira GYM (EP-01 a EP-05). Cada escenario tiene al menos una prueba automatizada: ver [la matriz](docs/SCENARIOS.md).

## Inicio rápido (demo)

Requisitos: Node.js ≥ 24 y npm.

```bash
npm install
npm run demo        # reinicia la BD, carga datos de demostración y levanta API (:3000) + web (:5173)
```

Abre http://localhost:5173 → en **Ingresar** hay botones de acceso rápido (solo en desarrollo).

| Cuenta | Correo | Notas |
|---|---|---|
| Dueño · Power Gym | `dueno@powergym.do` | gimnasio principal de la demo |
| Recepción · Ana | `ana@powergym.do` | **sin turno abierto** (para mostrar "Iniciar turno") |
| Recepción · Luis | `luis@powergym.do` | turno abierto |
| Dueño · Iron House | `dueno@ironhouse.do` | otro gimnasio, para mostrar el aislamiento |

Contraseña de todas: `Demo1234`. Los datos son **relativos a hoy**: siempre hay socios en Verde, Amarillo (incluido "vence hoy") y Rojo, un pago anulado y cierres de turno cuadrados, con faltante y con sobrante. Los códigos de check-in se imprimen al terminar el seed y también se ven en **Socios**.

> Los correos (verificación, comprobantes) no salen a Internet: se leen en **Bandeja dev** (`/dev/bandeja`).

| Tema claro | Tema oscuro |
|---|---|
| ![Dashboard en tema claro](docs/screenshots/dashboard-claro.png) | ![Dashboard en tema oscuro](docs/screenshots/dashboard-oscuro.png) |

El botón de la barra superior alterna el tema; por defecto sigue al del sistema operativo.

## Stack

| Capa | Tecnología |
|---|---|
| Runtime | Node.js ≥ 24 (probado con 26): ejecuta TypeScript directamente, sin paso de build en el servidor |
| API | Express 5, TypeScript, validación con Zod 4 |
| Base de datos | SQLite con `node:sqlite` (incluido en Node; no requiere instalar ni compilar nada) |
| Autenticación | JWT + bcryptjs; la sesión se revalida contra la BD en cada petición |
| Web | React 19, React Router 7, Vite 8, TypeScript (PWA instalable con manifest) |
| Diseño | Tokens del Atlassian Design System (claro y oscuro), CSS propio sin valores sueltos, gráficos en SVG accesibles |
| Pruebas | `node:test` + supertest (API) · Vitest + Testing Library (interfaz) |
| Calidad | ESLint (con reglas de límites entre módulos) · `tsc` estricto |
| Monorepo | npm workspaces: `server/` y `client/` |

## Arquitectura

**Modular por funcionalidad, no por capas.** Cada módulo es autocontenido (rutas, servicio, repositorio, validaciones, migraciones SQL y pruebas) y solo expone su `index.ts`. Un módulo usa a otro únicamente a través de esa API pública, y ESLint lo hace cumplir: importar un archivo interno de otro módulo rompe `npm run lint`.

```
Navegador (React PWA)
        │  /api  (JSON + JWT)
        ▼
┌──────────────────────────── Express 5 ────────────────────────────┐
│  app.ts  ← compone los módulos en orden de dependencia            │
│                                                                    │
│  identity ─┬─ plans ──────────────┐                                │
│            ├─ members ─ memberships│ (semáforo y vigencia)         │
│            ├─ shifts ─────────────┤                                │
│            ├─ payments ◄──────────┘  cobros · anulaciones         │
│            ├─ checkin   (members)                                  │
│            ├─ reports   (payments)         solo dueño              │
│            ├─ cashup    (shifts + payments) cierre de turno        │
│            └─ dashboard (members, payments, checkin) solo dueño    │
│                                                                    │
│  shared/  db · auth · errores · reloj · normalización · mailer     │
└──────────────────────────────┬─────────────────────────────────────┘
                               ▼
                  SQLite (un archivo, una BD para todos los gimnasios)
```

| Módulo | Responsabilidad |
|---|---|
| `identity` | gimnasios (tenants), usuarios, verificación de correo, login, cuentas de recepción |
| `plans` | planes de membresía en DOP |
| `members` | socios, código de check-in, búsqueda sin acentos |
| `memberships` | vigencia de cada socio, semáforo (`statusOf`) y ledger de cambios |
| `shifts` | abrir turno; sin turno abierto no se puede cobrar |
| `payments` | cobros, anulaciones, ajustes de vencimiento, comprobante por correo |
| `checkin` | validación de acceso con semáforo y registro de asistencia |
| `reports` | reporte de ingresos filtrable |
| `cashup` | cierre de turno: efectivo declarado vs. esperado |
| `dashboard` | KPIs y cartera de socios |

Decisiones que conviene conocer:

- **Multi-tenant estricto.** Todo dato lleva `gym_id`; el JWT identifica al gimnasio y toda consulta lo filtra. Un recurso de otro gimnasio responde 404, nunca 403 ni datos.
- **Roles `OWNER` y `RECEPCION`.** Las acciones de corrección (anular, ajustar vencimiento, editar planes, gestionar usuarios) y los reportes son solo del dueño; el backend devuelve 403 aunque se llame a la API directamente.
- **Dinero en centavos de DOP.** Cada pago guarda una copia del plan y del monto: cambiar o desactivar un plan nunca altera el historial. Los pagos se anulan, jamás se borran.
- **Vigencia como fecha local** (`YYYY-MM-DD`, vale hasta las 23:59:59 hora de Santo Domingo, UTC-4). Semáforo único: Verde > 3 días · Amarillo 0–3 (incluye "vence hoy") · Rojo vencido o sin membresía.
- **Ledger de vigencia.** Pagos y ajustes manuales son eventos con fecha anterior y nueva; solo se puede anular el último movimiento de un socio (orden inverso).
- **Cobros seguros.** Cada cobro, su extensión de vigencia y su evento se guardan en una sola transacción; una clave de idempotencia evita duplicados por doble clic o red lenta.
- **Tiempo y aleatoriedad inyectables** (`ctx.clock`, `ctx.rng`): las pruebas controlan la hora y los datos de la demo se generan relativos a hoy.
- **Correo de desarrollo.** No hay SMTP: los correos se guardan en una tabla y se leen en `/dev/bandeja`. Un fallo de correo nunca bloquea un cobro.

Más detalle (reglas de dominio, ledger, visibilidad por rol): [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Guion de demo (≈ 8 min)

1. **Registro (HU-01).** *Registrar gimnasio*: envía vacío → errores por campo; contraseña débil; correo `dueno@powergym.do` → "ya está en uso". Crea uno válido → pantalla de éxito → **Bandeja dev** → abre el enlace → inicia sesión (dashboard en cero, HU-10).
2. **Dashboard (HU-10).** Entra como *Dueño · Power Gym*: 4 tarjetas; clic en **Morosos** → listado en Rojo de mayor a menor atraso.
3. **Planes (HU-03).** Crea "Semestral"; intenta " MENSUALIDAD general " → duplicado; precio `-5` → error; desactiva uno y verás que desaparece del cobro.
4. **Equipo (HU-02).** Crea una recepcionista (contraseña temporal); crea otra para llegar al **límite del plan (3)**; desactívala/reactívala. El dueño no puede desactivarse.
5. **Recepción (HU-05, HU-09).** Entra como *Recepción · Ana*: el menú no tiene opciones de dueño.
   - **Cobros** → *Iniciar turno* → busca a **Jorge Peña** (Rojo) → plan Mensualidad, efectivo → el monto es de solo lectura; vigencia desde hoy y semáforo en Verde. Repite con transferencia + referencia. Revisa el comprobante en Bandeja dev.
   - **Check-in:** escanea el código de un socio Verde, de **Pedro** (Amarillo), de **Marta** (vence hoy), de **Rafael** (sin membresía → "Cobrar ahora") y uno inventado ("Socio no encontrado"). Escanea dos veces seguidas el mismo: no duplica.
6. **Cierre de turno (HU-08).** *Mi turno* → declara menos efectivo del cobrado: Ana solo ve lo que declaró.
7. **Dueño otra vez (HU-06, HU-07, HU-08).**
   - **Ingresos:** filtra por empleado, método y turno; los pagos anulados no suman.
   - **Historial** → *Anular* el último pago de Jorge con motivo (mín. 10 caracteres) → vuelve a Rojo. Anular uno antiguo con otro posterior → bloqueado (orden inverso).
   - **Socios** → *Ajustar vencimiento* (queda auditado y no toca la caja).
   - **Mi turno:** el dueño ve esperado, diferencia y estado (Faltante/Sobrante) de cada cierre.
8. **Aislamiento.** Entra como *Dueño · Iron House*: solo ve su socio y su plan.

## Comandos

```bash
npm run dev              # API y web en modo desarrollo
npm run seed             # reinicia la BD y carga la demo
npm test                 # servidor (node:test) + cliente (Vitest)
npm run lint             # incluye los límites entre módulos
npm run typecheck
npm run scenarios        # regenera docs/SCENARIOS.md (matriz escenario → prueba)
npm run scenarios:check  # falla si algún escenario no tiene prueba
```

## Documentación
- [Arquitectura](docs/ARCHITECTURE.md): módulos, reglas de dominio y decisiones.
- [Flujo de prueba manual](docs/FLUJO_DE_PRUEBA.md): recorrido desde el registro, paso a paso.
- [Matriz de escenarios](docs/SCENARIOS.md): los 96 escenarios y su prueba.

## Flujo de trabajo
`main` siempre estable; una rama por historia (`feature/GYM-<n>-<slug>`), commits `feat(GYM-<n>): …`, merge `--no-ff` tras pasar pruebas. Tags `sprint-1`, `sprint-2`, `sprint-3` y `mvp`.
