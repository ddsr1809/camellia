// @ts-check
import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import globals from 'globals';
import tseslint from 'typescript-eslint';

/** Módulos nativos: solo `packages/platform` puede usarlos (ver docs/adr/0003). */
const NATIVE_MODULES = [
  '@capacitor/*',
  '@capacitor-community/*',
  '@capacitor-firebase/*',
  '@revenuecat/*',
];

export default tseslint.config(
  {
    ignores: [
      '**/node_modules/**',
      '**/dist/**',
      '**/coverage/**',
      'art-source/**',
      'apps/client/public/**',
      'apps/client/android/**',
      'apps/client/ios/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommendedTypeChecked,
  {
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      eqeqeq: ['error', 'smart'],
      'no-console': ['warn', { allow: ['warn', 'error', 'info'] }],
    },
  },
  {
    // Scripts de Node (tools/, configuración): sin reglas con tipos.
    files: ['**/*.js', '**/*.mjs', '**/*.cjs'],
    extends: [tseslint.configs.disableTypeChecked],
    languageOptions: { globals: { ...globals.node } },
    rules: { 'no-console': 'off' },
  },
  {
    // core es lógica pura: solo imports relativos, sin dependencias (docs/adr/0002).
    files: ['packages/core/src/**/*.ts'],
    ignores: ['packages/core/src/**/*.test.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '^(?!\\.{1,2}/)',
              message: '@mahjong/core no puede tener dependencias: usa solo imports relativos.',
            },
          ],
        },
      ],
    },
  },
  {
    // El juego nunca llama a plugins nativos directamente: pasa por @mahjong/platform.
    files: ['apps/**/*.ts', 'packages/content/src/**/*.ts', 'packages/protocol/src/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: NATIVE_MODULES,
              message: 'Usa las interfaces de @mahjong/platform en lugar de plugins nativos.',
            },
          ],
        },
      ],
    },
  },
  prettier,
);
