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

### Módulos previstos
| Módulo | Historias | Responsabilidad |
|---|---|---|
| identity | HU-01, HU-02 | gimnasios (tenants), usuarios, verificación, login, recepcionistas |
| plans | HU-03 | planes de membresía en DOP |
| members | HU-04 | socios, código de check-in, búsqueda |
| memberships | HU-05, HU-06 | vigencia, ledger de eventos, semáforo (`statusOf`), ajuste manual |
| shifts | HU-05, HU-08 | iniciar turno, cierre de caja |
| payments | HU-05, HU-06 | cobros, anulaciones, comprobante |
| checkin | HU-09 | validación de acceso y asistencia |
| reports | HU-07 | ingresos filtrables |
| dashboard | HU-10 | KPIs y cartera |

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

## Pruebas y trazabilidad
- Servidor: `node:test` + `supertest`; Cliente: Vitest + Testing Library.
- Cada escenario de Jira es un test cuyo nombre empieza por `HU-XX EYY`.
- `npm run scenarios` genera `docs/SCENARIOS.md`; `npm run scenarios:check` falla si falta alguno de los 96.
