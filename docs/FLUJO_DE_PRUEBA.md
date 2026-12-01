# Flujo de prueba manual — desde el registro

Recorrido de punta a punta del MVP **empezando desde cero** (sin datos de demo), pensado para ejecutarlo en ~30 minutos y comprobar las 10 historias de usuario. Cada paso indica qué hacer y qué debes ver.

> Si solo quieres mostrar la app con datos ya cargados, usa `npm run demo` y el guion del [README](../README.md). Este documento es para **probar**, no para exponer.

---

## 0. Preparación

### 0.1 Base de datos limpia
Detén cualquier servidor en marcha y borra la base:

```powershell
Remove-Item server/data/gymdeal.db* -Force -ErrorAction SilentlyContinue
npm install
npm run dev
```

- Web: http://localhost:5173
- API: http://localhost:3000/api/health → `{"ok":true,...}`

### 0.2 Dos sesiones al mismo tiempo
La sesión se guarda en el navegador por dirección, así que **no puedes ser dueño y recepción en la misma ventana**. Usa:

| Ventana | Rol |
|---|---|
| Ventana normal | **DUEÑO** |
| Ventana de incógnito (u otro navegador) | **RECEPCIÓN** |

### 0.3 Datos que usarás

| Dato | Valor |
|---|---|
| Gimnasio / dueño | `Mi Gym` · `Dueño Prueba` · `dueno@migym.com` · `809-555-1234` · contraseña `Segura123` |
| Plan 1 | `Mensualidad General` · 30 días · RD$ 1500 |
| Plan 2 | `Quincena` · 15 días · RD$ 800 |
| Recepcionista | `Rita Recepción` · `rita@migym.com` · contraseña temporal `Temporal123` (la cambiará a `Recepcion123`) |
| Socios | `Ana Prueba` `001-1111111-1` · `Beto Prueba` `001-2222222-2` · `Carla Prueba` `001-3333333-3` · `Dani Prueba` `001-4444444-4` · `Eva Prueba` `001-5555555-5` (correo `<nombre>@mail.com`, teléfono `809-555-0000`) |

> Los correos no salen a Internet: se leen en **Bandeja dev** → http://localhost:5173/dev/bandeja (botón *Actualizar*).

---

## 1. Registro y activación del gimnasio (HU-01)

Ventana **DUEÑO**, http://localhost:5173 → *Registra tu gimnasio*.

| # | Acción | Debes ver |
|---|---|---|
| 1.1 | Pulsa **Crear cuenta** con todo vacío | Error bajo **cada** campo; no se crea nada |
| 1.2 | Correo `juan@` y teléfono `abc123` | Mensajes de formato de correo y de teléfono |
| 1.3 | Contraseña `corta1A`, luego `sinmayuscula1`, luego `SinNumeroAqui` | Mensaje con la política: 8 caracteres, una mayúscula, un número |
| 1.4 | Registra con los datos de **0.3** | Pantalla **¡Cuenta creada!** con tu correo |
| 1.5 | Repite el registro con el mismo correo | "El correo ya está en uso" |
| 1.6 | Repite con ` DUENO@MiGym.com ` (mayúsculas y espacios) | También "ya está en uso" (se normaliza) |
| 1.7 | Ve a **Ingresar** e intenta entrar | Aviso de que debes confirmar el correo + botón **Reenviar enlace de verificación** |
| 1.8 | Pulsa reenviar → abre **Bandeja dev** | Hay **2** correos de verificación; el más nuevo arriba |
| 1.9 | Abre el enlace del correo **viejo** | "Ya no es válido porque solicitaste uno nuevo" + opción de reenviar |
| 1.10 | Abre el enlace del correo **nuevo** | "¡Correo confirmado!" |
| 1.11 | Vuelve a abrir ese mismo enlace | "Este enlace ya fue utilizado" |
| 1.12 | Inicia sesión con contraseña incorrecta, y luego con un correo inexistente | **El mismo** mensaje: "Correo o contraseña incorrectos" (no revela si el correo existe) |
| 1.13 | Inicia sesión correctamente | Entras como **Dueño · Mi Gym** y caes en el **Dashboard** |
| 1.14 | (Opcional) En otra ventana registra otro gimnasio llamado también `Mi Gym` con otro correo | Se permite: es un gimnasio independiente |

> Lo del vencimiento de 24 h del enlace no se puede esperar a mano: lo cubre una prueba automática (`HU-01 E08`).

---

## 2. Dashboard vacío (HU-10 · escenario "sin datos")

Ventana **DUEÑO** → *Dashboard*.

- [ ] 4 tarjetas en **0** y **Ventas del mes: RD$0.00**
- [ ] El listado dice **"Aún no tienes socios registrados"**, sin errores

---

## 3. Planes (HU-03)

Ventana **DUEÑO** → *Planes*.

| # | Acción | Debes ver |
|---|---|---|
| 3.1 | **Crear plan** con todo vacío | Errores en nombre, duración y precio |
| 3.2 | Precio `0`, `-500`, `mil`; luego duración `0`, `15.5`, `quince` | Errores: "monto numérico mayor a cero" y "número entero de días mayor o igual a 1" |
| 3.3 | Crea `Mensualidad General` · 30 · 1500 | Mensaje de éxito; aparece **Activo** con RD$1,500.00 |
| 3.4 | Crea `Quincena` · 15 · 800 | Aparece en la lista |
| 3.5 | Intenta crear `  mensualidad   GENERAL  ` | Rechazado: "Ya existe un plan con ese nombre" |
| 3.6 | Crea un plan `Promo` · 30 · 1000 y pulsa **Desactivar** | Queda **Inactivo** |
| 3.7 | Pulsa **Reactivar** en `Promo` | Vuelve a **Activo** |
| 3.8 | Vuelve a **Desactivar** `Promo` (para la sección 6) | Inactivo |

---

## 4. Equipo / recepcionistas (HU-02)

Ventana **DUEÑO** → *Equipo*.

| # | Acción | Debes ver |
|---|---|---|
| 4.1 | **Crear cuenta** vacío | Errores en nombre, correo y contraseña temporal |
| 4.2 | Crea `Rita Recepción` · `rita@migym.com` · `Temporal123` | Éxito; aparece **Activa** con la etiqueta *Contraseña temporal* |
| 4.3 | Intenta otra cuenta con `rita@migym.com` y con `dueno@migym.com` | "El correo ya está en uso" en ambos |
| 4.4 | Crea 2 recepcionistas más (`r2@migym.com`, `r3@migym.com`) | La **tercera** cuenta se crea. Con la **cuarta** (`r4@migym.com`) verás: "Tu plan permite hasta 3 cuentas de recepción activas" |
| 4.5 | **Desactiva** `r3@migym.com` y luego **Reactívala** | Estado cambia sin errores (respeta el límite) |
| 4.6 | Mira la fila del dueño | **No** tiene botón Desactivar |

---

## 5. Primer ingreso de recepción (HU-02)

Ventana **RECEPCIÓN** (incógnito) → **Ingresar** con `rita@migym.com` / `Temporal123`.

| # | Acción | Debes ver |
|---|---|---|
| 5.1 | Entras | Te lleva a **Cambiar contraseña** con aviso de contraseña temporal |
| 5.2 | Escribe una nueva contraseña débil (`abc`) | Error de política |
| 5.3 | Pon la misma temporal como nueva | "Debe ser distinta a la actual" |
| 5.4 | Cambia a `Recepcion123` | Entras a **Check-in** |
| 5.5 | Mira el menú | Solo: **Socios · Cobros · Historial · Check-in · Mi turno**. **Sin** Dashboard, Planes, Equipo ni Ingresos |
| 5.6 | Escribe en la barra `http://localhost:5173/planes` | Te redirige: no puedes entrar |

---

## 6. Socios (HU-04)

Cualquiera de las dos ventanas (aquí: **RECEPCIÓN** → *Socios*).

| # | Acción | Debes ver |
|---|---|---|
| 6.1 | Búsqueda de algo inexistente (`zzz`) | **"No se encontraron socios"** + botón **Registrar nuevo socio** |
| 6.2 | Registra con campos vacíos | Errores por campo |
| 6.3 | Correo `juan@` / teléfono `abc` | Errores de formato |
| 6.4 | Registra a **Ana Prueba** (`001-1111111-1`) | Mensaje con su **código de check-in** de 6 caracteres. Anótalo |
| 6.5 | Registra a Beto, Carla, Dani y Eva con los datos de 0.3 | Cada uno con su código. **Anota los 5 códigos** |
| 6.6 | Intenta registrar otro socio con documento `001-1111111-1`, luego `00111111111` y ` 001 1111111 1 ` | "Ya existe el socio **Ana Prueba**" con botón **Ver perfil** |
| 6.7 | Busca `ana`, `ANA`, `001-3333333-3` y el código de Carla | Cada búsqueda encuentra al socio correcto (ignora mayúsculas y acentos) |
| 6.8 | Todos aparecen en **Rojo · Sin membresía activa** | ✔ |
| 6.9 | Ventana **DUEÑO** → *Socios* | Mismos socios; además el dueño ve **Ajustar vencimiento** (recepción no) |

---

## 7. Cobros y vigencia (HU-05)

Ventana **RECEPCIÓN** → *Cobros*.

| # | Acción | Debes ver |
|---|---|---|
| 7.1 | Entra a Cobros | Aviso **"No tienes un turno abierto"** y botón **Confirmar cobro deshabilitado** |
| 7.2 | Pulsa **Iniciar turno** | Aviso azul "Turno abierto desde…"; el botón de cobro se habilita |
| 7.3 | Intenta confirmar sin elegir socio/plan | Errores en socio y plan; no se crea nada |
| 7.4 | Busca **Ana**, selecciónala; elige `Mensualidad General` | El **Monto** muestra `RD$1,500.00` y es de **solo lectura** |
| 7.5 | Confirma en **Efectivo** | "Cobro registrado · RD$1,500.00 · vigencia hasta **hoy + 30 días** (23:59)" y semáforo **Verde** |
| 7.6 | Mira *Últimos pagos de Ana* | 1 pago con tu nombre en "Cobró" |
| 7.7 | Cobra a **Beto** `Quincena` por **Transferencia** | Aparece el campo **Referencia / banco** (máx. 50). Escribe `Popular 5521`. Vigencia = **hoy + 15** |
| 7.8 | Cobra **otra vez a Ana** `Mensualidad General` en efectivo | Vigencia = **hoy + 60** (se **acumulan** los días, no se pierden) |
| 7.9 | Cobra a **Carla** `Mensualidad General` en efectivo, pulsando **Confirmar cobro** **dos veces rápido** | Se registra **un solo** cobro (el botón pasa a "Procesando…"). Carla: Verde, vigencia hoy + 30 |
| 7.10 | Verifica en *Historial* (DUEÑO) que Carla tiene **1** pago | Sin duplicados |
| 7.11 | Abre **Bandeja dev** | Hay un **COMPROBANTE** por cada cobro (4 en total): monto, plan, método, referencia (el de Beto) y vigencia |
| 7.12 | Ventana **DUEÑO** → *Planes*: cambia `Mensualidad General` a **1800** | En *Historial*, los pagos anteriores **siguen en RD$1,500.00** |
| 7.13 | Desactiva `Mensualidad General` y mira *Cobros* en RECEPCIÓN | El plan ya no aparece para cobrar; el historial y la vigencia de Ana siguen intactos |
| 7.14 | **Reactiva** `Mensualidad General` y déjalo en **1500** | Listo para el resto de la prueba |

**Estado esperado ahora:** Ana (Verde, +60 días) · Beto (Verde, +15) · Carla (Verde, +30) · Dani y Eva (Rojo, sin membresía). Efectivo cobrado por Rita: **RD$ 4,500** (3 × 1,500); transferencia: RD$ 800.

---

## 8. Check-in con semáforo (HU-09)

Ventana **RECEPCIÓN** → *Check-in*. (Usa los códigos anotados; también sirve el documento.)

| # | Acción | Debes ver |
|---|---|---|
| 8.1 | Pulsa Enter con el campo vacío, y luego con solo espacios | Mensaje "Ingresa un documento o código válido"; **no** consulta y el cursor sigue en el campo |
| 8.2 | Código de **Ana** | Panel **VERDE · Pase** con su nombre y vencimiento; el campo se limpia solo |
| 8.3 | Escanea a Ana otra vez de inmediato | "Asistencia ya registrada hace unos instantes" (no duplica) |
| 8.4 | Documento de **Beto** (`001-2222222-2`) | Verde (también funciona por documento) |
| 8.5 | Código de **Dani** (sin pagos) | Panel **ROJO · Sin membresía activa** + botón **Cobrar ahora** |
| 8.6 | Pulsa **Cobrar ahora** | Abre *Cobros* con Dani ya seleccionada (no cobres todavía) |
| 8.7 | Escribe `ZZZZZZ` | "Socio no encontrado" y el campo se limpia |

---

## 9. Cierre de turno (HU-08)

Ventana **RECEPCIÓN** → *Mi turno*.

| # | Acción | Debes ver |
|---|---|---|
| 9.1 | Cierra con el campo vacío, con `-100` y con `abc` | Error "monto válido mayor o igual a cero"; el turno sigue abierto |
| 9.2 | Declara **4350** y la nota `Vuelto de más` → **Cerrar turno** | "Turno cerrado. Efectivo declarado: **RD$4,350.00**" — **sin** esperado ni diferencia |
| 9.3 | Mira *Mis cierres* | Solo fecha/hora y monto declarado |
| 9.4 | Ve a *Cobros* | Vuelve el aviso "No tienes un turno abierto" (el turno cerrado ya no admite cobros) |
| 9.5 | Ventana **DUEÑO** → *Mi turno* → *Cierres de turno* | Rita: Declarado 4,350 · **Esperado 4,500** · **Faltante −RD$150** · nota. La transferencia **no** entró en el cálculo |
| 9.6 | (Prueba aparte) Inicia otro turno de Rita y ciérralo en **0** | Se permite: turno sin cobros, "Cuadrado" para el dueño |

---

## 10. Reporte de ingresos (HU-07)

Ventana **DUEÑO** → *Ingresos*.

| # | Acción | Debes ver |
|---|---|---|
| 10.1 | Vista inicial (hoy) | Efectivo **RD$4,500** · Transferencia **RD$800** · **Total RD$5,300** · 4 cobros |
| 10.2 | Filtra **Método = Transferencia** | Solo el cobro de Beto; total RD$800 |
| 10.3 | Filtra **Empleado = Rita** | Los 4 cobros |
| 10.4 | Elige el **Turno** de Rita | Solo los cobros de ese turno |
| 10.5 | Pon un rango de fechas del pasado (ej. enero) | "No hay registros" y totales **RD$0.00** |
| 10.6 | Ventana RECEPCIÓN: abre `http://localhost:5173/reportes` | Te redirige: no tiene acceso |

---

## 11. Anulaciones y ajustes (HU-06)

Ventana **DUEÑO** → *Historial*. (Para probar la regla del último pago, Ana tiene **2** pagos.)

| # | Acción | Debes ver |
|---|---|---|
| 11.1 | Ventana RECEPCIÓN → *Historial* | Ve los pagos pero **sin botón Anular** |
| 11.2 | DUEÑO: **Anular** el **primer** pago de Ana, motivo `Prueba de orden` | Rechazo: "Anula primero el pago más reciente" (regla de orden inverso) |
| 11.3 | **Anular** el pago de **Carla** con motivo `corto` | Error: "motivo descriptivo (mínimo 10 caracteres)" |
| 11.4 | Anular el pago de Carla con `Cobrado por error de digitación` | Fila tachada con **Anulado por Dueño Prueba el… · Motivo…**; ya no tiene botón |
| 11.5 | Mira *Socios* → Carla | Volvió a **Rojo · Sin membresía activa** |
| 11.6 | Ve a *Ingresos* | Total **RD$ 3,800** (el anulado no suma): efectivo 3,000 + transferencia 800 |
| 11.7 | Check-in de Carla | Ahora **Rojo** |
| 11.8 | *Socios* → **Ajustar vencimiento** de **Beto**: fecha **= hoy**, motivo `Prueba vence hoy` | Beto pasa a **Amarillo · Vence hoy** |
| 11.9 | Ajusta a **Eva**: fecha **hoy − 5 días**, motivo `Prueba de mora` | Eva en Rojo: **Vencida hace 5 días** |
| 11.10 | Ajusta a **Ana**: fecha **hoy + 2** | Ana en **Amarillo · Vence en 2 días** |
| 11.11 | Intenta ajustar con motivo vacío o de 5 letras | Error en el campo motivo; no cambia nada |
| 11.12 | *Ingresos* de nuevo | El total **no cambió** (los ajustes no tocan la caja) |
| 11.13 | Intenta anular el segundo pago de Ana (ahora hay un ajuste posterior) | Rechazo: hay movimientos posteriores |

---

## 12. Semáforo con los estados nuevos (HU-09, otra vez)

Ventana **RECEPCIÓN** → *Check-in*:

| Socio | Resultado esperado |
|---|---|
| **Ana** (vence en 2 días) | **AMARILLO** · "Membresía vence en 2 días" — permite el acceso |
| **Beto** (vence hoy) | **AMARILLO** · "Membresía vence hoy" — permite el acceso |
| **Eva** (vencida) | **ROJO** · "5 días de atraso" + **Cobrar ahora** |
| **Carla**, **Dani** | **ROJO** · "Sin membresía activa" |

---

## 13. Dashboard con datos (HU-10)

Ventana **DUEÑO** → *Dashboard* (se actualiza solo cada 15 s).

- [ ] **Socios activos: 2** (Ana y Beto: Amarillo)
- [ ] **Morosos: 3** (Carla, Dani, Eva)
- [ ] **Ventas del mes: RD$ 3,800** (el pago anulado no cuenta; si hoy es día 1 del mes, es lo cobrado hoy)
- [ ] **Check-ins del día:** cuenta solo los accesos *permitidos* (Verde y Amarillo) que registraste; los Rojo y "no encontrado" no suman
- [ ] Clic en la tarjeta **Morosos** → el listado se filtra en **Rojo**, ordenado de mayor a menor atraso: **Eva (5 días)** primero; luego Carla y Dani (sin membresía) al final
- [ ] Filtra por **Amarillo** y busca por nombre/documento; cada fila muestra teléfono, plan, vencimiento y días

---

## 14. Aislamiento entre gimnasios (HU-01, 03, 04, 05…)

1. En una **tercera** ventana (otro perfil) regístrate como otro gimnasio: `dueno@otro.com` (confirma el correo en *Bandeja dev*).
2. Revisa *Socios*, *Planes*, *Equipo*, *Historial* e *Ingresos*.

- [ ] Todo aparece **vacío**: no ves nada de *Mi Gym*
- [ ] El código de check-in de un socio de *Mi Gym* aquí da **"Socio no encontrado"**
- [ ] Puedes crear un plan llamado `Mensualidad General` y un socio con documento `001-1111111-1` **sin conflicto**

---

## 15. Desactivar a una recepcionista con sesión abierta (HU-02)

1. Ventana **RECEPCIÓN** (Rita) logueada, en cualquier pantalla.
2. Ventana **DUEÑO** → *Equipo* → **Desactivar** a Rita.
3. En la ventana de Rita, pulsa cualquier opción del menú.

- [ ] La petición falla y vuelves al login (la sesión abierta es rechazada)
- [ ] Rita no puede volver a entrar: "Tu cuenta está desactivada"
- [ ] En *Historial* e *Ingresos* sus cobros **siguen con su nombre**
- [ ] El dueño la **Reactiva** y puede volver a entrar

---

## Anexo A — Fallo del correo (HU-05 · comprobante)

Reinicia solo la API con el servicio de correo "caído":

```powershell
$env:MAIL_FAIL = '1'; npm run dev -w server
```

Con el cliente corriendo aparte (`npm run dev -w client`), cobra a **Dani**:

- [ ] El cobro **se registra** y Dani queda en Verde
- [ ] Aparece un aviso amarillo: *"El cobro se registró correctamente, pero el comprobante no pudo enviarse…"*
- [ ] En *Bandeja dev* el comprobante figura como **FALLIDO**

Para volver a lo normal, quita la variable (`Remove-Item Env:MAIL_FAIL`) y reinicia.

## Anexo B — Qué cubre este flujo

| Historia | Secciones |
|---|---|
| HU-01 Registro y activación | 1, 14 |
| HU-02 Cuentas de recepción y permisos | 4, 5, 15 (+ menús en 5.5, 10.6, 11.1) |
| HU-03 Planes | 3, 7.12–7.14 |
| HU-04 Socios | 6 |
| HU-05 Pagos y vigencia | 7, Anexo A |
| HU-06 Anulaciones y ajustes | 11 |
| HU-07 Reporte de ingresos | 10, 11.6 |
| HU-08 Cierre de turno | 9 |
| HU-09 Check-in con semáforo | 8, 12 |
| HU-10 Dashboard | 2, 13 |

Para la verificación **automatizada** de los 96 escenarios (incluidos los que no se pueden probar a mano, como el vencimiento a las 24 h o el cambio de día a las 00:00):

```bash
npm test
npm run scenarios:check   # → Escenarios cubiertos: 96/96
```
