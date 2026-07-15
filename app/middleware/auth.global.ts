export default defineNuxtRouteMiddleware(async (to) => {
  const auth = useAuth()
  const config = await auth.fetchConfig()
  if (config.mode === 'access') return

  const isLogin = to.path === '/login'
  const isRegister = to.path === '/register'
  if (isRegister && !config.registrationOpen) {
    return navigateTo('/login', { replace: true })
  }
  if (isLogin && config.registrationOpen) {
    return navigateTo('/register', { replace: true })
  }

  const session = await auth.fetchSession(true)
  if (isLogin || isRegister) {
    if (session) return navigateTo('/', { replace: true })
    return
  }
  if (!session) {
    const destination = config.registrationOpen ? '/register' : '/login'
    return navigateTo({ path: destination, query: { redirect: to.fullPath } }, { replace: true })
  }
})
