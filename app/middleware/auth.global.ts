export default defineNuxtRouteMiddleware(async (to) => {
  const isLogin = to.path === '/login'
  const isRegister = to.path === '/register'
  if (isRegister) return navigateTo('/login', { replace: true })

  const auth = useAuth()
  if (isLogin) {
    if (import.meta.server) return
    await auth.fetchConfig()
    const session = await auth.fetchSession(true)
    if (session) return navigateTo('/', { replace: true })
    return
  }
  const session = await auth.fetchSession(true)
  if (!session) {
    return navigateTo({ path: '/login', query: { redirect: to.fullPath } }, { replace: true })
  }
})
