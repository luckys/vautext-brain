export type Translator = (key: string, params?: Record<string, unknown>) => string

export const dateLocale = (locale: string) => locale === 'es' ? 'es-ES' : 'en-US'
