import type { RouteObject } from 'react-router-dom';

export interface NavItem {
  to: string;
  label: string;
  /** Quién ve el enlace: visitantes, cualquier usuario con sesión (default) o un rol. */
  for?: 'guest' | 'user' | 'OWNER' | 'RECEPCION';
}

/** Contrato que cumple cada módulo del cliente: navegación + rutas. */
export interface ClientModule {
  nav?: NavItem[];
  routes: RouteObject[];
}
