import type { Ref } from 'vue'

export function useUnsavedChanges(dirty: Readonly<Ref<boolean>>, message: string) {
  function confirmNavigation() {
    return !dirty.value || !import.meta.client || window.confirm(message)
  }

  function onBeforeUnload(event: BeforeUnloadEvent) {
    if (!dirty.value) return
    event.preventDefault()
    event.returnValue = ''
  }

  onBeforeRouteLeave(confirmNavigation)
  onBeforeRouteUpdate(confirmNavigation)
  onMounted(() => window.addEventListener('beforeunload', onBeforeUnload))
  onBeforeUnmount(() => window.removeEventListener('beforeunload', onBeforeUnload))
}
