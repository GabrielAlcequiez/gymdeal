# Matriz de escenarios → pruebas

> Generado por `npm run scenarios`. No editar a mano.
**Cobertura: 96/96 escenarios.**


## HU-01 · GYM-10 · Registro Self-Service y Activación del Gimnasio (12/12)

| # | Estado | Escenario | Prueba |
|---|---|---|---|
| E01 | ✅ | registro exitoso: crea tenant, rol Dueño y permite iniciar sesión tras confirmar el correo | `server/src/modules/identity/registro.test.ts` |
| E02 | ✅ | bloqueo por correo duplicado | `server/src/modules/identity/registro.test.ts` |
| E03 | ✅ | correo con mayúsculas o espacios se normaliza y se detecta como duplicado | `server/src/modules/identity/registro.test.ts` |
| E04 | ✅ | campos obligatorios vacíos: no crea la cuenta y señala cada campo | `server/src/modules/identity/registro.test.ts` |
| E05 | ✅ | formato de correo o teléfono inválido | `server/src/modules/identity/registro.test.ts` |
| E06 | ✅ | contraseña débil: muestra los requisitos de la política | `server/src/modules/identity/registro.test.ts` |
| E07 | ✅ | inicio de sesión con cuenta sin confirmar ofrece reenviar el enlace | `server/src/modules/identity/registro.test.ts` |
| E08 | ✅ | enlace vencido (24 h) o ya usado no activa la cuenta y ofrece reenviar | `server/src/modules/identity/registro.test.ts` |
| E09 | ✅ | reenvío del correo: nuevo enlace válido 24 h e invalida el anterior | `server/src/modules/identity/registro.test.ts` |
| E10 | ✅ | credenciales incorrectas: mensaje genérico que no revela si el correo existe | `server/src/modules/identity/registro.test.ts` |
| E11 | ✅ | nombre de gimnasio repetido crea un tenant independiente | `server/src/modules/identity/registro.test.ts` |
| E12 | ✅ | aislamiento de datos entre gimnasios | `server/src/modules/identity/registro.test.ts` |

## HU-02 · GYM-11 · Gestión de Cuentas de Recepción y Restricción de Permisos (13/13)

| # | Estado | Escenario | Prueba |
|---|---|---|---|
| E01 | ✅ | creación de recepcionista: inicia sesión únicamente dentro del gimnasio del dueño | `server/src/modules/identity/recepcion.test.ts` |
| E02 | ✅ | la recepción no puede editar/anular pagos, cambiar vencimientos, precios ni eliminar socios (403 y datos intactos) | `server/src/rbac.integration.test.ts` |
| E03 | ✅ | campos obligatorios vacíos al crear recepcionista | `server/src/modules/identity/recepcion.test.ts` |
| E04 | ✅ | correo duplicado en este gimnasio o en cualquier otro | `server/src/modules/identity/recepcion.test.ts` |
| E05 | ✅ | límite de cuentas de recepción según el plan: bloquea crear y reactivar | `server/src/modules/identity/recepcion.test.ts` |
| E06 | ✅ | la contraseña temporal debe cambiarse antes de usar cualquier otra función | `server/src/modules/identity/recepcion.test.ts` |
| E07 | ✅ | la recepción puede registrar socios, cobrar y validar check-in sin bloqueos de permisos | `server/src/rbac.integration.test.ts` |
| E08 | ✅ | la recepción no accede a usuarios, dashboard, reporte de ingresos, planes ni diferencias de cierre (403) | `server/src/rbac.integration.test.ts` |
| E09 | ✅ | la recepción no ve acciones prohibidas: ni menú de dueño, ni anular, ni ajustar vencimiento | `client/src/app/rbac-ui.test.tsx` |
| E10 | ✅ | desactivar recepcionista: no inicia sesión y una sesión abierta es rechazada | `server/src/modules/identity/recepcion.test.ts` |
| E11 | ✅ | los cobros de un recepcionista desactivado siguen apareciendo con su nombre en historial y reporte | `server/src/rbac.integration.test.ts` |
| E12 | ✅ | reactivación de recepcionista dentro del límite del plan | `server/src/modules/identity/recepcion.test.ts` |
| E13 | ✅ | el dueño no puede desactivarse a sí mismo | `server/src/modules/identity/recepcion.test.ts` |

## HU-03 · GYM-12 · Configuración de Planes de Membresía (13/13)

| # | Estado | Escenario | Prueba |
|---|---|---|---|
| E01 | ✅ | creación de plan exitosa: queda disponible de inmediato para recepción | `server/src/modules/plans/plans.test.ts` |
| E02 | ✅ | editar el precio de un plan no cambia los pagos anteriores, solo los nuevos | `server/src/modules/payments/payments.test.ts` |
| E03 | ✅ | desactivar un plan lo quita del selector pero conserva historial y membresías vigentes | `server/src/modules/payments/payments.test.ts` |
| E04 | ✅ | reactivación de un plan inactivo vuelve a mostrarse a recepción | `server/src/modules/plans/plans.test.ts` |
| E05 | ✅ | campos obligatorios vacíos al guardar un plan | `server/src/modules/plans/plans.test.ts` |
| E06 | ✅ | precio inválido: cero, negativo o no numérico | `server/src/modules/plans/plans.test.ts` |
| E07 | ✅ | duración inválida: menor a 1, decimal o texto | `server/src/modules/plans/plans.test.ts` |
| E08 | ✅ | prevención de planes duplicados en el mismo gimnasio | `server/src/modules/plans/plans.test.ts` |
| E09 | ✅ | duplicado con distinto formato (mayúsculas o espacios) | `server/src/modules/plans/plans.test.ts` |
| E10 | ✅ | la recepción solo ve planes activos en lectura: no puede crear, editar ni desactivar | `server/src/modules/plans/plans.test.ts` |
| E11 | ✅ | el mismo nombre de plan en distintos gimnasios no genera conflicto | `server/src/modules/plans/plans.test.ts` |
| E12 | ✅ | aislamiento: un dueño no ve ni modifica planes de otro gimnasio | `server/src/modules/plans/plans.test.ts` |
| E13 | ✅ | ante caída de red al guardar no pierde lo escrito y permite reintentar | `client/src/modules/plans/PlansPage.test.tsx` |

## HU-04 · GYM-13 · Registro y Consulta Rápida de Socios (13/13)

| # | Estado | Escenario | Prueba |
|---|---|---|---|
| E01 | ✅ | alta de socio: guarda, genera código único de check-in y queda Sin Membresía | `server/src/modules/members/members.test.ts` |
| E02 | ✅ | duplicado en el mismo gimnasio: impide el alta y muestra el perfil existente | `server/src/modules/members/members.test.ts` |
| E03 | ✅ | búsqueda rápida por nombre, documento o código y filtro por estado | `server/src/modules/members/members.test.ts` |
| E04 | ✅ | campos obligatorios vacíos: no guarda y señala cada campo | `server/src/modules/members/members.test.ts` |
| E05 | ✅ | formato de correo inválido | `server/src/modules/members/members.test.ts` |
| E06 | ✅ | formato de teléfono inválido | `server/src/modules/members/members.test.ts` |
| E07 | ✅ | búsqueda sin resultados muestra el mensaje y un acceso directo para registrar | `client/src/modules/members/MembersPage.test.tsx` |
| E08 | ✅ | duplicado con distinto formato de documento | `server/src/modules/members/members.test.ts` |
| E09 | ✅ | búsqueda tolerante a mayúsculas, acentos y espacios | `server/src/modules/members/members.test.ts` |
| E10 | ✅ | si falla el guardado no deja datos perdidos y permite reintentar | `client/src/modules/members/MembersPage.test.tsx` |
| E11 | ✅ | el mismo documento en otro gimnasio crea un socio independiente | `server/src/modules/members/members.test.ts` |
| E12 | ✅ | aislamiento de datos entre gimnasios | `server/src/modules/members/members.test.ts` |
| E13 | ✅ | si el código generado ya existe, genera otro automáticamente sin error | `server/src/modules/members/members.test.ts` |

## HU-05 · GYM-14 · Registro de Pagos y Actualización Automática de Vigencia (8/8)

| # | Estado | Escenario | Prueba |
|---|---|---|---|
| E01 | ✅ | pago de socio nuevo o vencido: la vigencia se cuenta desde la fecha de pago y llega el comprobante | `server/src/modules/payments/payments.test.ts` |
| E02 | ✅ | renovación anticipada: se acumulan los días sobre el vencimiento actual | `server/src/modules/payments/payments.test.ts` |
| E03 | ✅ | el monto sale del plan, no del cliente, y el pago guarda una copia histórica | `server/src/modules/payments/payments.test.ts` |
| E04 | ✅ | sin socio, plan activo o método: bloquea, señala los campos y no crea nada | `server/src/modules/payments/payments.test.ts` |
| E05 | ✅ | transferencia: referencia (máx. 50) asociada al pago y al comprobante | `server/src/modules/payments/payments.test.ts` |
| E06 | ✅ | idempotencia: reintentos con la misma clave no duplican el cobro ni suman días dos veces | `server/src/modules/payments/payments.test.ts` |
| E07 | ✅ | socio sin correo o falla del servicio de correo: el cobro se guarda y se avisa sin bloquear | `server/src/modules/payments/payments.test.ts` |
| E08 | ✅ | el semáforo pasa a Verde al instante y la vigencia cierra a las 23:59:59 hora local | `server/src/modules/payments/payments.test.ts` |

## HU-06 · GYM-16 · Corrección y Anulación Exclusiva de Pagos (7/7)

| # | Estado | Escenario | Prueba |
|---|---|---|---|
| E01 | ✅ | anulación con motivo: el pago queda Anulado (sin borrarse), fuera de los totales y con auditoría inmutable | `server/src/modules/payments/anulaciones.test.ts` |
| E02 | ✅ | al anular, la vigencia y el semáforo vuelven a lo que había antes de ese pago | `server/src/modules/payments/anulaciones.test.ts` |
| E03 | ✅ | ajuste manual de vencimiento: audita antes/después/motivo/usuario y no toca la caja | `server/src/modules/payments/anulaciones.test.ts` |
| E04 | ✅ | el motivo es obligatorio y descriptivo (mín. 10 caracteres) en anulaciones y ajustes | `server/src/modules/payments/anulaciones.test.ts` |
| E05 | ✅ | la recepción no ve los botones de anular | `client/src/modules/payments/PaymentHistoryPage.test.tsx` |
| E06 | ✅ | un pago anulado se distingue y muestra quién, cuándo y por qué, sin opción de volver a anular | `client/src/modules/payments/PaymentHistoryPage.test.tsx` |
| E07 | ✅ | regla LIFO: no se puede anular un pago antiguo si hay pagos posteriores | `server/src/modules/payments/anulaciones.test.ts` |

## HU-07 · GYM-17 · Reporte Filtrable de Ingresos (8/8)

| # | Estado | Escenario | Prueba |
|---|---|---|---|
| E01 | ✅ | auditoría de turno: hoy + un recepcionista muestra sus cobros y totales por método | `server/src/modules/reports/reports.test.ts` |
| E02 | ✅ | filtrar ingresos por rango de fechas (límites inclusivos en hora local) | `server/src/modules/reports/reports.test.ts` |
| E03 | ✅ | filtrar por método de pago | `server/src/modules/reports/reports.test.ts` |
| E04 | ✅ | consultar ingresos por turno | `server/src/modules/reports/reports.test.ts` |
| E05 | ✅ | consultar ingresos de un empleado | `server/src/modules/reports/reports.test.ts` |
| E06 | ✅ | sin pagos informa que no hay registros y muestra RD$0 | `client/src/modules/reports/ReportsPage.test.tsx` |
| E07 | ✅ | los pagos anulados no se suman al total del reporte | `server/src/modules/reports/reports.test.ts` |
| E08 | ✅ | el total general es la suma de los subtotales de efectivo y transferencia | `server/src/modules/reports/reports.test.ts` |

## HU-08 · GYM-19 · Declaración de Cierre de Turno (8/8)

| # | Estado | Escenario | Prueba |
|---|---|---|---|
| E01 | ✅ | cierre cuadrado: diferencia $0, estado Cuadrado y se bloquean nuevos movimientos del turno | `server/src/modules/cashup/cashup.test.ts` |
| E02 | ✅ | faltante de efectivo: diferencia negativa, nota guardada y alerta solo para el dueño | `server/src/modules/cashup/cashup.test.ts` |
| E03 | ✅ | sobrante de efectivo: diferencia positiva visible solo para el dueño | `server/src/modules/cashup/cashup.test.ts` |
| E04 | ✅ | turno sin cobros en efectivo: se puede cerrar declarando $0 | `server/src/modules/cashup/cashup.test.ts` |
| E05 | ✅ | el efectivo esperado ignora transferencias y pagos anulados | `server/src/modules/cashup/cashup.test.ts` |
| E06 | ✅ | la recepción solo ve fecha, hora y monto declarado de sus cierres, sin lo calculado ni la diferencia | `server/src/modules/cashup/cashup.test.ts` |
| E07 | ✅ | monto vacío o negativo: no cierra y pide un monto mayor o igual a cero | `server/src/modules/cashup/cashup.test.ts` |
| E08 | ✅ | no se puede cerrar dos veces el mismo turno | `server/src/modules/cashup/cashup.test.ts` |

## HU-09 · GYM-15 · Validación de Acceso Exprés con Semáforo (8/8)

| # | Estado | Escenario | Prueba |
|---|---|---|---|
| E01 | ✅ | estado Verde: acceso en menos de 1 segundo con nombre, vencimiento y asistencia registrada | `server/src/modules/checkin/checkin.test.ts` |
| E02 | ✅ | estado Amarillo (1 a 3 días): avisa cuántos días faltan, permite el acceso y lo registra | `server/src/modules/checkin/checkin.test.ts` |
| E03 | ✅ | Amarillo el día exacto del vencimiento: "vence hoy", último acceso vigente | `server/src/modules/checkin/checkin.test.ts` |
| E04 | ✅ | estado Rojo (vencida): muestra los días de atraso, bloquea y ofrece cobrar | `server/src/modules/checkin/checkin.test.ts` |
| E05 | ✅ | Rojo para un socio registrado sin pagos previos: "Sin membresía activa" | `server/src/modules/checkin/checkin.test.ts` |
| E06 | ✅ | socio inexistente: mensaje claro y el campo se limpia automáticamente | `client/src/modules/checkin/CheckinPage.test.tsx` |
| E07 | ✅ | con el campo vacío o solo espacios no consulta nada y mantiene el foco | `client/src/modules/checkin/CheckinPage.test.tsx` |
| E08 | ✅ | lecturas seguidas del mismo socio no duplican la asistencia | `server/src/modules/checkin/checkin.test.ts` |

## HU-10 · GYM-18 · Panel de Métricas Clave (KPIs) (6/6)

| # | Estado | Escenario | Prueba |
|---|---|---|---|
| E01 | ✅ | muestra las 4 tarjetas con sus valores | `client/src/modules/dashboard/DashboardPage.test.tsx` |
| E02 | ✅ | listado de cartera filtrable por estado o búsqueda, con teléfono, plan y días | `server/src/modules/dashboard/dashboard.test.ts` |
| E03 | ✅ | Ventas del Mes suma solo pagos válidos del mes calendario actual | `server/src/modules/dashboard/dashboard.test.ts` |
| E04 | ✅ | Check-ins del Día cuenta solo accesos permitidos y se reinicia a las 00:00 locales | `server/src/modules/dashboard/dashboard.test.ts` |
| E05 | ✅ | al tocar la tarjeta de morosos filtra el listado en Rojo | `client/src/modules/dashboard/DashboardPage.test.tsx` |
| E06 | ✅ | gimnasio sin datos: tarjetas en 0, RD$0.00 y mensaje de socios vacío | `client/src/modules/dashboard/DashboardPage.test.tsx` |
