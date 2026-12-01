# GymDeal

SaaS para gimnasios: registro autónomo, planes, socios, cobros con vigencia automática, check-in con semáforo, anulaciones con auditoría, reporte de ingresos, cierre de turno y dashboard de KPIs.

## Requisitos
- Node.js ≥ 24 (probado con 26) y npm

## Comandos
```bash
npm install
npm run dev              # API en :3000 y web en :5173
npm test                 # tests del servidor y del cliente
npm run lint             # incluye los límites entre módulos
npm run typecheck
npm run scenarios        # genera docs/SCENARIOS.md (matriz escenario → test)
```

## Documentación
- [Arquitectura](docs/ARCHITECTURE.md)
- [Matriz de escenarios](docs/SCENARIOS.md)

## Flujo de trabajo
`main` siempre estable. Una rama por historia (`feature/GYM-<n>-<slug>`), commits `feat(GYM-<n>): …`, merge `--no-ff`.
