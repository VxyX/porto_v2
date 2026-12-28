<script lang="ts">
  import { onMount, tick } from 'svelte';
  import { gsap } from '../utils/gsapSetup';
  import { currentLang } from '../stores/langStore';
  import { getPortfolioData } from '../data/portfolioData';

  let projectsSection: HTMLElement;
  let stageInfoEl: HTMLElement;

  let activeIndex = 0;
  let lightboxOpen = false;

  $: activeData = getPortfolioData($currentLang);
  $: projectsText = activeData.projectsSection;
  $: projects = activeData.projects;
  $: activeProject = projects[activeIndex] ?? projects[0];
  $: githubProfileUrl =
    activeData.socialLinks.find((s) => s.icon === 'github')?.url ?? 'https://github.com/VxyX';

  const CATEGORY_LABELS: Record<string, Record<string, string>> = {
    desktop_ai: { en: 'Desktop · Real-Time OCR', id: 'Desktop · OCR Real-Time', jp: 'デスクトップ · リアルタイムOCR' },
    web:        { en: 'Web Application', id: 'Aplikasi Web', jp: 'Webアプリ' },
    desktop:    { en: 'Desktop · Thesis', id: 'Desktop · Skripsi', jp: 'デスクトップ · 卒業論文' },
    game:       { en: '3D Game · Unity', id: 'Game 3D · Unity', jp: '3Dゲーム · Unity' },
  };

  const STATUS_LABELS: Record<string, Record<string, string>> = {
    in_progress: { en: 'In Progress', id: 'Dalam Pengembangan', jp: '開発中' },
  };

  function getCategoryLabel(cat: string): string {
    return CATEGORY_LABELS[cat]?.[$currentLang] ?? cat.toUpperCase();
  }

  function padIndex(i: number): string {
    return String(i + 1).padStart(2, '0');
  }

  async function selectProject(nextIdx: number) {
    const total = projects.length;
    if (!total) return;
    const wrapped = ((nextIdx % total) + total) % total;
    if (wrapped === activeIndex) return;

    const dir = wrapped > activeIndex ? 1 : -1;
    activeIndex = wrapped;

    await tick();

    // Lightweight GPU-only slide-fade on info panel; images crossfade via pre-decoded CSS opacity layers
    if (stageInfoEl) {
      gsap.fromTo(
        stageInfoEl,
        { opacity: 0, x: dir * 16 },
        { opacity: 1, x: 0, duration: 0.38, ease: 'power3.out', overwrite: true }
      );
    }
  }

  function handleKeydown(e: KeyboardEvent) {
    if (lightboxOpen) {
      if (e.key === 'Escape') lightboxOpen = false;
      return;
    }
    if (!projectsSection) return;
    const rect = projectsSection.getBoundingClientRect();
    const inView = rect.top < window.innerHeight * 0.6 && rect.bottom > window.innerHeight * 0.4;
    if (!inView) return;

    if (e.key === 'ArrowRight') selectProject(activeIndex + 1);
    else if (e.key === 'ArrowLeft') selectProject(activeIndex - 1);
  }

  onMount(() => {
    window.addEventListener('keydown', handleKeydown);

    const ctx = gsap.context(() => {
      gsap.from('.projects-header', {
        scrollTrigger: { trigger: '.projects-header', start: 'top 90%', once: true },
        y: 22,
        opacity: 0,
        duration: 0.75,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      });

      gsap.from('.projects-stage', {
        scrollTrigger: { trigger: '.projects-stage', start: 'top 90%', once: true },
        y: 26,
        opacity: 0,
        duration: 0.8,
        delay: 0.06,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      });

      gsap.from('.projects-dock', {
        scrollTrigger: { trigger: '.projects-dock', start: 'top 96%', once: true },
        y: 18,
        opacity: 0,
        duration: 0.7,
        delay: 0.1,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      });
    }, projectsSection);

    return () => {
      window.removeEventListener('keydown', handleKeydown);
      ctx.revert();
    };
  });
</script>

<section
  id="proyek"
  bind:this={projectsSection}
  class="relative min-h-screen lg:h-screen flex flex-col justify-center pt-20 pb-6 lg:pt-20 lg:pb-7 overflow-hidden bg-void"
>
  <!-- Static lightweight Aurora Violet Mesh (zero CSS filter blur, zero idle keyframes) -->
  <div
    aria-hidden="true"
    class="absolute inset-0 pointer-events-none z-0"
    style="background:
      radial-gradient(ellipse 58% 48% at 72% 48%, rgba(144, 39, 241, 0.20) 0%, rgba(144, 39, 241, 0.05) 48%, transparent 74%),
      radial-gradient(ellipse 46% 40% at 22% 56%, rgba(212, 72, 247, 0.12) 0%, transparent 70%);"
  ></div>

  <div class="dissolve-content max-w-7xl w-full mx-auto px-6 relative z-10 flex flex-col justify-between gap-5 lg:gap-6">
    <!-- Compact Top Header Row -->
    <div class="projects-header flex flex-col sm:flex-row sm:items-end justify-between gap-3">
      <div>
        <div class="section-eyebrow mb-1 flex items-center gap-2">
          <span class="w-5 h-px" style="background: var(--theme-grad);"></span>
          <span>#03 · Showcase</span>
        </div>
        <h2
          class="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight"
          style="color: var(--text-primary);"
        >
          {projectsText.title}
        </h2>
      </div>

      <!-- Counter + All GitHub CTA -->
      <div class="flex items-center gap-3 self-start sm:self-end">
        <div
          class="font-display text-xs sm:text-sm font-bold tracking-widest tabular-nums px-3 py-1.5 rounded-full border"
          style="background: var(--glass-bg); border-color: var(--border-subtle); color: var(--text-secondary);"
        >
          <span style="color: var(--theme-pink);">{padIndex(activeIndex)}</span>
          <span class="mx-1 opacity-40">/</span>
          <span>{padIndex(projects.length - 1)}</span>
        </div>

        <a
          href={githubProfileUrl}
          target="_blank"
          rel="noopener noreferrer"
          class="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold px-3.5 py-1.5 rounded-full border transition-colors duration-200 hover:border-purple-400"
          style="background: var(--glass-bg); border-color: var(--border-subtle); color: var(--text-primary);"
        >
          <span>{projectsText.moreProjects}</span>
          <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M7 17L17 7M17 7H8M17 7v9" />
          </svg>
        </a>
      </div>
    </div>

    <!-- Main Interactive Spotlight Stage (fits cleanly inside 1 desktop viewport) -->
    {#if activeProject}
      <div class="projects-stage grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-center">
        <!-- Left 5 Cols: Compact Editorial Details -->
        <div bind:this={stageInfoEl} class="lg:col-span-5 relative order-2 lg:order-1">
          <div
            aria-hidden="true"
            class="font-display font-bold select-none pointer-events-none leading-none text-6xl lg:text-7xl -mb-6 -ml-1 opacity-10"
            style="color: var(--theme-pink);"
          >
            {padIndex(activeIndex)}
          </div>

          <div class="flex flex-wrap items-center gap-2 mb-3">
            <div
              class="inline-flex items-center gap-2 px-3 py-1 rounded-full text-[11px] font-semibold tracking-wide uppercase border"
              style="background: rgba(144, 39, 241, 0.14); border-color: rgba(212, 72, 247, 0.32); color: var(--theme-pink-l);"
            >
              <span class="w-1.5 h-1.5 rounded-full" style="background: var(--theme-pink);"></span>
              {getCategoryLabel(activeProject.category)}
            </div>

            {#if 'status' in activeProject && activeProject.status === 'in_progress'}
              <div
                class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold tracking-wide uppercase border"
                style="background: rgba(245, 158, 11, 0.14); border-color: rgba(251, 191, 36, 0.38); color: #fbbf24;"
              >
                <span class="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse"></span>
                {STATUS_LABELS.in_progress[$currentLang]}
              </div>
            {/if}
          </div>

          <h3
            class="text-2xl sm:text-3xl font-bold mb-2.5 leading-tight"
            style="color: var(--text-primary);"
          >
            {activeProject.title}
          </h3>

          <div class="w-14 h-0.5 rounded-full mb-4" style="background: var(--theme-grad);"></div>

          <p
            class="text-sm sm:text-[15px] leading-relaxed mb-5"
            style="color: var(--text-secondary);"
          >
            {activeProject.description}
          </p>

          <!-- Tech Stack Pills -->
          <div class="flex flex-wrap gap-1.5 sm:gap-2 mb-5">
            {#each activeProject.technologies as tech}
              <span
                class="px-2.5 py-1 text-xs font-medium rounded-lg border"
                style="background: var(--glass-bg); border-color: var(--border-subtle); color: var(--text-secondary);"
              >
                {tech}
              </span>
            {/each}
          </div>

          <!-- Actions -->
          <div class="flex flex-wrap items-center gap-2.5">
            {#if activeProject.live && activeProject.live !== '#'}
              <a
                href={activeProject.live}
                target="_blank"
                rel="noopener noreferrer"
                class="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs sm:text-sm font-semibold text-white transition-opacity duration-200 hover:opacity-90"
                style="background: var(--theme-grad); box-shadow: 0 10px 24px -8px rgba(144, 39, 241, 0.55);"
              >
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                    d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                </svg>
                {projectsText.viewProject}
              </a>
            {/if}

            {#if activeProject.github && activeProject.github !== '#'}
              <a
                href={activeProject.github}
                target="_blank"
                rel="noopener noreferrer"
                class="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs sm:text-sm font-semibold text-white transition-opacity duration-200 hover:opacity-90"
                style="background: var(--theme-grad); box-shadow: 0 10px 24px -8px rgba(144, 39, 241, 0.55);"
              >
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                    d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" />
                </svg>
                {projectsText.viewCode}
              </a>
            {/if}

            <button
              type="button"
              on:click={() => (lightboxOpen = true)}
              class="inline-flex items-center gap-2 px-4 py-2.5 rounded-full text-xs sm:text-sm font-semibold border transition-colors duration-200"
              style="background: var(--glass-bg); border-color: var(--border-accent); color: var(--text-primary);"
            >
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                  d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
              </svg>
              <span>Preview</span>
            </button>
          </div>
        </div>

        <!-- Right 7 Cols: Pre-Decoded Stacked Display Frame (Zero Decode Lag on Switch!) -->
        <div class="lg:col-span-7 order-1 lg:order-2">
          <div class="glass-card rounded-2xl p-2 sm:p-3">
            <!-- Metallic window chrome bar -->
            <div class="flex items-center justify-between px-2 pb-2 mb-2 border-b" style="border-color: var(--border-subtle);">
              <div class="flex items-center gap-1.5" aria-hidden="true">
                <span class="w-2.5 h-2.5 rounded-full" style="background: rgba(212, 72, 247, 0.55);"></span>
                <span class="w-2.5 h-2.5 rounded-full" style="background: rgba(144, 39, 241, 0.45);"></span>
                <span class="w-2.5 h-2.5 rounded-full" style="background: rgba(255, 255, 255, 0.22);"></span>
              </div>
              <span class="text-[11px] font-medium tracking-wider uppercase truncate max-w-[60%]" style="color: var(--text-muted);">
                {activeProject.title}
              </span>
              <button
                type="button"
                on:click={() => (lightboxOpen = true)}
                aria-label="Expand preview"
                class="btn-plain p-1 rounded-md opacity-70 hover:opacity-100 transition-opacity"
                style="color: var(--text-secondary); background: transparent;"
              >
                <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                    d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
                </svg>
              </button>
            </div>

            <!-- Height-capped 16:10 Viewport with ALL images pre-decoded & GPU opacity crossfaded -->
            <button
              type="button"
              on:click={() => (lightboxOpen = true)}
              aria-label={`Open full preview of ${activeProject.title}`}
              class="btn-plain group relative block w-full aspect-[16/10] max-h-[46vh] lg:max-h-[52vh] rounded-xl overflow-hidden text-left p-0 border"
              style="border-color: var(--border-subtle); background: #0c041c; contain: strict;"
            >
              {#each projects as project, i}
                <img
                  src={project.image}
                  alt={project.title}
                  decoding="async"
                  class="absolute inset-0 w-full h-full object-cover transition-opacity duration-300"
                  style={i === activeIndex
                    ? 'opacity: 1; pointer-events: auto;'
                    : 'opacity: 0; pointer-events: none;'}
                />
              {/each}
              <div
                class="absolute inset-0 pointer-events-none"
                style="background: linear-gradient(180deg, rgba(11, 3, 27, 0.06) 0%, rgba(11, 3, 27, 0.0) 58%, rgba(11, 3, 27, 0.40) 100%); box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.08);"
              ></div>
            </button>
          </div>
        </div>
      </div>
    {/if}

    <!-- Compact Floating Thumbnail Dock -->
    <div class="projects-dock flex justify-center">
      <div
        class="glass-card rounded-full px-2.5 sm:px-3.5 py-2 inline-flex items-center gap-2 sm:gap-3"
        role="tablist"
        aria-label="Project selector"
      >
        <button
          type="button"
          on:click={() => selectProject(activeIndex - 1)}
          aria-label="Previous project"
          class="btn-plain w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center border transition-colors duration-200 hover:border-purple-400"
          style="background: var(--bg-card-hover); border-color: var(--border-subtle); color: var(--text-primary); padding: 0;"
        >
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7" />
          </svg>
        </button>

        <div class="flex items-center gap-2 sm:gap-2.5">
          {#each projects as project, i}
            {@const isSelected = i === activeIndex}
            <button
              type="button"
              role="tab"
              aria-selected={isSelected}
              aria-label={`Show project ${project.title}`}
              title={project.title}
              on:click={() => selectProject(i)}
              class="btn-plain relative w-12 h-9 sm:w-16 sm:h-11 rounded-lg overflow-hidden transition-all duration-200 p-0 border-2"
              style={isSelected
                ? 'border-color: var(--theme-pink); transform: scale(1.06); opacity: 1; box-shadow: 0 0 14px rgba(212, 72, 247, 0.45);'
                : 'border-color: transparent; opacity: 0.52;'}
            >
              <img
                src={project.image}
                alt={project.title}
                decoding="async"
                class="w-full h-full object-cover"
              />
              <span
                class="absolute bottom-0.5 right-0.5 text-[9px] font-display font-bold px-1 py-0.5 rounded bg-black/75 text-white leading-none"
              >
                {padIndex(i)}
              </span>
            </button>
          {/each}
        </div>

        <button
          type="button"
          on:click={() => selectProject(activeIndex + 1)}
          aria-label="Next project"
          class="btn-plain w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center border transition-colors duration-200 hover:border-purple-400"
          style="background: var(--bg-card-hover); border-color: var(--border-subtle); color: var(--text-primary); padding: 0;"
        >
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7" />
          </svg>
        </button>
      </div>
    </div>
  </div>
</section>

<!-- Fullscreen Preview Lightbox Modal -->
{#if lightboxOpen && activeProject}
  <div
    class="fixed inset-0 z-[70] flex items-center justify-center p-4 sm:p-8"
    style="background: rgba(6, 1, 18, 0.90);"
    role="dialog"
    aria-modal="true"
    aria-label={activeProject.title}
    on:click|self={() => (lightboxOpen = false)}
    on:keydown={(e) => { if (e.key === 'Escape') lightboxOpen = false; }}
    tabindex="-1"
  >
    <div class="glass-card max-w-5xl w-full rounded-2xl p-3 sm:p-4 relative">
      <div class="flex items-center justify-between px-2 pb-3 mb-3 border-b" style="border-color: var(--border-subtle);">
        <div>
          <div class="text-xs font-semibold uppercase tracking-wider" style="color: var(--theme-pink);">
            {getCategoryLabel(activeProject.category)}
          </div>
          <div class="text-lg font-bold" style="color: var(--text-primary);">
            {activeProject.title}
          </div>
        </div>
        <button
          type="button"
          on:click={() => (lightboxOpen = false)}
          aria-label="Close preview"
          class="btn-plain w-9 h-9 rounded-full flex items-center justify-center border"
          style="background: var(--bg-card-hover); border-color: var(--border-subtle); color: var(--text-primary); padding: 0;"
        >
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>
      <div class="rounded-xl overflow-hidden max-h-[75vh] flex items-center justify-center bg-black/50">
        <img
          src={activeProject.image}
          alt={activeProject.title}
          class="max-h-[75vh] w-auto object-contain"
        />
      </div>
    </div>
  </div>
{/if}
