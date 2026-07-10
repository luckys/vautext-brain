export { getRequestURL } from 'h3'
export { defineCachedEventHandler, useRuntimeConfig } from 'nitropack/runtime'

// @nuxt/icon still imports #imports in its server endpoint under Nuxt 5 mode.
// Runtime fetching is disabled, so only its fallback configuration is needed.
export function useAppConfig() {
  return {
    icon: {
      fallbackToApi: false,
      iconifyApiEndpoint: 'https://api.iconify.design'
    }
  }
}

export function defineAppConfig<T>(config: T): T {
  return config
}
