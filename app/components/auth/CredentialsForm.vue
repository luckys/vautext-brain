<script setup lang="ts">
import type { FormSubmitEvent } from '@nuxt/ui'
import { loginAuthFormSchema, registrationAuthFormSchema } from '~/utils/auth-form'

export interface CredentialsSubmission {
  email: string
  password: string
  passwordConfirmation?: string
  bootstrapSecret?: string
}

const props = defineProps<{
  variant: 'login' | 'register'
  loading: boolean
  error?: string
}>()
const emit = defineEmits<{ submit: [value: CredentialsSubmission] }>()
const schema = computed(() => props.variant === 'register' ? registrationAuthFormSchema : loginAuthFormSchema)
const loginState = reactive({ email: '', password: '' })
const registrationState = reactive({ email: '', password: '', passwordConfirmation: '', bootstrapSecret: '' })
const state = computed(() => props.variant === 'register' ? registrationState : loginState)

function submit(event: FormSubmitEvent<CredentialsSubmission>) {
  emit('submit', event.data)
}
</script>

<template>
  <UForm
    :schema="schema"
    :state="state"
    class="space-y-5"
    @submit="submit"
  >
    <UAlert
      v-if="error"
      color="error"
      variant="subtle"
      icon="i-lucide-circle-alert"
      title="Authentication failed"
      :description="error"
    />

    <UFormField
      name="email"
      label="Email"
      required
    >
      <UInput
        v-model="state.email"
        type="email"
        autocomplete="email"
        placeholder="owner@example.com"
        icon="i-lucide-mail"
        size="lg"
        class="w-full"
      />
    </UFormField>

    <UFormField
      name="password"
      label="Password"
      :description="variant === 'register' ? 'Use 12 to 128 UTF-8 bytes. This password cannot be recovered.' : undefined"
      required
    >
      <UInput
        v-model="state.password"
        type="password"
        :autocomplete="variant === 'register' ? 'new-password' : 'current-password'"
        placeholder="Enter your password"
        icon="i-lucide-key-round"
        size="lg"
        class="w-full"
      />
    </UFormField>

    <template v-if="variant === 'register'">
      <UFormField
        name="passwordConfirmation"
        label="Confirm password"
        required
      >
        <UInput
          v-model="registrationState.passwordConfirmation"
          type="password"
          autocomplete="new-password"
          placeholder="Repeat your password"
          icon="i-lucide-shield-check"
          size="lg"
          class="w-full"
        />
      </UFormField>

      <UFormField
        name="bootstrapSecret"
        label="Bootstrap secret"
        description="Paste the one-time secret configured during deployment. Remove it after setup."
        required
      >
        <UInput
          v-model="registrationState.bootstrapSecret"
          type="password"
          autocomplete="off"
          placeholder="Deployment secret"
          icon="i-lucide-fingerprint"
          size="lg"
          class="w-full"
        />
      </UFormField>
    </template>

    <UButton
      type="submit"
      block
      size="lg"
      :icon="variant === 'register' ? 'i-lucide-user-round-check' : 'i-lucide-log-in'"
      :label="variant === 'register' ? 'Create owner account' : 'Sign in'"
      :loading="loading"
    />
  </UForm>
</template>
