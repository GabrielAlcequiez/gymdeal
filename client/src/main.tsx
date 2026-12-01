import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { App } from './app/App.tsx';
import { AuthProvider } from './shared/auth.tsx';
import './shared/styles.css';
import { applyTheme, preferredTheme } from './shared/theme.ts';

applyTheme(preferredTheme()); // antes del primer render: evita el parpadeo de tema

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
);
