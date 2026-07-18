<script setup lang="ts">
definePageMeta({ layout: 'auth' })
useSeoMeta({ title: 'Sign in · Vautext Brain' })

const route = useRoute()
const auth = useAuth()

const recovery = computed(() => {
  const code = typeof route.query.error === 'string' ? route.query.error : ''
  return {
    cancelled: { title: 'Sign-in cancelled', description: 'You can try signing in with GitHub again.' },
    invalid_transaction: { title: 'Sign-in expired', description: 'Start a new GitHub sign-in from this page.' },
    wrong_owner: { title: 'Account not authorized', description: 'Sign out of GitHub and use the configured owner account.' },
    provider_error: { title: 'GitHub sign-in unavailable', description: 'Please wait a moment and try again.' }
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
        Return to your thinking space
      </p>
      <h1 class="mt-5 text-5xl font-semibold tracking-[-0.05em] text-highlighted">
        Your notes stay private.<br><span class="text-muted">Your ideas stay connected.</span>
      </h1>
      <p class="mt-6 max-w-lg text-base leading-7 text-toned">
        A private Markdown workspace for one owner, secured by GitHub identity and a revocable Vautext session.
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
            Sign in
          </h2>
          <p class="mt-2 text-sm leading-6 text-muted">
            Open your private Vautext Brain workspace.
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
          title="Owner-only access"
          description="Only the configured vault owner can continue. GitHub never grants access to other accounts."
        />
        <UButton
          block
          size="lg"
          icon="i-simple-icons-github"
          label="Continue with GitHub"
          :loading="auth.loading.value"
          :disabled="!auth.config.value"
          @click="signIn"
        />
        <p class="text-center text-xs leading-5 text-muted">
          You will return here after GitHub verifies your identity.
        </p>
      </div>
    </UCard>
  </div>
</template>
