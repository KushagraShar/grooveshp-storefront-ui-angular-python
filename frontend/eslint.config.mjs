import angular from 'angular-eslint';
import eslint from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import typescript from 'typescript-eslint';

/** Rules of this project, as patterns of code that it does not want. */
const ONLY_THE_APPS_FETCHERS = [
  {
    selector: 'CallExpression[callee.name=/^(\\$fetch|useFetch|useLazyFetch|useRequestFetch)$/]',
    message: 'Use $api, useApi, useLazyApi or useRequestApi: they send the language of the page (utils/api.ts).',
  },
  {
    selector: 'MemberExpression[object.name="$fetch"]',
    message: 'Use $api: it sends the language of the page (utils/api.ts).',
  },
];

/** `immediate` leaves out the first request only: a change of the language or of a filter would still send one. */
const GATE_WITH_ENABLED = {
  selector:
    'CallExpression[callee.name=/^use(Lazy)?(Api|AsyncData)$/] > ObjectExpression > Property[key.name="immediate"]:not([value.type="Literal"])',
  message: 'Say when to ask with `enabled`: `immediate` only leaves out the first request.',
};

/** A path written out has no language: a bare `/search` sends an English visitor to the Greek page. */
const NAVIGATION =
  ':matches(CallExpression[callee.name="navigateTo"], CallExpression[callee.object.name="router"][callee.property.name=/^(push|replace)$/])';
const LOCALISED_NAVIGATION = [
  `${NAVIGATION} > Literal.arguments[value=/^\\x2F/]`,
  `${NAVIGATION} > TemplateLiteral.arguments`,
  `${NAVIGATION} > ObjectExpression.arguments > Property[key.name="path"] > Literal.value[value=/^\\x2F/]`,
  `${NAVIGATION} > ObjectExpression.arguments > Property[key.name="path"] > TemplateLiteral.value`,
].map((selector) => ({
  selector,
  message: 'Go there with localePath({ name: … }): a path written out has no language.',
}));

/** A store chooses where its blog covers are cut. */
const BLOG_COVER_POSITION = {
  selector: 'Property[key.name="position"] > Literal.value[value="attention"]',
  message: 'Pass useBlogCoverPosition(): the store chose where a cover is cut.',
};

/** Everything that schemas can do comes in with `{ z }`; from `* as z` the build leaves out what is not used. */
const ZOD_AS_NAMESPACE = {
  selector: 'ImportDeclaration[source.value="zod"] > ImportSpecifier[imported.name="z"]',
  message: "Write import * as z from 'zod'.",
};

const MISSING_IN_BROWSERS = ['canParse', 'parse'].map((property) => ({
  object: 'URL',
  property,
  message: 'Missing in browsers the shop supports. Use parseUrl() (shared/utils/url.ts).',
}));

export default defineConfig(
  globalIgnores([
    'dist/',
    '.angular/',
    '.gallery/',
    'public/',
    'src/app/shared/openapi/',
    'src/app/shared/openapi-allauth/',
  ]),
  { linterOptions: { reportUnusedDisableDirectives: 'error' } },
  {
    files: ['src/**/*.ts', 'tests/**/*.ts'],
    extends: [eslint.configs.recommended, typescript.configs.recommended],
    rules: {
      // An empty interface that extends one type is how a plugin adds to what the app provides.
      '@typescript-eslint/no-empty-object-type': ['error', { allowInterfaces: 'with-single-extends' }],
      '@typescript-eslint/no-explicit-any': 'off',
      // The compiler already says it (`noUnusedLocals`, `noUnusedParameters`).
      '@typescript-eslint/no-unused-vars': 'off',
      // `let stop;` before the function that calls it, set after.
      'prefer-const': ['error', { ignoreReadBeforeAssign: true }],
      'no-console': 'error',
    },
  },
  {
    files: ['src/**/*.ts'],
    extends: [angular.configs.tsRecommended],
    rules: {
      '@angular-eslint/component-selector': [
        'error',
        [
          { type: 'element', prefix: ['app', 'ui', 'gallery', 'storefront'], style: 'kebab-case' },
          { type: 'attribute', prefix: 'ui', style: 'camelCase' },
        ],
      ],
      '@angular-eslint/prefer-on-push-component-change-detection': 'error',
      // An attribute's inputs carry its name (`collapseOpen`); a form's `validate` is also its method.
      '@angular-eslint/no-input-rename': 'off',
      'no-restricted-properties': ['error', ...MISSING_IN_BROWSERS],
      'no-restricted-syntax': ['error', ZOD_AS_NAMESPACE],
    },
  },
  {
    files: ['src/app/**/*.ts'],
    ignores: [
      // They are, or make, what the others use.
      'src/app/core/**',
      'src/app/plugins/api.ts',
      'src/app/composables/use-api.ts',
      'src/app/private-preview/server.ts',
      // Its rules know nothing of the app. Whoever calls them sets the language.
      'src/app/shared/**',
    ],
    rules: {
      'no-restricted-syntax': [
        'error',
        ...ONLY_THE_APPS_FETCHERS,
        ...LOCALISED_NAVIGATION,
        GATE_WITH_ENABLED,
        BLOG_COVER_POSITION,
        ZOD_AS_NAMESPACE,
      ],
    },
  },
  {
    // This design is Greek only and keeps its own navigation.
    files: ['src/app/components/variants/webside/**/*.ts'],
    rules: { 'no-restricted-syntax': ['error', ...ONLY_THE_APPS_FETCHERS, BLOG_COVER_POSITION, ZOD_AS_NAMESPACE] },
  },
  {
    // Where the log is written, and errors before there is one.
    files: ['src/main.ts', 'src/app/core/{error,log}.ts', 'src/testing/**'],
    rules: { 'no-console': 'off' },
  },
  {
    files: ['src/**/*.html'],
    extends: [angular.configs.templateRecommended, angular.configs.templateAccessibility],
    rules: {
      '@angular-eslint/template/eqeqeq': ['error', { allowNullOrUndefined: true }],
      // `uiAttrs` may bring the label.
      '@angular-eslint/template/elements-content': ['error', { allowList: ['uiAttrs'] }],
      // The markup is the original storefront's. These three cannot see its keyboard handlers and labels, which lie elsewhere.
      '@angular-eslint/template/click-events-have-key-events': 'off',
      '@angular-eslint/template/interactive-supports-focus': 'off',
      '@angular-eslint/template/label-has-associated-control': 'off',
    },
  },
);
