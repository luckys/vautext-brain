<script setup lang="ts">
/* eslint-disable vue/no-v-html -- Mermaid SVG is sanitized with DOMPurify before assignment. */
defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<{
  code?: string
  language?: string
}>(), {
  code: '',
  language: 'text'
})

const { $ts } = useI18n()
const colorMode = useColorMode()
const svg = shallowRef('')
const error = shallowRef('')
const loading = shallowRef(false)
const mounted = shallowRef(false)
let renderVersion = 0

const isMermaid = computed(() => props.language.toLowerCase() === 'mermaid')

async function renderDiagram() {
  const version = ++renderVersion
  svg.value = ''
  error.value = ''
  loading.value = false

  if (!isMermaid.value || !mounted.value) return

  if (new TextEncoder().encode(props.code).byteLength > 100_000) {
    error.value = $ts('mermaid.tooLarge')
    return
  }

  loading.value = true
  try {
    const [{ default: mermaid }, { default: DOMPurify }] = await Promise.all([
      import('mermaid'),
      import('dompurify')
    ])
    mermaid.initialize({
      startOnLoad: false,
      securityLevel: 'strict',
      htmlLabels: false,
      theme: colorMode.value === 'dark' ? 'dark' : 'default'
    })
    const id = `mermaid-${crypto.randomUUID()}`
    const rendered = await mermaid.render(id, props.code)
    if (version !== renderVersion) return
    svg.value = DOMPurify.sanitize(rendered.svg, {
      USE_PROFILES: { svg: true, svgFilters: true },
      FORBID_TAGS: ['script', 'foreignObject']
    })
  } catch {
    if (version === renderVersion) error.value = $ts('mermaid.invalid')
  } finally {
    if (version === renderVersion) loading.value = false
  }
}

watch([() => props.code, () => props.language, () => colorMode.value], renderDiagram)
onMounted(() => {
  mounted.value = true
  void renderDiagram()
})
onBeforeUnmount(() => renderVersion++)
</script>

<template>
  <pre
    v-if="!isMermaid"
    v-bind="$attrs"
  ><slot /></pre>
  <figure
    v-else
    class="my-5 overflow-x-auto rounded-xl border border-default bg-elevated/40 p-4"
    :aria-label="$ts('mermaid.diagram')"
  >
    <div
      v-if="!mounted || loading"
      class="flex min-h-32 items-center justify-center gap-2 text-sm text-muted"
      role="status"
    >
      <UIcon
        name="i-lucide-loader-circle"
        class="size-4 animate-spin"
      />
      {{ $ts('mermaid.rendering') }}
    </div>
    <div
      v-else-if="svg"
      class="mermaid-diagram flex min-w-max justify-center [&>svg]:h-auto [&>svg]:max-w-full"
      v-html="svg"
    />
    <div
      v-else
      role="alert"
    >
      <p class="mb-3 text-sm font-medium text-error">
        {{ error || $ts('mermaid.invalid') }}
      </p>
      <pre class="m-0"><code>{{ code }}</code></pre>
    </div>
  </figure>
</template>
