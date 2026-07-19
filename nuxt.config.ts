// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({

  modules: [
    '@nuxt/eslint',
    '@nuxt/ui',
    'nuxt-i18n-micro',
    '@nuxtjs/mdc'
  ],
  devtools: {
    enabled: process.env.NODE_ENV === 'development'
  },

  css: ['~/assets/css/main.css'],

  mdc: {
    highlight: {
      noApiRoute: true,
      shikiEngine: 'javascript',
      theme: {
        default: 'github-light',
        dark: 'github-dark'
      },
      langs: [
        'bash',
        'csharp',
        'css',
        'docker',
        'go',
        'html',
        'java',
        'javascript',
        'json',
        'markdown',
        'mermaid',
        'php',
        'python',
        'shellscript',
        'sql',
        'typescript',
        'vue',
        'yaml'
      ]
    },
    components: {
      prose: false
    }
  },

  ui: {
    prose: false,
    content: false
  },

  runtimeConfig: {
    appOrigin: '',
    githubClientId: '',
    githubClientSecret: '',
    githubOwnerId: '',
    tursoDatabaseUrl: '',
    tursoAuthToken: '',
    localAuthBypass: false,
    unauthenticatedTestMode: false
  },

  serverDir: 'server',

  future: {
    compatibilityVersion: 5
  },

  compatibilityDate: '2026-06-30',

  nitro: {
    preset: 'cloudflare_module',
    alias: {
      '#imports': new URL('./server/shims/nuxt-imports.ts', import.meta.url).pathname
    }
  },

  eslint: {
    config: {
      stylistic: {
        commaDangle: 'never',
        braceStyle: '1tbs'
      }
    }
  },

  i18n: {
    locales: [
      { code: 'en', iso: 'en-US', dir: 'ltr', displayName: 'English' },
      { code: 'es', iso: 'es-ES', dir: 'ltr', displayName: 'Español' }
    ],
    defaultLocale: 'en',
    strategy: 'no_prefix',
    translationDir: 'i18n/locales',
    disablePageLocales: true,
    fallbackLocale: 'en',
    meta: true,
    autoDetectLanguage: true,
    localeCookie: 'vautext_locale',
    translationPayloads: { mode: 'source' }
  },

  icon: {
    provider: 'none',
    serverBundle: false,
    clientBundle: {
      scan: true,
      // Toolbar icons live in a TypeScript item array, outside the component scanner.
      icons: [
        'lucide:bold',
        'lucide:code',
        'lucide:heading-1',
        'lucide:heading-2',
        'lucide:heading-3',
        'lucide:italic',
        'lucide:link',
        'lucide:list',
        'lucide:list-ordered',
        'lucide:minus',
        'lucide:pilcrow',
        'lucide:quote',
        'lucide:redo-2',
        'lucide:square-code',
        'lucide:strikethrough',
        'lucide:type',
        'lucide:undo-2'
      ]
    }
  }
})
