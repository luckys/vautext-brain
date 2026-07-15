<script setup lang="ts">
import type { CredentialsSubmission } from '~/components/auth/CredentialsForm.vue'
import CredentialsForm from '~/components/auth/CredentialsForm.vue'

definePageMeta({ layout: 'auth' })
useSeoMeta({ title: 'Set up owner · Vautext Brain' })

const auth = useAuth()
auth.clearError()

async function submit(value: CredentialsSubmission) {
  if (!value.passwordConfirmation || !value.bootstrapSecret) return
  try {
    await auth.register({
      email: value.email,
      password: value.password,
      passwordConfirmation: value.passwordConfirmation,
      bootstrapSecret: value.bootstrapSecret
    })
    await navigateTo('/')
  } catch {
    // The composable exposes the request error without discarding the form.
  }
}
</script>

<template>
  <div class="mx-auto grid min-h-[calc(100dvh-5.5rem)] max-w-6xl items-center gap-14 px-6 py-12 lg:grid-cols-[minmax(0,1fr)_28rem] lg:px-10">
    <section class="hidden max-w-xl lg:block">
      <p class="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
        One-time setup
      </p>
      <h1 class="mt-5 text-5xl font-semibold tracking-[-0.05em] text-highlighted">
        One vault.<br><span class="text-muted">One owner.</span>
      </h1>
      <p class="mt-6 max-w-lg text-base leading-7 text-toned">
        Registration closes atomically after this account is created. Keep the password safe, then remove the bootstrap secret from your deployment.
      </p>
      <div class="mt-8 flex items-center gap-3 text-sm text-muted">
        <UIcon
          name="i-lucide-database"
          class="size-5 text-primary"
        /><span>Credentials are hashed before reaching Turso storage.</span>
      </div>
    </section>

    <UCard class="border-default/80 bg-elevated/80 shadow-xl shadow-default/5 backdrop-blur">
      <template #header>
        <div>
          <div class="mb-5 grid size-11 place-items-center rounded-xl bg-primary/10 text-primary">
            <UIcon
              name="i-lucide-user-round-plus"
              class="size-5"
            />
          </div>
          <h2 class="text-2xl font-semibold tracking-tight text-highlighted">
            Create the owner
          </h2>
          <p class="mt-2 text-sm leading-6 text-muted">
            Complete the only registration allowed for this deployment.
          </p>
        </div>
      </template>

      <div
        v-if="!auth.config.value"
        class="space-y-3"
        aria-label="Loading registration"
      >
        <USkeleton
          v-for="index in 4"
          :key="index"
          class="h-11 w-full"
        />
      </div>

      <div
        v-else-if="auth.config.value.mode === 'access'"
        class="space-y-5"
      >
        <UAlert
          color="neutral"
          variant="subtle"
          icon="i-lucide-shield"
          title="Managed by Cloudflare Access"
          description="Create and authorize identities in Cloudflare Zero Trust. Vautext Brain does not store local accounts in Access mode."
        />
        <UButton
          to="/"
          block
          size="lg"
          icon="i-lucide-arrow-left"
          label="Return to the vault"
        />
      </div>

      <div
        v-else-if="!auth.config.value.registrationOpen"
        class="space-y-5"
      >
        <UAlert
          color="success"
          variant="subtle"
          icon="i-lucide-shield-check"
          title="Registration is closed"
          description="The owner account has already been created for this database."
        />
        <UButton
          to="/login"
          block
          size="lg"
          icon="i-lucide-log-in"
          label="Go to sign in"
        />
      </div>

      <CredentialsForm
        v-else
        variant="register"
        :loading="auth.loading.value"
        :error="auth.error.value?.message"
        @submit="submit"
      />
    </UCard>
  </div>
</template>
