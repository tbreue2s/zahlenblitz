<script lang="ts">
  import { onMount } from 'svelte';

  interface Props {
    onDismiss?: () => void;
  }

  let { onDismiss }: Props = $props();

  let visible = $state(false);
  let dismissed = false;

  function isNarrowPortrait(): boolean {
    if (typeof window === 'undefined') return false;
    return window.innerWidth < window.innerHeight && window.innerWidth < 768;
  }

  function dismiss() {
    visible = false;
    if (!dismissed) {
      dismissed = true;
      onDismiss?.();
    }
  }

  onMount(() => {
    if (!isNarrowPortrait()) {
      dismiss();
      return;
    }
    visible = true;

    const timer = window.setTimeout(() => {
      dismiss();
    }, 2600);

    const handleResize = () => {
      if (!isNarrowPortrait()) {
        dismiss();
      }
    };

    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleResize);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);
    };
  });
</script>

{#if visible}
  <button
    type="button"
    onclick={dismiss}
    aria-label="Querformat empfohlen"
    class="fixed inset-0 z-40 flex items-center justify-center bg-black/25 backdrop-blur-[1px] border-none cursor-pointer animate-fade-in"
  >
    <div class="w-24 h-24 rounded-3xl bg-white/95 dark:bg-[#1c1c1e]/95 border border-black/10 dark:border-white/15 shadow-2xl flex items-center justify-center animate-pulse">
      <svg
        class="w-14 h-14 text-[#0a6cff] dark:text-[#4c9aff] rotate-hint-icon"
        viewBox="0 0 64 64"
        fill="none"
        stroke="currentColor"
        stroke-width="3"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <!-- Smartphone outline -->
        <rect x="20" y="10" width="24" height="44" rx="5" />
        <line x1="29" y1="48" x2="35" y2="48" />
        <!-- Curved rotation arrow -->
        <path d="M12 24a20 20 0 0 1 10-12" />
        <polyline points="8 20 12 25 17 21" />
      </svg>
    </div>
  </button>
{/if}

<style>
  .rotate-hint-icon {
    animation: phone-to-landscape 1.6s ease-in-out infinite;
  }

  @keyframes phone-to-landscape {
    0%,
    18% {
      transform: rotate(0deg);
    }
    55%,
    82% {
      transform: rotate(-90deg);
    }
    100% {
      transform: rotate(0deg);
    }
  }
</style>
