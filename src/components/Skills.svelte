<script lang="ts">
  import { onMount } from 'svelte';
  import { gsap, ScrollTrigger } from '../utils/gsapSetup';
  import { currentLang } from '../stores/langStore';
  import { getPortfolioData } from '../data/portfolioData';

  let skillsSection: HTMLElement;

  $: activeData = getPortfolioData($currentLang);
  $: skillsText = activeData.skillsSection;
  $: skills = activeData.skills;

  const BACKEND_NAMES = new Set(['Python 3', 'FastAPI', 'Odoo ERP', 'JavaScript']);
  const INFRA_NAMES = new Set(['PostgreSQL', 'Redis', 'Docker', 'Linux', 'Git']);

  $: backendSkills = skills.filter((s) => BACKEND_NAMES.has(s.name));
  $: infraSkills = skills.filter((s) => INFRA_NAMES.has(s.name));

  const ADDITIONAL_SKILLS = [
    'RESTful APIs',
    'Dead Letter Queue (DLQ)',
    'Owl.js',
    'PyQt',
    'Svelte',
    'Tesseract OCR',
    'HTML & CSS',
    'System Migration',
  ];

  const GROUP_TITLES = {
    backend: { en: 'Backend & Languages', id: 'Backend & Bahasa', jp: 'バックエンド & 言語' },
    infra:   { en: 'Data & Infrastructure', id: 'Data & Infrastruktur', jp: 'データ & インフラ' },
  };

  onMount(() => {
    const ctx = gsap.context(() => {
      gsap.from('.skills-header', {
        scrollTrigger: { trigger: '.skills-header', start: 'top 88%', once: true },
        y: 26,
        opacity: 0,
        duration: 0.85,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      });

      gsap.utils.toArray<HTMLElement>('.skills-bento-card').forEach((card, i) => {
        const rect = card.getBoundingClientRect();
        if (rect.top >= window.innerHeight) {
          gsap.set(card, { opacity: 0, y: 30 });
          ScrollTrigger.create({
            trigger: card,
            start: 'top 90%',
            once: true,
            onEnter: () =>
              gsap.to(card, {
                opacity: 1,
                y: 0,
                duration: 0.75,
                delay: i * 0.08,
                ease: 'power3.out',
                clearProps: 'transform,opacity',
              }),
          });
        }
      });

      gsap.utils.toArray<HTMLElement>('.skills-bar-fill').forEach((bar) => {
        const targetW = bar.dataset.width || '80%';
        gsap.fromTo(
          bar,
          { width: '0%' },
          {
            width: targetW,
            duration: 1.1,
            ease: 'power3.out',
            scrollTrigger: { trigger: bar, start: 'top 94%', once: true },
          }
        );
      });
    }, skillsSection);

    return () => ctx.revert();
  });
</script>

<section
  id="keterampilan"
  bind:this={skillsSection}
  class="relative py-24"
>

  <div class="dissolve-content max-w-7xl mx-auto px-6 relative z-10">
    <div class="skills-header text-center mb-14">
      <div class="section-eyebrow mb-2">Core Stack</div>
      <h2 class="text-3xl sm:text-4xl font-bold mb-4" style="color: var(--text-primary);">
        {skillsText.title}
      </h2>
      <p class="max-w-2xl mx-auto text-sm sm:text-base" style="color: var(--text-muted);">
        {skillsText.subtitle}
      </p>
    </div>

    <!-- Categorized Glass Bento Grid (2 primary skill groups + full-width additional stack) -->
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <!-- Bento Card 1: Backend & Languages -->
      <div class="skills-bento-card glass-card rounded-2xl p-6 sm:p-8 flex flex-col justify-between">
        <div>
          <div class="flex items-center gap-3.5 mb-6 pb-4 border-b" style="border-color: var(--border-subtle);">
            <div
              class="w-11 h-11 rounded-xl flex items-center justify-center text-white flex-shrink-0"
              style="background: var(--theme-grad);"
            >
              <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                  d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" />
              </svg>
            </div>
            <div>
              <h3 class="text-lg sm:text-xl font-bold" style="color: var(--text-primary);">
                {GROUP_TITLES.backend[$currentLang]}
              </h3>
              <p class="text-xs" style="color: var(--text-muted);">
                {backendSkills.length} {skillsText.skillLevel}
              </p>
            </div>
          </div>

          <div class="space-y-5">
            {#each backendSkills as skill}
              <div>
                <div class="flex items-baseline justify-between mb-1.5">
                  <div class="flex items-center gap-2.5">
                    <span class="font-semibold text-sm sm:text-base" style="color: var(--text-primary);">
                      {skill.name}
                    </span>
                    <span class="text-[11px] px-2 py-0.5 rounded-md" style="background: rgba(144, 39, 241, 0.14); color: var(--theme-pink-l);">
                      {skill.category}
                    </span>
                  </div>
                  <span class="font-display text-xs font-bold tabular-nums" style="color: var(--theme-pink);">
                    {skill.level}%
                  </span>
                </div>
                <div class="h-1.5 rounded-full overflow-hidden" style="background: var(--bg-card-hover);">
                  <div
                    class="skills-bar-fill h-full rounded-full"
                    data-width="{skill.level}%"
                    style="width: {skill.level}%; background: var(--theme-grad);"
                  ></div>
                </div>
              </div>
            {/each}
          </div>
        </div>
      </div>

      <!-- Bento Card 2: Data & Infrastructure -->
      <div class="skills-bento-card glass-card rounded-2xl p-6 sm:p-8 flex flex-col justify-between">
        <div>
          <div class="flex items-center gap-3.5 mb-6 pb-4 border-b" style="border-color: var(--border-subtle);">
            <div
              class="w-11 h-11 rounded-xl flex items-center justify-center text-white flex-shrink-0"
              style="background: var(--theme-grad);"
            >
              <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                  d="M5 12h14M5 12a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v4a2 2 0 01-2 2M5 12a2 2 0 00-2 2v4a2 2 0 002 2h14a2 2 0 002-2v-4a2 2 0 00-2-2m-2-4h.01M17 16h.01" />
              </svg>
            </div>
            <div>
              <h3 class="text-lg sm:text-xl font-bold" style="color: var(--text-primary);">
                {GROUP_TITLES.infra[$currentLang]}
              </h3>
              <p class="text-xs" style="color: var(--text-muted);">
                {infraSkills.length} {skillsText.skillLevel}
              </p>
            </div>
          </div>

          <div class="space-y-4">
            {#each infraSkills as skill}
              <div>
                <div class="flex items-baseline justify-between mb-1.5">
                  <div class="flex items-center gap-2.5">
                    <span class="font-semibold text-sm sm:text-base" style="color: var(--text-primary);">
                      {skill.name}
                    </span>
                    <span class="text-[11px] px-2 py-0.5 rounded-md" style="background: rgba(144, 39, 241, 0.14); color: var(--theme-pink-l);">
                      {skill.category}
                    </span>
                  </div>
                  <span class="font-display text-xs font-bold tabular-nums" style="color: var(--theme-pink);">
                    {skill.level}%
                  </span>
                </div>
                <div class="h-1.5 rounded-full overflow-hidden" style="background: var(--bg-card-hover);">
                  <div
                    class="skills-bar-fill h-full rounded-full"
                    data-width="{skill.level}%"
                    style="width: {skill.level}%; background: var(--theme-grad);"
                  ></div>
                </div>
              </div>
            {/each}
          </div>
        </div>
      </div>

      <!-- Bento Card 3: Full-Width Additional Tools & Ecosystem (Zero Emojis!) -->
      <div class="skills-bento-card glass-card rounded-2xl p-6 sm:p-7 lg:col-span-2">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
          <div class="flex items-center gap-3">
            <div
              class="w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 border"
              style="background: rgba(144, 39, 241, 0.14); border-color: var(--border-subtle); color: var(--theme-pink);"
            >
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                  d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
              </svg>
            </div>
            <h3 class="text-lg font-bold" style="color: var(--text-primary);">
              {skillsText.additionalTitle}
            </h3>
          </div>
          <span class="text-xs font-medium uppercase tracking-widest" style="color: var(--text-muted);">
            Ecosystem &amp; Workflow
          </span>
        </div>

        <div class="flex flex-wrap gap-2.5">
          {#each ADDITIONAL_SKILLS as additionalSkill}
            <span
              class="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-medium border transition-colors duration-200 hover:border-purple-400"
              style="background: var(--bg-card-hover); border-color: var(--border-subtle); color: var(--text-secondary);"
            >
              <span class="w-1.5 h-1.5 rounded-full" style="background: var(--theme-pink);"></span>
              {additionalSkill}
            </span>
          {/each}
        </div>
      </div>
    </div>
  </div>
</section>
