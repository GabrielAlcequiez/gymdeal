# Matriz de escenarios → pruebas

> Generado por `npm run scenarios`. No editar a mano.
**Cobertura: 20/96 escenarios.**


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

## HU-02 · GYM-11 · Gestión de Cuentas de Recepción y Restricción de Permisos (8/13)

| # | Estado | Escenario | Prueba |
|---|---|---|---|
| E01 | ✅ | creación de recepcionista: inicia sesión únicamente dentro del gimnasio del dueño | `server/src/modules/identity/recepcion.test.ts` |
| E02 | ❌ | sin cobertura | |
| E03 | ✅ | campos obligatorios vacíos al crear recepcionista | `server/src/modules/identity/recepcion.test.ts` |
| E04 | ✅ | correo duplicado en este gimnasio o en cualquier otro | `server/src/modules/identity/recepcion.test.ts` |
| E05 | ✅ | límite de cuentas de recepción según el plan: bloquea crear y reactivar | `server/src/modules/identity/recepcion.test.ts` |
| E06 | ✅ | la contraseña temporal debe cambiarse antes de usar cualquier otra función | `server/src/modules/identity/recepcion.test.ts` |
| E07 | ❌ | sin cobertura | |
| E08 | ❌ | sin cobertura | |
| E09 | ❌ | sin cobertura | |
| E10 | ✅ | desactivar recepcionista: no inicia sesión y una sesión abierta es rechazada | `server/src/modules/identity/recepcion.test.ts` |
| E11 | ❌ | sin cobertura | |
| E12 | ✅ | reactivación de recepcionista dentro del límite del plan | `server/src/modules/identity/recepcion.test.ts` |
| E13 | ✅ | el dueño no puede desactivarse a sí mismo | `server/src/modules/identity/recepcion.test.ts` |

## HU-03 · GYM-12 · Configuración de Planes de Membresía (0/13)

| # | Estado | Escenario | Prueba |
|---|---|---|---|
| E01 | ❌ | sin cobertura | |
| E02 | ❌ | sin cobertura | |
| E03 | ❌ | sin cobertura | |
| E04 | ❌ | sin cobertura | |
| E05 | ❌ | sin cobertura | |
| E06 | ❌ | sin cobertura | |
| E07 | ❌ | sin cobertura | |
| E08 | ❌ | sin cobertura | |
| E09 | ❌ | sin cobertura | |
| E10 | ❌ | sin cobertura | |
| E11 | ❌ | sin cobertura | |
| E12 | ❌ | sin cobertura | |
| E13 | ❌ | sin cobertura | |

## HU-04 · GYM-13 · Registro y Consulta Rápida de Socios (0/13)

| # | Estado | Escenario | Prueba |
|---|---|---|---|
| E01 | ❌ | sin cobertura | |
| E02 | ❌ | sin cobertura | |
| E03 | ❌ | sin cobertura | |
| E04 | ❌ | sin cobertura | |
| E05 | ❌ | sin cobertura | |
| E06 | ❌ | sin cobertura | |
| E07 | ❌ | sin cobertura | |
| E08 | ❌ | sin cobertura | |
| E09 | ❌ | sin cobertura | |
| E10 | ❌ | sin cobertura | |
| E11 | ❌ | sin cobertura | |
| E12 | ❌ | sin cobertura | |
| E13 | ❌ | sin cobertura | |

## HU-05 · GYM-14 · Registro de Pagos y Actualización Automática de Vigencia (0/8)

| # | Estado | Escenario | Prueba |
|---|---|---|---|
| E01 | ❌ | sin cobertura | |
| E02 | ❌ | sin cobertura | |
| E03 | ❌ | sin cobertura | |
| E04 | ❌ | sin cobertura | |
| E05 | ❌ | sin cobertura | |
| E06 | ❌ | sin cobertura | |
| E07 | ❌ | sin cobertura | |
| E08 | ❌ | sin cobertura | |

## HU-06 · GYM-16 · Corrección y Anulación Exclusiva de Pagos (0/7)

| # | Estado | Escenario | Prueba |
|---|---|---|---|
| E01 | ❌ | sin cobertura | |
| E02 | ❌ | sin cobertura | |
| E03 | ❌ | sin cobertura | |
| E04 | ❌ | sin cobertura | |
| E05 | ❌ | sin cobertura | |
| E06 | ❌ | sin cobertura | |
| E07 | ❌ | sin cobertura | |

## HU-07 · GYM-17 · Reporte Filtrable de Ingresos (0/8)

| # | Estado | Escenario | Prueba |
|---|---|---|---|
| E01 | ❌ | sin cobertura | |
| E02 | ❌ | sin cobertura | |
| E03 | ❌ | sin cobertura | |
| E04 | ❌ | sin cobertura | |
| E05 | ❌ | sin cobertura | |
| E06 | ❌ | sin cobertura | |
| E07 | ❌ | sin cobertura | |
| E08 | ❌ | sin cobertura | |

## HU-08 · GYM-19 · Declaración de Cierre de Turno (0/8)

| # | Estado | Escenario | Prueba |
|---|---|---|---|
| E01 | ❌ | sin cobertura | |
| E02 | ❌ | sin cobertura | |
| E03 | ❌ | sin cobertura | |
| E04 | ❌ | sin cobertura | |
| E05 | ❌ | sin cobertura | |
| E06 | ❌ | sin cobertura | |
| E07 | ❌ | sin cobertura | |
| E08 | ❌ | sin cobertura | |

## HU-09 · GYM-15 · Validación de Acceso Exprés con Semáforo (0/8)

| # | Estado | Escenario | Prueba |
|---|---|---|---|
| E01 | ❌ | sin cobertura | |
| E02 | ❌ | sin cobertura | |
| E03 | ❌ | sin cobertura | |
| E04 | ❌ | sin cobertura | |
| E05 | ❌ | sin cobertura | |
| E06 | ❌ | sin cobertura | |
| E07 | ❌ | sin cobertura | |
| E08 | ❌ | sin cobertura | |

## HU-10 · GYM-18 · Panel de Métricas Clave (KPIs) (0/6)

| # | Estado | Escenario | Prueba |
|---|---|---|---|
| E01 | ❌ | sin cobertura | |
| E02 | ❌ | sin cobertura | |
| E03 | ❌ | sin cobertura | |
| E04 | ❌ | sin cobertura | |
| E05 | ❌ | sin cobertura | |
| E06 | ❌ | sin cobertura | |
