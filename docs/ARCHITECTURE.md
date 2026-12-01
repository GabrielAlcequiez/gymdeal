# Arquitectura de GymDeal

SaaS multi-tenant para gimnasios. Monorepo con `server/` (Node + Express + SQLite) y `client/` (React + Vite).

## Principios
1. **Modular por feature, no por capa.** Cada módulo contiene sus rutas, servicio, repositorio, schemas, migraciones y tests.
2. **API pública mínima.** Un módulo expone solo su `index.ts`. Otro módulo lo consume únicamente por ahí (ESLint lo hace cumplir con `no-restricted-imports`).
3. **Kernel `shared/`.** Lo transversal vive en `shared/` y nunca importa de `modules/`.
4. **Multi-tenant estricto.** Toda consulta de negocio filtra por `gym_id` de la sesión; un recurso de otro gimnasio responde 404.
5. **Tiempo inyectable.** Nada llama a `new Date()` directamente: se usa `ctx.clock` (los tests lo controlan).

## Servidor (`server/src`)
```
app.ts            composición: instancia módulos en orden de dependencia
server.ts         arranque (config, BD, listen)
shared/
  config.ts       variables de entorno
  context.ts      AppContext { db, clock, mailer, config }
  db/             node:sqlite, tx(), runner de migraciones por módulo
  auth/           JWT + requireAuth (consulta la BD en cada petición) + requireRole
  errors/         AppError y manejador global (JSON { error: { code, message, fields } })
  http/           parse(schema, data) con zod
  time/           clock inyectable, zona America/Santo_Domingo, helpers de fechas
  normalize/      correo, documento, nombres, búsqueda, políticas de formato
  mailer/         bandeja de desarrollo (tabla emails) — nunca lanza
  testing/        createTestApp(): app + BD :memory: + reloj fijo
modules/<nombre>/
  index.ts        API pública
  migrations/     NNN_descripcion.sql
  *.test.ts       tests "HU-XX EYY ..." (uno por escenario)
```

### Módulos
| Módulo | Historias | Responsabilidad | Depende de |
|---|---|---|---|
| identity | HU-01, HU-02 | gimnasios (tenants), usuarios, verificación, login, recepcionistas, middleware de auth | — |
| plans | HU-03 | planes de membresía en DOP | identity (auth) |
| members | HU-04 | socios, código de check-in, búsqueda | memberships |
| memberships | HU-04, HU-05, HU-06 | vigencia, ledger de eventos, semáforo (`statusOf`), reversión y ajuste manual | — |
| shifts | HU-05, HU-07 | abrir turno, requerir turno para cobrar, listar turnos | — |
| payments | HU-05, HU-06, HU-07 | cobros, anulaciones, ajuste de vencimiento, comprobante, consulta de ingresos | identity, plans, members, memberships, shifts |
| checkin | HU-09 | validación de acceso con semáforo y asistencia | members |
| reports | HU-07 | ingresos filtrables (solo dueño) | payments |
| cashup | HU-08 | cierre de turno: efectivo declarado vs. esperado | shifts, payments |
| dashboard | HU-10 | KPIs y cartera de socios (solo dueño) | members, payments, checkin |

`cashup` existe para evitar una dependencia circular: `payments` necesita `shifts` (cobrar exige turno) y el cierre necesita los totales de `payments`; `cashup` orquesta a ambos.

### Ledger de vigencia
Cada cambio de vigencia es un evento en `membership_events` (`PAYMENT` o `ADJUSTMENT`) con fecha anterior y nueva.
- **Pago:** si la membresía venció (o no existe) cuenta desde hoy; si está vigente suma los días a su vencimiento actual.
- **Anulación:** solo se puede revertir el último evento vigente del socio (regla LIFO); pagos o ajustes posteriores lo bloquean.
- **Ajuste manual:** deja auditoría (motivo, quién, antes/después) y no crea ingresos.

### Visibilidad por rol
| | Dueño | Recepción |
|---|---|---|
| Socios, cobros, check-in, historial de pagos, planes (lectura) | ✅ | ✅ |
| Anular pagos, ajustar vencimiento, editar planes, gestionar usuarios | ✅ | ❌ 403 |
| Dashboard, reporte de ingresos | ✅ | ❌ 403 |
| Cierre de turno | ve esperado, diferencia y estado de todos | cierra el suyo; ve solo fecha, hora y monto declarado |

## Reglas de dominio compartidas
- **Moneda:** enteros en centavos de DOP; los pagos guardan copia del precio y del nombre del plan.
- **Vigencia:** fecha local `expires_on` (YYYY-MM-DD), válida hasta las 23:59:59 hora RD.
- **Semáforo:** Verde > 3 días restantes · Amarillo 0–3 (incluye "vence hoy") · Rojo vencido o sin membresía.
- **Normalización:** correo (único global), documento (único por gimnasio), nombre de plan (único por gimnasio), búsqueda sin acentos.
- **Sesión:** el JWT identifica al usuario; `requireAuth` verifica en BD que siga activo y sin cambio de contraseña pendiente.

## Cliente (`client/src`)
```
app/       App.tsx (shell, navegación y rutas; cada módulo registra las suyas)
shared/    api.ts (fetch + ApiError), auth.tsx (contexto + RequireAuth), ui.tsx, format.ts, styles.css
modules/   mismos nombres que el servidor: pages/, components/
```

## Diseño visual
- **Tokens ADS** (`client/src/shared/tokens.css`): colores, espaciado, radios y tipografía del Atlassian Design System, en claro y oscuro. `styles.css` solo usa esas variables `--ds-*` (no hay colores ni medidas sueltas).
- **Tema:** `shared/theme.ts` aplica `data-theme` al `<html>` antes del primer render (preferencia guardada o la del sistema) y el botón de la barra lo alterna.
- **Componentes** (`shared/ui.tsx`) conservan sus nombres de clase: botones, campos, mensajes de sección, lozenges del semáforo, tablas y tarjetas de métricas.
- **Gráficos** (`modules/dashboard/charts.tsx`): SVG sin librerías. Barra segmentada de socios por semáforo y columnas de ventas de 7 días, con leyenda, tooltip por columna, descripción para lector de pantalla y vista en tabla. Colores `--ds-chart-*`; el texto nunca va sobre el color de la marca.
- **Semáforo:** Verde/Amarillo/Rojo usan los colores de estado reservados del sistema y siempre llevan texto, no solo color.
- Datos de los gráficos: `GET /api/dashboard` devuelve `cards` y `charts` (`statusCounts`, `salesByDay`).

## Pruebas y trazabilidad
- Servidor: `node:test` + `supertest`; Cliente: Vitest + Testing Library.
- Cada escenario de Jira es un test cuyo nombre empieza por `HU-XX EYY`.
- `npm run scenarios` genera `docs/SCENARIOS.md`; `npm run scenarios:check` falla si falta alguno de los 96.
