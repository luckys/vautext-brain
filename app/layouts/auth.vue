<script setup lang="ts">
import VaultBrand from '~/components/vault/VaultBrand.vue'
import LanguageSelector from '~/components/vault/LanguageSelector.vue'

const { $ts } = useI18n()
</script>

<template>
  <div class="relative min-h-dvh overflow-hidden bg-default text-default">
    <div class="pointer-events-none absolute inset-0 opacity-70">
      <div class="absolute -left-32 top-1/4 size-96 rounded-full bg-primary/10 blur-3xl" />
      <div class="absolute -right-40 bottom-0 size-[30rem] rounded-full bg-primary/5 blur-3xl" />
      <div class="absolute inset-0 bg-[radial-gradient(circle_at_center,var(--ui-border)_1px,transparent_1px)] bg-[size:34px_34px] [mask-image:linear-gradient(to_bottom,black,transparent_78%)]" />
    </div>
    <header class="relative z-10 flex items-center justify-between px-6 py-6 sm:px-10">
      <VaultBrand />
      <div class="flex items-center gap-3">
        <span class="hidden text-xs font-medium uppercase tracking-[0.16em] text-muted sm:block">{{ $ts('auth.privateVault') }}</span>
        <LanguageSelector />
      </div>
    </header>
    <main class="relative z-10">
      <slot />
    </main>
  </div>
</template>
