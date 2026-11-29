import js from '@eslint/js';
import globals from 'globals';

export default [
  { ignores: ['node_modules/', 'coverage/'] },
  js.configs.recommended,
  {
    files: ['**/*.js'],
    languageOptions: {
      ecmaVersion: 2024,
      sourceType: 'module',
      globals: { ...globals.node },
    },
    rules: {
      'no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      eqeqeq: ['error', 'always'],
      'prefer-const': 'error',
      'no-var': 'error',
      curly: ['error', 'multi-line'],
      'no-shadow': 'error',
      'no-else-return': 'error',
      'no-implicit-coercion': 'error',
      'no-nested-ternary': 'error',
      'no-return-await': 'error',
      'object-shorthand': 'error',
      'prefer-template': 'error',
      'prefer-arrow-callback': 'error',
      complexity: ['error', 10],
      'max-depth': ['error', 3],
      'max-params': ['error', 4],
      'max-nested-callbacks': ['error', 3],
      'max-lines': ['error', { max: 300, skipBlankLines: true, skipComments: true }],
      'max-lines-per-function': ['error', { max: 60, skipBlankLines: true, skipComments: true }],
      'no-param-reassign': 'error',
      'no-console': 'error',
      'no-throw-literal': 'error',
      'prefer-promise-reject-errors': 'error',
      'no-await-in-loop': 'error',
      'require-await': 'error',
      'default-param-last': 'error',
      'no-useless-concat': 'error',
      'no-lonely-if': 'error',
      'dot-notation': 'error',
      'no-unneeded-ternary': 'error',
      'prefer-object-spread': 'error',
      'prefer-destructuring': ['error', { object: true, array: false }],
    },
  },
  {
    // Data tables and test suites are long by nature; keep the other rules.
    files: ['tests/**/*.js', 'src/services/actionCatalogue.js'],
    rules: {
      'max-lines': 'off',
      'max-lines-per-function': 'off',
      'max-nested-callbacks': 'off',
    },
  },
  {
    // Test doubles are intentionally minimal async stubs.
    files: ['tests/**/*.js'],
    rules: { 'require-await': 'off', complexity: 'off', 'no-await-in-loop': 'off' },
  },
  {
    files: ['public/js/**/*.js'],
    languageOptions: { globals: { ...globals.browser } },
  },
];
