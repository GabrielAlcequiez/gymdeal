import { afterEach, describe, expect, it, vi } from 'vitest';
import { applyTheme, currentTheme, preferredTheme, toggleTheme } from './theme.ts';

afterEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset.theme;
  vi.unstubAllGlobals();
});

describe('theme', () => {
  it('sin preferencia guardada sigue al sistema operativo', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    expect(preferredTheme()).toBe('dark');
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    expect(preferredTheme()).toBe('light');
  });

  it('la preferencia guardada gana sobre el sistema', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    localStorage.setItem('gymdeal.theme', 'light');
    expect(preferredTheme()).toBe('light');
  });

  it('alternar cambia el atributo data-theme y lo recuerda', () => {
    applyTheme('light');
    expect(toggleTheme()).toBe('dark');
    expect(currentTheme()).toBe('dark');
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(localStorage.getItem('gymdeal.theme')).toBe('dark');
    expect(toggleTheme()).toBe('light');
  });
});
