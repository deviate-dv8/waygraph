import { configApp } from '@adonisjs/eslint-config'
import { vue } from '@adonisjs/eslint-config/vue'

export default configApp(...vue, {
  name: 'shared pure code',
  files: ['inertia/**/*.{ts,vue}'],
  rules: {
    // app/types holds what both sides share: the shapes, and pure helpers with no backend behind them.
    '@adonisjs/no-backend-import-in-frontend': ['error', { allowed: ['#types/*'] }],
  },
}, {
  name: 'inertia-vue ts overrides',
  files: ['inertia/**/*.ts'],
  rules: {
    'vue/component-api-style': 'off',
  },
})
