<script lang="ts">
  import { onMount } from 'svelte';
  import { ScrollTrigger } from './utils/gsapSetup';
  import { getSectionFromPath } from './utils/sectionRoutes';
  import { activeAct, SECTION_TO_ACT, getStageElement } from './stores/actStore';
  import Header from './components/Header.svelte';
  import Hero from './components/Hero.svelte';
  import LiquidDissolve from './components/LiquidDissolve.svelte';
  import Preloader from './components/Preloader.svelte';
  import About from './components/About.svelte';
  import Experience from './components/Experience.svelte';
  import Skills from './components/Skills.svelte';
  import Projects from './components/Projects.svelte';
  import Contact from './components/Contact.svelte';
  import Footer from './components/Footer.svelte';

  // ── Theme & Preloader state ────────────────────────────────────
  let isDark = true;
  let showPreloader = true;

  function alignToInitialRoute() {
    const initialSection = getSectionFromPath(window.location.pathname) ?? 'beranda';
    const targetAct = SECTION_TO_ACT[initialSection] ?? 1;
    activeAct.set(targetAct);

    const stage = getStageElement(targetAct);
    const el = document.getElementById(initialSection);
    if (stage) {
      if (!el || ['beranda', 'tentang', 'proyek', 'kontak'].includes(initialSection)) {
        stage.scrollTop = 0;
      } else {
        const offset = Math.max(0, Math.round(stage.scrollTop + el.getBoundingClientRect().top - 72));
        stage.scrollTop = offset;
      }
    }

    ScrollTrigger.refresh();
    window.dispatchEvent(new CustomEvent('dissolve:sync', { detail: { sectionId: initialSection } }));
    window.dispatchEvent(new CustomEvent('dissolve:section', { detail: { sectionId: initialSection } }));
  }

  onMount(() => {
    const saved = localStorage.getItem('theme');
    isDark = saved ? saved === 'dark' : true;
    applyTheme(isDark);

    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }

    alignToInitialRoute();
  });

  function applyTheme(dark: boolean) {
    const html = document.documentElement;
    if (dark) {
      html.classList.add('dark');
      html.classList.remove('light');
    } else {
      html.classList.add('light');
      html.classList.remove('dark');
    }
    localStorage.setItem('theme', dark ? 'dark' : 'light');
  }

  function toggleTheme() {
    isDark = !isDark;
    applyTheme(isDark);
  }
</script>

<div class="bg-main relative w-full h-full">
  {#if showPreloader}
    <Preloader
      onBeforeReveal={alignToInitialRoute}
      onDone={() => {
        showPreloader = false;
      }}
    />
  {/if}

  <Header {isDark} {toggleTheme} />
  <LiquidDissolve />

  <!-- Act 1: Cosmic Void Intro (1-viewport stage) -->
  <div
    id="act-1"
    class="act-stage bg-void {$activeAct === 1 ? 'act-stage-active' : 'act-stage-hidden'}"
  >
    <Hero />
  </div>

  <!-- Act 2: Royal Amethyst Background / Resume (real scrollable stage with continuous ambient glow) -->
  <div
    id="act-2"
    class="act-stage bg-amethyst {$activeAct === 2 ? 'act-stage-active' : 'act-stage-hidden'}"
  >
    <div class="relative min-h-full overflow-hidden">
      <div
        aria-hidden="true"
        class="absolute inset-0 pointer-events-none z-0"
        style="background:
          radial-gradient(ellipse 48% 18% at 12% 10%, rgba(144, 39, 241, 0.14) 0%, transparent 70%),
          radial-gradient(ellipse 46% 18% at 88% 30%, rgba(212, 72, 247, 0.11) 0%, transparent 70%),
          radial-gradient(ellipse 50% 18% at 14% 58%, rgba(144, 39, 241, 0.12) 0%, transparent 70%),
          radial-gradient(ellipse 48% 18% at 86% 84%, rgba(212, 72, 247, 0.11) 0%, transparent 70%);"
      ></div>
      <About />
      <Experience />
      <Skills />
    </div>
  </div>

  <!-- Act 3: Deep Void Project Showcase (1-viewport stage) -->
  <div
    id="act-3"
    class="act-stage bg-void {$activeAct === 3 ? 'act-stage-active' : 'act-stage-hidden'}"
  >
    <Projects />
  </div>

  <!-- Act 4: Amethyst Closing & Footer (1-viewport stage with continuous ambient glow) -->
  <div
    id="act-4"
    class="act-stage bg-amethyst {$activeAct === 4 ? 'act-stage-active' : 'act-stage-hidden'}"
  >
    <div class="relative min-h-full flex flex-col overflow-hidden">
      <div
        aria-hidden="true"
        class="absolute inset-0 pointer-events-none z-0"
        style="background:
          radial-gradient(ellipse 46% 38% at 16% 32%, rgba(144, 39, 241, 0.12) 0%, transparent 70%),
          radial-gradient(ellipse 46% 38% at 84% 68%, rgba(212, 72, 247, 0.09) 0%, transparent 70%);"
      ></div>
      <Contact />
      <Footer />
    </div>
  </div>
</div>
