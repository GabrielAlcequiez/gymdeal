import { describe, expect, it } from 'vitest';
import { dateLabel, dateTimeLabel, money } from './format.ts';

describe('format', () => {
  it('muestra montos en RD$', () => {
    expect(money(150000)).toBe('RD$1,500.00');
    expect(money(0)).toBe('RD$0.00');
  });
  it('formatea fechas locales', () => {
    expect(dateLabel('2026-12-02')).toBe('02/12/2026');
    expect(dateLabel(null)).toBe('—');
  });
  it('convierte ISO UTC a hora de Santo Domingo', () => {
    expect(dateTimeLabel('2026-12-02T14:05:00.000Z')).toContain('10:05');
  });
});
