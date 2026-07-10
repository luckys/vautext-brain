// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({

  modules: [
    '@nuxt/eslint',
    '@nuxt/ui',
    '@nuxtjs/mdc',
    '@vite-pwa/nuxt'
  ],
  devtools: {
    enabled: true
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
    allowedEmail: '',
    allowedServicePrincipal: '',
    accessTeamDomain: '',
    accessAudience: '',
    localAuthBypass: false
  },

  serverDir: 'server',

  routeRules: {
    '/': { prerender: true }
  },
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
      scan: true
    }
  },

  pwa: {
    registerType: 'autoUpdate',
    manifest: {
      name: 'Open Vault',
      short_name: 'Open Vault',
      description: 'A private, self-hosted Markdown knowledge vault.',
      theme_color: '#0d9488',
      background_color: '#0b1120',
      display: 'standalone',
      start_url: '/',
      icons: [
        {
          src: '/icon.svg',
          sizes: 'any',
          type: 'image/svg+xml',
          purpose: 'any maskable'
        }
      ]
    },
    workbox: {
      navigateFallback: '/',
      globPatterns: ['**/*.{js,css,html,svg,ico,woff2}'],
      runtimeCaching: [
        {
          urlPattern: ({ url }: { url: URL }) => url.pathname === '/api/notes' || url.pathname.startsWith('/api/notes/'),
          handler: 'NetworkOnly',
          method: 'GET'
        }
      ]
    }
  }
})
