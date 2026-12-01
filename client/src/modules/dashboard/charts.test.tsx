import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { SalesChart, StatusBar } from './charts.tsx';

const days = [
  { date: '2026-11-26', cents: 0 },
  { date: '2026-11-27', cents: 150000 },
  { date: '2026-11-28', cents: 0 },
  { date: '2026-11-29', cents: 80000 },
  { date: '2026-11-30', cents: 230000 },
  { date: '2026-12-01', cents: 0 },
  { date: '2026-12-02', cents: 150000 },
];

describe('StatusBar', () => {
  it('muestra una leyenda con el conteo y el porcentaje de cada color', () => {
    render(<StatusBar counts={{ VERDE: 5, AMARILLO: 2, ROJO: 3 }} />);
    const bar = screen.getByRole('img');
    expect(bar).toHaveAccessibleName(/5 Verde · al día, 2 Amarillo · por vencer, 3 Rojo/);
    expect(screen.getByText('(50%)')).toBeInTheDocument();
    expect(screen.getByText('(30%)')).toBeInTheDocument();
  });

  it('sin socios muestra el mensaje vacío en lugar de una barra', () => {
    render(<StatusBar counts={{ VERDE: 0, AMARILLO: 0, ROJO: 0 }} />);
    expect(screen.getByText('Aún no tienes socios registrados')).toBeInTheDocument();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });
});

describe('SalesChart', () => {
  it('describe el total y el día más alto para lectores de pantalla', () => {
    render(<SalesChart days={days} />);
    expect(screen.getByRole('img')).toHaveAccessibleName(/RD\$6,100\.00 en total.*30\/11\/2026, RD\$2,300\.00/);
  });

  it('al pasar sobre una columna muestra el tooltip con fecha y monto', () => {
    render(<SalesChart days={days} />);
    fireEvent.mouseEnter(screen.getByLabelText('27/11/2026: RD$1,500.00'));
    expect(screen.getByRole('status')).toHaveTextContent('27/11/2026');
    expect(screen.getByRole('status')).toHaveTextContent('RD$1,500.00');
    fireEvent.mouseLeave(screen.getByLabelText('27/11/2026: RD$1,500.00'));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('ofrece los mismos datos en una tabla', () => {
    render(<SalesChart days={days} />);
    expect(screen.getByText('Ver datos en tabla')).toBeInTheDocument();
    expect(screen.getAllByRole('row')).toHaveLength(8); // encabezado + 7 días
  });

  it('sin ventas muestra el mensaje vacío', () => {
    render(<SalesChart days={days.map((d) => ({ ...d, cents: 0 }))} />);
    expect(screen.getByText('Sin ventas en los últimos 7 días')).toBeInTheDocument();
  });
});
