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
- [Matriz de escenarios](docs/SCENARIOS.md): los 96 escenarios y su prueba.

## Flujo de trabajo
`main` siempre estable; una rama por historia (`feature/GYM-<n>-<slug>`), commits `feat(GYM-<n>): …`, merge `--no-ff` tras pasar pruebas. Tags `sprint-1`, `sprint-2`, `sprint-3` y `mvp`.
