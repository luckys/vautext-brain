<script setup lang="ts">
import type { CredentialsSubmission } from '~/components/auth/CredentialsForm.vue'
import CredentialsForm from '~/components/auth/CredentialsForm.vue'
import { safeAuthRedirect } from '~/utils/auth-redirect'

definePageMeta({ layout: 'auth' })
useSeoMeta({ title: 'Sign in · Vautext Brain' })

const route = useRoute()
const auth = useAuth()
auth.clearError()

async function submit(value: CredentialsSubmission) {
  try {
    await auth.login({ email: value.email, password: value.password })
  } catch {
    // The composable exposes the request error without discarding the form.
    return
  }
  await navigateTo(safeAuthRedirect(route.query.redirect))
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
        Authentication protects the same portable Markdown vault, whether identity is managed at Cloudflare's edge or by your own Turso database.
      </p>
    </section>

    <UCard class="border-default/80 bg-elevated/80 shadow-xl shadow-default/5 backdrop-blur">
      <template #header>
        <div>
          <div class="mb-5 grid size-11 place-items-center rounded-xl bg-primary/10 text-primary">
            <UIcon
              name="i-lucide-lock-keyhole"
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

      <div
        v-if="!auth.config.value"
        class="space-y-3"
        aria-label="Loading authentication"
      >
        <USkeleton class="h-11 w-full" />
        <USkeleton class="h-11 w-full" />
        <USkeleton class="h-11 w-full" />
      </div>

      <div
        v-else-if="auth.config.value.mode === 'access'"
        class="space-y-5"
      >
        <UAlert
          color="neutral"
          variant="subtle"
          icon="i-lucide-cloud"
          title="Cloudflare Access"
          description="Identity is managed by your Zero Trust policy. Cloudflare normally signs you in before this page is reached."
        />
        <UButton
          to="/"
          external
          block
          size="lg"
          icon="i-lucide-shield-check"
          label="Continue with Cloudflare Access"
        />
      </div>

      <CredentialsForm
        v-else
        variant="login"
        :loading="auth.loading.value"
        :error="auth.error.value?.message"
        @submit="submit"
      />

      <template
        v-if="auth.config.value?.mode === 'turso'"
        #footer
      >
        <p class="text-center text-sm text-muted">
          Fresh installation?
          <NuxtLink
            to="/register"
            class="font-medium text-primary hover:underline"
          >Create the owner account</NuxtLink>
        </p>
      </template>
    </UCard>
  </div>
</template>
