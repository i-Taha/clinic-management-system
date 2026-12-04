// ESLint flat config. Naming rules enforce the constitution (Article 5, G-27):
//   variables/params/properties camelCase, functions & methods PascalCase,
//   types/classes PascalCase, global constants UPPER_SNAKE_CASE.
import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import security from 'eslint-plugin-security';
import globals from 'globals';

const namingRules = [
  'error',
  { selector: 'default', format: ['camelCase'], leadingUnderscore: 'allow' },
  { selector: 'variable', format: ['camelCase', 'UPPER_CASE'], leadingUnderscore: 'allow' },
  // Module-level consts may be PascalCase (enum-like objects, React contexts).
  { selector: 'variable', modifiers: ['const', 'global'], format: ['camelCase', 'UPPER_CASE', 'PascalCase'] },
  // Function DECLARATIONS and METHODS must be PascalCase. Function-typed variables/parameters may also be camelCase
  // because they are often third-party values (Express routers, React state setters, callbacks).
  { selector: 'variable', types: ['function'], format: ['PascalCase', 'camelCase'] },
  { selector: 'function', format: ['PascalCase'] },
  {
    selector: 'parameter',
    types: ['function'],
    format: ['PascalCase', 'camelCase'],
    leadingUnderscore: 'allow',
  },
  { selector: 'parameter', format: ['camelCase'], leadingUnderscore: 'allow' },
  { selector: 'method', format: ['PascalCase'] },
  { selector: 'objectLiteralMethod', format: ['PascalCase', 'camelCase'] },
  { selector: 'typeMethod', format: ['PascalCase', 'camelCase'] },
  { selector: 'classProperty', types: ['function'], format: ['PascalCase'] },
  { selector: 'classProperty', format: ['camelCase', 'UPPER_CASE'], leadingUnderscore: 'allow' },
  { selector: 'property', format: ['camelCase', 'UPPER_CASE', 'PascalCase'], leadingUnderscore: 'allow' },
  { selector: ['property', 'method'], modifiers: ['requiresQuotes'], format: null },
  { selector: 'typeLike', format: ['PascalCase'] },
  { selector: 'enumMember', format: ['PascalCase', 'UPPER_CASE'] },
  { selector: 'import', format: null },
];

// React hooks keep the mandated `useXxx` names (framework convention); everything else follows the constitution.
const hookException = {
  selector: ['function', 'variable'],
  filter: { regex: '^use[A-Z]', match: true },
  format: null,
};
namingRules.push(hookException);

export default tseslint.config(
  {
    ignores: [
      'dist/**',
      'node_modules/**',
      'data/**',
      'coverage/**',
      // Deliverables: documents plus one standalone Node script that builds the quality dashboard (not application code).
      'deliverables/**',
      // TS-007: lint testing/automation (naming rules apply); every other testing/ folder stays ignored.
      'testing/*',
      '!testing/automation',
      'testing/automation/node_modules/**',
      'testing/automation/playwright-report/**',
      'testing/automation/test-results/**',
      'eslint.config.js',
      '.dependency-cruiser.cjs',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  security.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      globals: { ...globals.node, ...globals.browser },
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/naming-convention': namingRules,
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      'no-console': 'error',
      'max-lines': ['warn', { max: 300, skipBlankLines: true, skipComments: true }],
      'max-lines-per-function': ['warn', { max: 60, skipBlankLines: true, skipComments: true }],
      complexity: ['warn', 10],
      // false positives for typed property access on known keys; reviewed manually
      'security/detect-object-injection': 'off',
      // file paths come from validated configuration, never from user input
      'security/detect-non-literal-fs-filename': 'off',
    },
  },
  {
    files: ['**/*.test.ts', '**/*.test.tsx'],
    rules: { 'max-lines-per-function': 'off', 'max-lines': 'off' },
  },
  {
    // Playwright fixtures require an empty destructuring pattern for fixtures-free setup.
    files: ['testing/automation/**/*.ts'],
    rules: { 'no-empty-pattern': 'off', 'max-lines-per-function': 'off' },
  },
  {
    files: ['scripts/**/*.mjs'],
    languageOptions: { globals: { ...globals.node } },
    rules: { 'no-console': 'off' },
  },
  {
    files: ['src/app/launcher.ts', 'src/app/migrate-cli.ts', 'database/seeds/seed-runner.ts'],
    rules: { 'no-console': 'off' },
  },
);
