<script setup lang="ts">
definePageMeta({ layout: 'auth' })
const { $ts } = useI18n()
useSeoMeta({ title: () => $ts('auth.seoTitle') })

const route = useRoute()
const auth = useAuth()

const recovery = computed(() => {
  const code = typeof route.query.error === 'string' ? route.query.error : ''
  return {
    cancelled: { title: $ts('auth.cancelledTitle'), description: $ts('auth.cancelledDescription') },
    invalid_transaction: { title: $ts('auth.expiredTitle'), description: $ts('auth.expiredDescription') },
    wrong_owner: { title: $ts('auth.unauthorizedTitle'), description: $ts('auth.unauthorizedDescription') },
    provider_error: { title: $ts('auth.unavailableTitle'), description: $ts('auth.unavailableDescription') }
  }[code]
})

function signIn() {
  auth.authorizeWithGitHub(route.query.redirect)
}
</script>

<template>
  <div class="mx-auto grid min-h-[calc(100dvh-5.5rem)] max-w-6xl items-center gap-14 px-6 py-12 lg:grid-cols-[minmax(0,1fr)_26rem] lg:px-10">
    <section class="hidden max-w-xl lg:block">
      <p class="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
        {{ $ts('auth.eyebrow') }}
      </p>
      <h1 class="mt-5 text-5xl font-semibold tracking-[-0.05em] text-highlighted">
        {{ $ts('auth.heroTitle') }}<br><span class="text-muted">{{ $ts('auth.heroAccent') }}</span>
      </h1>
      <p class="mt-6 max-w-lg text-base leading-7 text-toned">
        {{ $ts('auth.heroDescription') }}
      </p>
    </section>

    <UCard class="border-default/80 bg-elevated/80 shadow-xl shadow-default/5 backdrop-blur">
      <template #header>
        <div>
          <div class="mb-5 grid size-11 place-items-center rounded-xl bg-primary/10 text-primary">
            <UIcon
              name="i-simple-icons-github"
              class="size-5"
            />
          </div>
          <h2 class="text-2xl font-semibold tracking-tight text-highlighted">
            {{ $ts('auth.signIn') }}
          </h2>
          <p class="mt-2 text-sm leading-6 text-muted">
            {{ $ts('auth.openWorkspace') }}
          </p>
        </div>
      </template>

      <div class="space-y-5">
        <UAlert
          v-if="recovery"
          role="alert"
          color="error"
          variant="subtle"
          icon="i-lucide-circle-alert"
          :title="recovery.title"
          :description="recovery.description"
        />
        <UAlert
          color="neutral"
          variant="subtle"
          icon="i-lucide-shield-check"
          :title="$ts('auth.ownerOnly')"
          :description="$ts('auth.ownerDescription')"
        />
        <UButton
          block
          size="lg"
          icon="i-simple-icons-github"
          :label="$ts('auth.continueGithub')"
          :loading="auth.loading.value"
          :disabled="!auth.config.value"
          @click="signIn"
        />
        <p class="text-center text-xs leading-5 text-muted">
          {{ $ts('auth.returnAfterGithub') }}
        </p>
      </div>
    </UCard>
  </div>
</template>
