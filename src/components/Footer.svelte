<script lang="ts">
  import { currentLang } from '../stores/langStore';
  import { getPortfolioData } from '../data/portfolioData';
  import { scrollToSection } from '../utils/gsapAnimations';
  import { syncUrlForSection } from '../utils/sectionRoutes';

  $: activeData = getPortfolioData($currentLang);
  $: personalInfo = activeData.personalInfo;

  const BACK_TO_TOP_LABELS: Record<string, string> = {
    en: 'Back to Top',
    id: 'Kembali ke Atas',
    jp: 'トップへ戻る',
  };

  function handleBackToTop() {
    syncUrlForSection('beranda', 'push');
    scrollToSection('beranda');
  }
</script>

<footer class="relative py-6 overflow-hidden z-10">
  <!-- Subtle luminous gradient top hairline -->
  <div
    aria-hidden="true"
    class="absolute top-0 left-0 right-0 h-px"
    style="background: linear-gradient(90deg, transparent 0%, var(--border-accent) 50%, transparent 100%);"
  ></div>

  <div class="max-w-7xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4">
    <!-- Left: Brand & Copyright -->
    <div class="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-4 text-center sm:text-left">
      <div class="font-display text-lg font-bold text-gradient-purple flex items-center justify-center sm:justify-start select-none">
        <span class="mr-1.5">&lt;/&gt;</span> MFR
      </div>
      <span class="hidden sm:inline-block w-px h-4" style="background: var(--border-subtle);" aria-hidden="true"></span>
      <p class="text-xs" style="color: var(--text-muted);">
        &copy; {new Date().getFullYear()} {personalInfo.name}
      </p>
    </div>

    <!-- Center: Minimal Tech Colophon -->
    <div
      class="hidden lg:flex items-center gap-2 text-[11px] font-medium tracking-wider uppercase select-none"
      style="color: var(--text-muted);"
    >
      <span>Svelte</span>
      <span class="w-1 h-1 rounded-full" style="background: var(--theme-pink);" aria-hidden="true"></span>
      <span>GSAP</span>
      <span class="w-1 h-1 rounded-full" style="background: var(--theme-purple);" aria-hidden="true"></span>
      <span>WebGL</span>
    </div>

    <!-- Right: Back to Top CTA (triggers timed liquid dissolve back to Home) -->
    <button
      type="button"
      on:click={handleBackToTop}
      class="btn-plain glass-card group inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold transition-colors duration-200 hover:border-purple-400"
      style="color: var(--text-primary);"
    >
      <span>{BACK_TO_TOP_LABELS[$currentLang] ?? BACK_TO_TOP_LABELS.en}</span>
      <svg
        class="w-3.5 h-3.5 transition-transform duration-300 group-hover:-translate-y-0.5"
        style="color: var(--theme-pink);"
        fill="none"
        stroke="currentColor"
        viewBox="0 0 24 24"
        aria-hidden="true"
      >
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 15l7-7 7 7" />
      </svg>
    </button>
  </div>
</footer>
