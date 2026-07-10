import type { Ref } from 'vue'

export function useUnsavedChanges(dirty: Readonly<Ref<boolean>>) {
  function confirmNavigation() {
    return !dirty.value || !import.meta.client || window.confirm('Leave without saving your changes?')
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
