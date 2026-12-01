import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';

/**
 * Límites de la arquitectura modular:
 *  - un módulo solo puede importar otro módulo a través de su `index.ts`
 *    (`../otro/index.ts`), nunca de sus archivos internos;
 *  - `shared/` nunca importa de `modules/`.
 */
export default tseslint.config(
  { ignores: ['**/node_modules/**', '**/dist/**', 'docs/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
    },
  },
  {
    files: ['server/src/modules/*/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              // ../otro/archivo.ts prohibido; ../otro/index.ts y ../../shared/... permitidos
              regex: '^\\.\\./(?!\\.)[^/]+/(?!index\\.tsx?$).+',
              message: 'Importa otros módulos solo por su index.ts (API pública).',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['server/src/shared/**/*.ts'],
    ignores: ['server/src/shared/testing/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: [{ group: ['**/modules/**'], message: 'shared/ no puede depender de modules/.' }] },
      ],
    },
  },
  {
    files: ['client/src/modules/*/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '^\\.\\./(?!\\.)[^/]+/(?!index\\.tsx?$).+',
              message: 'Importa otros módulos solo por su index.',
            },
          ],
        },
      ],
    },
  },
);
