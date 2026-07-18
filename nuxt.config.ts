// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({

  modules: [
    '@nuxt/eslint',
    '@nuxt/ui',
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
