<script lang="ts">
  import { onMount } from 'svelte';
  import { gsap, ScrollTrigger } from '../utils/gsapSetup';
  import { currentLang } from '../stores/langStore';
  import { getPortfolioData } from '../data/portfolioData';

  let expSection: HTMLElement;

  $: activeData = getPortfolioData($currentLang);
  $: expText = activeData.experienceSection;
  $: experiences = activeData.experiences;

  onMount(() => {
    const scroller = expSection.closest('.act-stage') ?? window;
    const ctx = gsap.context(() => {
      gsap.from('.exp-title', {
        scrollTrigger: { trigger: '.exp-title', scroller, start: 'top 90%', once: true },
        y: 24,
        opacity: 0,
        duration: 0.85,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      });

      gsap.from('.exp-subtitle', {
        scrollTrigger: { trigger: '.exp-subtitle', scroller, start: 'top 92%', once: true },
        y: 20,
        opacity: 0,
        duration: 0.75,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      });

      gsap.utils.toArray<HTMLElement>('.exp-card').forEach((card) => {
        gsap.from(card, {
          scrollTrigger: { trigger: card, scroller, start: 'top 92%', once: true },
          y: 32,
          opacity: 0,
          duration: 0.8,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
        });
      });
    }, expSection);

    return () => ctx.revert();
  });

  function getBadgeColor(type: string) {
    if (type === 'education') return 'rgba(144, 39, 241, 0.15)';
    if (type === 'work') return 'rgba(212, 72, 247, 0.15)';
    return 'rgba(59, 130, 246, 0.15)';
  }

  function getBadgeTextColor(type: string) {
    if (type === 'education') return 'var(--theme-pink-l)';
    if (type === 'work') return 'var(--theme-pink)';
    return '#60a5fa';
  }

  function getTagStyle(type: string) {
    if (type === 'education') {
      return 'background: rgba(144, 39, 241, 0.12); color: var(--theme-pink-l); border-color: rgba(144, 39, 241, 0.35);';
    }
    if (type === 'work') {
      return 'background: rgba(212, 72, 247, 0.12); color: var(--theme-pink); border-color: rgba(212, 72, 247, 0.35);';
    }
    return 'background: rgba(59, 130, 246, 0.12); color: #60a5fa; border-color: rgba(59, 130, 246, 0.35);';
  }
</script>

<section
  id="pengalaman"
  bind:this={expSection}
  class="relative py-24"
>

  <div class="max-w-6xl mx-auto px-6 relative z-10">
    <div class="text-center mb-16">
      <div class="section-eyebrow mb-2">Career &amp; Education</div>
      <h2
        class="exp-title text-3xl sm:text-4xl font-bold mb-4"
        style="color: var(--text-primary);"
      >
        {expText.title}
      </h2>
      <p
        class="exp-subtitle max-w-2xl mx-auto text-sm sm:text-base"
        style="color: var(--text-muted);"
      >
        {expText.subtitle}
      </p>
    </div>

    <!-- Glowing Gradient Timeline Wrapper -->
    <div class="relative ml-5 md:ml-24 space-y-10">
      <!-- Vertical Luminous Gradient Beam -->
      <div
        aria-hidden="true"
        class="absolute left-0 top-2 bottom-2 w-0.5 rounded-full"
        style="background: linear-gradient(180deg, var(--theme-pink) 0%, var(--theme-purple) 60%, transparent 100%); box-shadow: 0 0 14px rgba(212, 72, 247, 0.45);"
      ></div>

      {#each experiences as exp}
        <div class="exp-card relative pl-9 md:pl-12 group">
          <!-- Vector SVG Timeline Node -->
          <div
            class="absolute -left-[20px] top-3 w-10 h-10 rounded-full flex items-center justify-center border transition-transform duration-300 group-hover:scale-110"
            style="background: var(--bg-amethyst); border-color: var(--theme-pink); color: var(--theme-pink); box-shadow: 0 0 18px rgba(144, 39, 241, 0.35);"
          >
            {#if exp.type === 'education'}
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                  d="M12 14l9-5-9-5-9 5 9 5zm0 0l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14zm-4 6v-7.5l4-2.222" />
              </svg>
            {:else if exp.type === 'work'}
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                  d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
              </svg>
            {:else}
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                  d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
            {/if}
          </div>

          <!-- Specular Glass Card Content -->
          <div
            class="glass-card p-6 md:p-8 rounded-2xl hover-lift"
          >
            <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
              <span
                class="px-3 py-1 text-xs rounded-full font-semibold uppercase tracking-wider"
                style="background: {getBadgeColor(exp.type)}; color: {getBadgeTextColor(exp.type)};"
              >
                {expText.typeLabels[exp.type as keyof typeof expText.typeLabels] || exp.type}
              </span>
              <span
                class="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1 rounded-full border"
                style="color: var(--text-muted); border-color: var(--border-subtle); background: var(--bg-card-hover);"
              >
                <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                    d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
                {exp.period}
              </span>
            </div>

            <h3 class="text-xl font-bold mb-1" style="color: var(--text-primary);">
              {exp.role}
            </h3>
            <div class="text-sm font-semibold mb-4" style="color: var(--theme-pink);">
              {exp.company}
            </div>

            {#if exp.description}
              <p class="mb-3 leading-relaxed text-sm whitespace-pre-line" style="color: var(--text-secondary);">
                {exp.description}
              </p>
            {/if}

            {#if exp.details && exp.details.length > 0}
              <ul class="mb-5 space-y-1.5 text-sm list-disc list-inside leading-relaxed" style="color: var(--text-secondary);">
                {#each exp.details as detail}
                  <li>{detail}</li>
                {/each}
              </ul>
            {/if}

            <div class="flex flex-wrap gap-2">
              {#each exp.technologies as tech}
                <span
                  class="px-3 py-1 text-xs rounded-lg font-medium border transition-colors duration-200"
                  style={getTagStyle(exp.type)}
                >
                  {tech}
                </span>
              {/each}
            </div>
          </div>
        </div>
      {/each}
    </div>
  </div>
</section>
