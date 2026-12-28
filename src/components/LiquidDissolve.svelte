<script lang="ts">
  import { onMount } from 'svelte';
  import { gsap, ScrollTrigger } from '../utils/gsapSetup';
  import { currentLang } from '../stores/langStore';
  import { getPortfolioData } from '../data/portfolioData';

  type SurfaceTone = 'void' | 'amethyst';

  interface ActBreak {
    fromId: string;
    toId: string;
    fromTone: SurfaceTone;
    toTone: SurfaceTone;
    fromNum: string;
    toNum: string;
    seed: number;
  }

  const ACT_BREAKS: ActBreak[] = [
    { fromId: 'beranda',      toId: 'tentang',  fromTone: 'void',     toTone: 'amethyst', fromNum: '01', toNum: '02', seed: 1.2 },
    { fromId: 'keterampilan', toId: 'proyek',   fromTone: 'amethyst', toTone: 'void',     fromNum: '02', toNum: '03', seed: 3.7 },
    { fromId: 'proyek',       toId: 'kontak',   fromTone: 'void',     toTone: 'amethyst', fromNum: '03', toNum: '04', seed: 6.4 },
  ];

  const SECTION_META: Record<string, { act: number; tone: SurfaceTone; num: string; seed: number }> = {
    beranda:      { act: 1, tone: 'void',     num: '01', seed: 1.2 },
    tentang:      { act: 2, tone: 'amethyst', num: '02', seed: 2.3 },
    pengalaman:   { act: 2, tone: 'amethyst', num: '02', seed: 2.9 },
    keterampilan: { act: 2, tone: 'amethyst', num: '02', seed: 3.7 },
    proyek:       { act: 3, tone: 'void',     num: '03', seed: 5.1 },
    kontak:       { act: 4, tone: 'amethyst', num: '04', seed: 6.4 },
  };

  interface ActiveTransition {
    outId: string;
    inId: string;
    topTone: SurfaceTone;
    bottomTone: SurfaceTone;
    seed: number;
    direction: 1 | -1;
    mode: 'wheel' | 'time';
    landAtBottom: boolean;
    onComplete?: () => void;
  }

  // ── Silver Palace verbatim wheel-physics constants (60fps reference) ──
  const FRAME_MS = 1000 / 60;
  const FRICTION_FORWARD = 0.90;
  const FRICTION_REVERSE = 0.96;
  const IMPULSE_FORWARD = 0.095;
  const IMPULSE_REVERSE = 0.016;
  const IMPULSE_REVERSE_DECAY = 0.72;
  const MAX_SPEED = 0.045;
  const MAX_STEP_PER_FRAME = 0.01;
  const SPEED_EPSILON = 0.0002;
  const AUTO_COMPLETE_THRESHOLD = 0.92;
  const AUTO_COMPLETE_STEP = 0.0065;

  // Hysteresis for DOM swap behind the 100% solid canvas (wave finishes by 0.62)
  const SWAP_FORWARD_P = 0.67;
  const SWAP_BACK_P = 0.63;

  let canvasEl: HTMLCanvasElement;
  let chapterEl: HTMLDivElement;
  let chapterInnerEl: HTMLDivElement;
  let webglSupported = true;

  let chapterNum = '';
  let chapterTitle = '';

  function getLocalizedSectionLabel(sectionId: string): string {
    const data = getPortfolioData($currentLang);
    const navMatch = data.nav.find((n) => n.key === sectionId);
    return navMatch ? navMatch.label : sectionId;
  }

  type RGB = [number, number, number];

  const PALETTE: Record<'dark' | 'light', {
    void: RGB;
    amethyst: RGB;
    rimCore: RGB;
    rimAccent: RGB;
    bevel: RGB;
    ripple: RGB;
    orbA: RGB;
    orbB: RGB;
  }> = {
    dark: {
      void: [6 / 255, 1 / 255, 18 / 255],           // #060112
      amethyst: [22 / 255, 10 / 255, 44 / 255],     // #160a2c
      rimCore: [1.0, 0.98, 1.0],                    // white-hot silver-lavender
      rimAccent: [212 / 255, 72 / 255, 247 / 255],  // #d448f7 neon pink-violet
      bevel: [110 / 255, 76 / 255, 160 / 255],      // metallic silver-violet shimmer
      ripple: [228 / 255, 206 / 255, 255 / 255],    // faint pale lilac contour
      orbA: [144 / 255, 39 / 255, 241 / 255],
      orbB: [212 / 255, 72 / 255, 247 / 255],
    },
    light: {
      void: [253 / 255, 246 / 255, 255 / 255],      // #fdf6ff
      amethyst: [239 / 255, 224 / 255, 255 / 255],  // #efe0ff
      rimCore: [1.0, 1.0, 1.0],                     // crisp pearl white
      rimAccent: [144 / 255, 39 / 255, 241 / 255],  // #9027f1 deep violet
      bevel: [182 / 255, 134 / 255, 236 / 255],     // metallic lilac shimmer
      ripple: [144 / 255, 39 / 255, 241 / 255],     // subtle violet contour
      orbA: [144 / 255, 39 / 255, 241 / 255],
      orbB: [212 / 255, 72 / 255, 247 / 255],
    },
  };

  function readIsDark(): boolean {
    if (typeof document === 'undefined') return true;
    return !document.documentElement.classList.contains('light');
  }

  function getPaletteForTransition(dark: boolean, topTone: SurfaceTone, bottomTone: SurfaceTone) {
    const p = dark ? PALETTE.dark : PALETTE.light;
    return {
      top: p[topTone],
      bottom: p[bottomTone],
      rimCore: p.rimCore,
      rimAccent: p.rimAccent,
      bevel: p.bevel,
      ripple: p.ripple,
      orbA: p.orbA,
      orbB: p.orbB,
      darkFlag: dark ? 1.0 : 0.0,
      starBoost: topTone === 'void' ? 1.0 : 0.35,
    };
  }

  // ── Pre-baked 256x256 seamless multi-octave RGBA noise texture (cuts GPU shader cost by ~85%!) ──
  function createSeamlessNoiseTexture(gl: WebGLRenderingContext): WebGLTexture | null {
    const size = 256;
    const data = new Uint8Array(size * size * 4);

    // Deterministic periodic value noise on [0, period)
    function hashP(x: number, y: number, period: number, seed: number): number {
      const ix = ((x % period) + period) % period;
      const iy = ((y % period) + period) % period;
      const n = Math.sin(ix * 127.1 + iy * 311.7 + seed * 74.7) * 43758.5453123;
      return n - Math.floor(n);
    }

    function periodicNoise(u: number, v: number, period: number, seed: number): number {
      const x = u * period;
      const y = v * period;
      const x0 = Math.floor(x);
      const y0 = Math.floor(y);
      const fx = x - x0;
      const fy = y - y0;
      const sx = fx * fx * (3 - 2 * fx);
      const sy = fy * fy * (3 - 2 * fy);

      const a = hashP(x0, y0, period, seed);
      const b = hashP(x0 + 1, y0, period, seed);
      const c = hashP(x0, y0 + 1, period, seed);
      const d = hashP(x0 + 1, y0 + 1, period, seed);
      return (a * (1 - sx) + b * sx) * (1 - sy) + (c * (1 - sx) + d * sx) * sy;
    }

    function periodicFbm(u: number, v: number, basePeriod: number, octaves: number, seed: number): number {
      let sum = 0;
      let amp = 0.5;
      let norm = 0;
      let p = basePeriod;
      for (let o = 0; o < octaves; o++) {
        sum += amp * periodicNoise(u, v, p, seed + o * 13.37);
        norm += amp;
        p *= 2;
        amp *= 0.5;
      }
      return sum / norm;
    }

    let idx = 0;
    for (let y = 0; y < size; y++) {
      const v = y / size;
      for (let x = 0; x < size; x++) {
        const u = x / size;
        // R: broad billowing fBm, G: domain-warp channel, B: fine crisp lacy detail, A: granular sparkle
        const r = periodicFbm(u, v, 4, 4, 1.0);
        const g = periodicFbm(u, v, 4, 4, 31.7);
        const b = periodicFbm(u, v, 12, 3, 67.3);
        const a = hashP(x, y, size, 99.1);

        data[idx++] = Math.round(r * 255);
        data[idx++] = Math.round(g * 255);
        data[idx++] = Math.round(b * 255);
        data[idx++] = Math.round(a * 255);
      }
    }

    const tex = gl.createTexture();
    if (!tex) return null;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, size, size, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    return tex;
  }

  const VERT_SRC = `
    attribute vec2 a_pos;
    varying vec2 v_uv;
    void main() {
      v_uv = a_pos * 0.5 + 0.5;
      gl_Position = vec4(a_pos, 0.0, 1.0);
    }
  `;

  // Ultra-fast texture-backed shader: 4 hardware texture2D lookups instead of 25 procedural noise loops!
  const FRAG_SRC = `
    precision mediump float;

    varying vec2 v_uv;

    uniform sampler2D u_noiseTex;
    uniform vec2 u_res;
    uniform float u_time;
    uniform float u_backdropAlpha;
    uniform float u_waveProgress;
    uniform float u_exitAlpha;
    uniform float u_seed;
    uniform float u_isDark;
    uniform float u_flipY;
    uniform float u_starBoost;

    uniform vec3 u_topColor;
    uniform vec3 u_bottomColor;
    uniform vec3 u_rimCore;
    uniform vec3 u_rimAccent;
    uniform vec3 u_bevel;
    uniform vec3 u_ripple;
    uniform vec3 u_orbA;
    uniform vec3 u_orbB;

    void main() {
      vec2 uv = vec2(v_uv.x, mix(v_uv.y, 1.0 - v_uv.y, u_flipY));
      float aspect = u_res.x / max(u_res.y, 1.0);
      vec2 p = vec2(uv.x * aspect, uv.y);

      float t = u_time * 0.055;
      float pSweep = clamp(u_waveProgress, 0.0, 1.0);
      float outAlpha = clamp(u_exitAlpha, 0.0, 1.0);

      // Fast-path when solid veil is fully dissolved (p: 0.62 -> 0.90)
      if (pSweep >= 0.999) {
        gl_FragColor = vec4(u_bottomColor, outAlpha);
        return;
      }

      // Clean outgoing atmospheric surface
      vec3 topSurf = u_topColor;
      vec2 d1 = (v_uv - vec2(0.16, 0.72)) * vec2(aspect, 1.0);
      vec2 d2 = (v_uv - vec2(0.84, 0.28)) * vec2(aspect, 1.0);
      float orb1 = exp(-dot(d1, d1) * 2.5);
      float orb2 = exp(-dot(d2, d2) * 3.1);
      topSurf = mix(topSurf, u_orbA, orb1 * mix(0.05, 0.11, u_isDark));
      topSurf = mix(topSurf, u_orbB, orb2 * mix(0.04, 0.08, u_isDark));

      // Lightweight texture-sampled twinkling dust motes
      float starSample = texture2D(u_noiseTex, p * 0.48 + vec2(u_seed * 0.17, 0.0)).a;
      float star = smoothstep(0.985, 0.998, starSample) * (0.6 + 0.4 * sin(u_time * 2.2 + starSample * 40.0));
      topSurf += mix(vec3(1.0, 0.94, 0.82), u_rimAccent, step(0.992, starSample)) * star * u_isDark * u_starBoost * 0.8;

      if (pSweep <= 0.0005) {
        gl_FragColor = vec4(topSurf, clamp(u_backdropAlpha, 0.0, 1.0) * outAlpha);
        return;
      }

      // ── Fast GPU-Texture Domain-Warped Liquid Dissolve ──────────
      float scrollMorph = pSweep * 0.28;
      vec2 seedOff = vec2(u_seed * 0.13, u_seed * 0.29);

      // Lookup 1: domain warp vector
      vec4 warpTex = texture2D(u_noiseTex, p * 0.36 + seedOff + vec2(t * 0.45, -scrollMorph));
      vec2 q = (warpTex.rg - 0.5) * 0.42;

      // Lookup 2: warped macro & fine detail
      vec4 mainTex = texture2D(u_noiseTex, p * 0.52 + q + seedOff + vec2(-t * 0.22, -scrollMorph * 1.1));
      // Lookup 3: finer jagged crinkle layer
      vec4 fineTex = texture2D(u_noiseTex, p * 1.45 + q * 1.35 - vec2(t * 0.3, scrollMorph * 1.6));

      float entryTilt = (0.5 - uv.x) * 0.15 * (1.0 - pSweep * 0.80);
      float arch =
        entryTilt +
        sin(uv.x * 3.8 + u_seed * 2.1 + pSweep * 0.85) * 0.08 +
        cos(uv.x * 7.9 - u_seed * 1.4 - u_time * 0.09) * 0.032;

      float organicOffset =
        arch +
        (mainTex.r - 0.5) * 0.32 +
        (mainTex.b - 0.5) * 0.15 +
        (fineTex.b - 0.5) * 0.065;

      float frontY = mix(-0.27, 1.28, pSweep);
      float field = (frontY + organicOffset) - uv.y;

      // Early-exit pixels far outside the transition band (massive GPU win!)
      if (field > 0.29) {
        gl_FragColor = vec4(u_bottomColor, outAlpha);
        return;
      }
      if (field < -0.44) {
        gl_FragColor = vec4(topSurf, clamp(u_backdropAlpha, 0.0, 1.0) * outAlpha);
        return;
      }

      float activeEnv = smoothstep(0.0, 0.03, pSweep) * (1.0 - smoothstep(0.95, 1.0, pSweep));
      float bodyMask = smoothstep(-0.0035, 0.007, field);

      // Detached metallic droplets & lacy islands ahead of the crest
      float sprayZone = smoothstep(-0.26, -0.003, field) * (1.0 - smoothstep(-0.003, 0.012, field));
      float dropThreshold = mix(0.74, 0.48, clamp((field + 0.24) / 0.24, 0.0, 1.0));
      float droplets = smoothstep(dropThreshold, dropThreshold + 0.06, fineTex.r * 0.55 + fineTex.b * 0.45) * sprayZone * activeEnv;
      float specks = smoothstep(0.84, 0.94, fineTex.a) * sprayZone * 0.85 * activeEnv;

      // Razor-sharp white-silver molten rim + neon violet plasma aura
      float rimCore = exp(-pow(field * 82.0, 2.0)) * activeEnv;
      float rimAura = exp(-pow((field + 0.014) * 20.0, 2.0)) * 0.62 * activeEnv;
      float glint = 0.76 + 0.24 * sin(fineTex.b * 14.0 + u_time * 1.6);

      // Granular metallic silver-violet shimmer band right beneath the rim (Lookup 4)
      float shimmerZone = smoothstep(0.0, 0.025, field) * (1.0 - smoothstep(0.025, 0.26, field)) * activeEnv;
      float grain = texture2D(u_noiseTex, gl_FragCoord.xy / 192.0 + vec2(floor(u_time * 12.0) * 0.13, 0.0)).a;
      float sparkle = smoothstep(0.60, 0.95, grain) * shimmerZone;
      float bevelBand = smoothstep(0.004, 0.024, field) * (1.0 - smoothstep(0.024, 0.14, field)) * activeEnv;

      // Delicate wavy contour ripples hovering ahead of the wave
      float rippleZone = smoothstep(-0.40, -0.025, field) * (1.0 - smoothstep(-0.025, 0.0, field));
      float rippleLines = pow(abs(sin(field * 86.0 - u_time * 0.55 + mainTex.r * 3.4)), 12.0);
      float rippleAlpha = rippleLines * rippleZone * mix(0.18, 0.20, u_isDark) * activeEnv;

      vec3 upperCol = mix(topSurf, u_ripple, rippleAlpha);

      vec3 bodyCol = mix(u_bottomColor, u_bevel, bevelBand * mix(0.24, 0.42, u_isDark));
      bodyCol = mix(bodyCol, mix(u_bevel, u_rimCore, 0.65), sparkle * mix(0.32, 0.50, u_isDark));
      bodyCol = mix(bodyCol, u_rimCore, rimCore * 0.55);

      float auraStrength = rimAura * mix(0.35, 0.60, u_isDark);
      float coreStrength = rimCore * glint * mix(0.92, 1.0, u_isDark);
      float dropVis = clamp(droplets * 0.98 + specks * 0.78, 0.0, 1.0);
      vec3 dropletCol = mix(u_rimAccent, u_rimCore, smoothstep(0.18, 0.80, droplets));

      vec3 col = mix(upperCol, bodyCol, bodyMask);
      col = mix(col, u_rimAccent, clamp(auraStrength * (1.0 - bodyMask * 0.55), 0.0, 0.72));
      col = mix(col, dropletCol, dropVis * mix(0.78, 0.95, u_isDark) * (1.0 - bodyMask));
      col = mix(col, u_rimCore, clamp(coreStrength, 0.0, 1.0));

      float finalAlpha = max(clamp(u_backdropAlpha, 0.0, 1.0), clamp(bodyMask + coreStrength + dropVis, 0.0, 1.0));
      gl_FragColor = vec4(col, finalAlpha * outAlpha);
    }
  `;

  function compileShader(gl: WebGLRenderingContext, type: number, src: string) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.error('LiquidDissolve shader error:', gl.getShaderInfoLog(shader));
      gl.deleteShader(shader);
      return null;
    }
    return shader;
  }

  onMount(() => {
    const gl = canvasEl.getContext('webgl', {
      alpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      premultipliedAlpha: false,
      powerPreference: 'high-performance',
    });

    if (!gl) {
      webglSupported = false;
      return;
    }

    const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
    if (!vs || !fs) {
      webglSupported = false;
      return;
    }

    const program = gl.createProgram()!;
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.error('LiquidDissolve program error:', gl.getProgramInfoLog(program));
      webglSupported = false;
      return;
    }

    gl.useProgram(program);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );

    const posLoc = gl.getAttribLocation(program, 'a_pos');
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

    // Pre-bake 256x256 seamless GPU noise texture once on startup
    const noiseTex = createSeamlessNoiseTexture(gl);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, noiseTex);

    const loc = {
      noiseTex: gl.getUniformLocation(program, 'u_noiseTex'),
      res: gl.getUniformLocation(program, 'u_res'),
      time: gl.getUniformLocation(program, 'u_time'),
      backdropAlpha: gl.getUniformLocation(program, 'u_backdropAlpha'),
      waveProgress: gl.getUniformLocation(program, 'u_waveProgress'),
      exitAlpha: gl.getUniformLocation(program, 'u_exitAlpha'),
      seed: gl.getUniformLocation(program, 'u_seed'),
      isDark: gl.getUniformLocation(program, 'u_isDark'),
      flipY: gl.getUniformLocation(program, 'u_flipY'),
      starBoost: gl.getUniformLocation(program, 'u_starBoost'),
      topColor: gl.getUniformLocation(program, 'u_topColor'),
      bottomColor: gl.getUniformLocation(program, 'u_bottomColor'),
      rimCore: gl.getUniformLocation(program, 'u_rimCore'),
      rimAccent: gl.getUniformLocation(program, 'u_rimAccent'),
      bevel: gl.getUniformLocation(program, 'u_bevel'),
      ripple: gl.getUniformLocation(program, 'u_ripple'),
      orbA: gl.getUniformLocation(program, 'u_orbA'),
      orbB: gl.getUniformLocation(program, 'u_orbB'),
    };
    gl.uniform1i(loc.noiseTex, 0);

    function resize() {
      if (!canvasEl) return;
      // 1.15 DPR cap keeps edges razor-sharp while locking 60-120fps on integrated laptop GPUs
      const dpr = Math.min(window.devicePixelRatio || 1, 1.15);
      const w = Math.max(1, Math.round(window.innerWidth * dpr));
      const h = Math.max(1, Math.round(window.innerHeight * dpr));
      if (canvasEl.width !== w || canvasEl.height !== h) {
        canvasEl.width = w;
        canvasEl.height = h;
        gl!.viewport(0, 0, w, h);
      }
    }

    resize();
    window.addEventListener('resize', resize, { passive: true });

    // ── Act Bounds Cache (zero forced-layout getBoundingClientRect calls on scroll!) ──
    const ACT_BOUNDS: Record<number, { startId: string; endId: string }> = {
      1: { startId: 'beranda', endId: 'beranda' },
      2: { startId: 'tentang', endId: 'keterampilan' },
      3: { startId: 'proyek',  endId: 'proyek' },
      4: { startId: 'kontak',  endId: 'kontak' },
    };

    const cachedActRanges: Record<number, { minY: number; maxY: number }> = {
      1: { minY: 0, maxY: 0 },
      2: { minY: 0, maxY: 0 },
      3: { minY: 0, maxY: 0 },
      4: { minY: 0, maxY: 0 },
    };

    function refreshActBoundsCache() {
      const vh = window.innerHeight;
      const curY = window.scrollY;
      const maxDoc = Math.max(0, document.documentElement.scrollHeight - vh);

      for (const actNum of [1, 2, 3, 4]) {
        const spec = ACT_BOUNDS[actNum];
        const startEl = document.getElementById(spec.startId);
        const endEl = document.getElementById(spec.endId);
        if (!startEl || !endEl) {
          cachedActRanges[actNum] = { minY: 0, maxY: maxDoc };
          continue;
        }
        const minY = actNum === 1
          ? 0
          : Math.max(0, Math.min(maxDoc, Math.round(curY + startEl.getBoundingClientRect().top)));
        const maxY = actNum === 4
          ? maxDoc
          : Math.max(minY, Math.min(maxDoc, Math.round(curY + endEl.getBoundingClientRect().bottom - vh)));
        cachedActRanges[actNum] = { minY, maxY };
      }
    }

    function getActRange(act: number): { minY: number; maxY: number } {
      return cachedActRanges[act] ?? cachedActRanges[1];
    }

    refreshActBoundsCache();
    const layoutRo = new ResizeObserver(() => refreshActBoundsCache());
    const appRoot = document.getElementById('app');
    if (appRoot) layoutRo.observe(appRoot);
    window.addEventListener('load', refreshActBoundsCache, { passive: true });
    window.addEventListener('resize', refreshActBoundsCache, { passive: true });

    function getCurrentSectionId(): string {
      const ids = ['beranda', 'tentang', 'pengalaman', 'keterampilan', 'proyek', 'kontak'];
      const midY = window.innerHeight * 0.4;
      let best = 'beranda';
      let bestDist = Infinity;
      for (const id of ids) {
        const el = document.getElementById(id);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (rect.top <= midY && rect.bottom >= midY) return id;
        const dist = Math.abs(rect.top - midY);
        if (dist < bestDist) {
          bestDist = dist;
          best = id;
        }
      }
      return best;
    }

    function detectActFromScrollY(): number {
      const id = getCurrentSectionId();
      return SECTION_META[id]?.act ?? 1;
    }

    // ── Edge-Handling Constants ──
    const EDGE_THRESHOLD_PX = 90;
    const EDGE_SETTLE_MS = 180;
    const EDGE_ACCUM_DECAY_MS = 350;

    let currentAct = detectActFromScrollY();
    let isSameActScrolling = false;
    let lastWheelAt = 0;

    let edgeRestUntil = 0;
    let edgeAccum = 0;
    let edgeAccumDir: 1 | -1 | 0 = 0;
    let edgeAccumLastAt = 0;
    let edgeSettleTween: gsap.core.Tween | null = null;
    let edgeSettleTargetY: number | null = null;

    let activeTrans: ActiveTransition | null = null;
    let progress = 0;
    let wheelSpeed = 0;
    let autoCompleting = false;
    let cooldownUntil = 0;
    let lockedY = 0;
    let originY = 0;
    let destY = 0;
    let swappedToDest = false;

    let outgoingContent: HTMLElement | null = null;
    let incomingContentEl: HTMLElement | null = null;
    let timedTween: gsap.core.Tween | null = null;
    let timedProxy = { p: 0 };
    let canvasCleared = true;

    // On-demand rAF loop (zero idle CPU/GPU wakeups during normal scrolling!)
    let rafId = 0;
    const startTime = performance.now();
    let lastNow = startTime;

    function startRenderLoop() {
      if (rafId !== 0) return;
      lastNow = performance.now();
      rafId = requestAnimationFrame(render);
    }

    function stopRenderLoop() {
      if (rafId !== 0) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    }

    function getContentEl(sectionId: string): HTMLElement | null {
      const sec = document.getElementById(sectionId);
      if (!sec) return null;
      return sec.querySelector<HTMLElement>('.dissolve-content');
    }

    function clearInlineStyles(el: HTMLElement | null) {
      if (!el) return;
      el.style.opacity = '';
      el.style.transform = '';
      el.style.filter = '';
      el.style.pointerEvents = '';
      el.style.willChange = '';
    }

    function restoreOutgoingContent() {
      if (!outgoingContent) return;
      gsap.killTweensOf(outgoingContent);
      clearInlineStyles(outgoingContent);
      outgoingContent = null;
    }

    function restoreIncomingContent() {
      if (!incomingContentEl) return;
      gsap.killTweensOf(incomingContentEl);
      clearInlineStyles(incomingContentEl);
      incomingContentEl = null;
    }

    function computeDestY(inId: string, landAtBottom: boolean): number {
      const targetEl = document.getElementById(inId);
      if (!targetEl) return window.scrollY;
      const rect = targetEl.getBoundingClientRect();
      const vh = window.innerHeight;
      const maxScroll = Math.max(0, document.documentElement.scrollHeight - vh);
      const isActStart = ['beranda', 'tentang', 'proyek', 'kontak'].includes(inId);
      const raw = landAtBottom
        ? Math.round(window.scrollY + rect.bottom - vh)
        : Math.round(window.scrollY + rect.top - (isActStart ? 0 : 72));
      return Math.max(0, Math.min(maxScroll, raw));
    }

    function syncChapterBadge(p: number) {
      if (!chapterEl || !chapterInnerEl) return;
      const dir = activeTrans?.direction ?? 1;

      if (!activeTrans || p < 0.36 || p >= 0.89) {
        chapterEl.style.opacity = '0';
        chapterEl.style.transform = '';
        chapterInnerEl.style.clipPath =
          dir === 1 ? 'inset(100% 0% 0% 0%)' : 'inset(0% 0% 100% 0%)';
        return;
      }

      const revealT = Math.min(Math.max((p - 0.36) / 0.12, 0), 1);
      const revealEased = 1 - Math.pow(1 - revealT, 2.5);

      const exitT = Math.min(Math.max((p - 0.72) / 0.16, 0), 1);
      const exitEased = exitT * exitT * (3 - 2 * exitT);
      const alpha = revealEased * (1 - exitEased);

      const hiddenPct = ((1 - revealEased) * 100).toFixed(2);
      chapterInnerEl.style.clipPath =
        dir === 1
          ? `inset(${hiddenPct}% 0% 0% 0%)`
          : `inset(0% 0% ${hiddenPct}% 0%)`;

      const driftY = (1 - revealEased) * (dir === 1 ? 8 : -8) - exitEased * (dir === 1 ? 14 : -14);
      const scale = 1 - exitEased * 0.03;

      chapterEl.style.opacity = (alpha * 0.96).toFixed(4);
      chapterEl.style.transform = `translate3d(0, ${driftY.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
    }

    function syncOutgoingFade(p: number) {
      if (!outgoingContent || !activeTrans || swappedToDest) return;
      if (p <= 0.001) {
        clearInlineStyles(outgoingContent);
        return;
      }

      const dir = activeTrans.direction;
      const fadeT = Math.min(Math.max(p / 0.18, 0), 1);
      const eased = 1 - Math.pow(1 - fadeT, 3);
      const opacity = 1 - eased;
      const translateY = (dir === 1 ? -18 : 18) * eased;
      const scale = 1 - 0.02 * eased;

      outgoingContent.style.willChange = 'opacity, transform';
      outgoingContent.style.opacity = opacity.toFixed(4);
      outgoingContent.style.transform = `translate3d(0, ${translateY.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
      outgoingContent.style.pointerEvents = opacity < 0.25 ? 'none' : '';
    }

    function syncIncomingReveal(p: number) {
      if (!incomingContentEl || !activeTrans || !swappedToDest) return;

      const dir = activeTrans.direction;
      const revealT = Math.min(Math.max((p - 0.80) / 0.20, 0), 1);
      const eased = 1 - Math.pow(1 - revealT, 3);
      const translateY = (dir === 1 ? 20 : -20) * (1 - eased);
      const scale = 0.985 + 0.015 * eased;

      incomingContentEl.style.willChange = 'opacity, transform';
      incomingContentEl.style.opacity = eased.toFixed(4);
      incomingContentEl.style.transform = `translate3d(0, ${translateY.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
      incomingContentEl.style.pointerEvents = eased < 0.5 ? 'none' : '';
    }

    function syncDomSwap(p: number) {
      if (!activeTrans) return;

      // Hysteresis (forward >= 0.67, back <= 0.63) prevents ping-ponging ScrollTrigger on fast up/down jiggles
      if (!swappedToDest && p >= SWAP_FORWARD_P) {
        swappedToDest = true;
        if (outgoingContent) clearInlineStyles(outgoingContent);

        lockedY = destY;
        window.scrollTo({ top: destY, behavior: 'instant' as ScrollBehavior });
        ScrollTrigger.update();
        window.dispatchEvent(new CustomEvent('dissolve:section', { detail: { sectionId: activeTrans.inId } }));

        incomingContentEl = getContentEl(activeTrans.inId);
        if (incomingContentEl) {
          gsap.killTweensOf(incomingContentEl);
          incomingContentEl.style.opacity = '0';
          incomingContentEl.style.pointerEvents = 'none';
        }
      } else if (swappedToDest && p <= SWAP_BACK_P) {
        swappedToDest = false;
        restoreIncomingContent();

        lockedY = originY;
        window.scrollTo({ top: originY, behavior: 'instant' as ScrollBehavior });
        ScrollTrigger.update();
        window.dispatchEvent(new CustomEvent('dissolve:section', { detail: { sectionId: activeTrans.outId } }));

        outgoingContent = getContentEl(activeTrans.outId);
        if (outgoingContent) {
          outgoingContent.style.opacity = '0';
          outgoingContent.style.pointerEvents = 'none';
        }
      }
    }

    function clearCanvas() {
      if (canvasCleared) return;
      gl!.clearColor(0, 0, 0, 0);
      gl!.clear(gl!.COLOR_BUFFER_BIT);
      canvasCleared = true;
    }

    function cancelActiveTransition() {
      if (timedTween) {
        timedTween.kill();
        timedTween = null;
      }
      if (edgeSettleTween) {
        edgeSettleTween.kill();
        edgeSettleTween = null;
        edgeSettleTargetY = null;
        isSameActScrolling = false;
      }
      edgeAccum = 0;
      edgeAccumDir = 0;
      restoreOutgoingContent();
      restoreIncomingContent();
      activeTrans = null;
      swappedToDest = false;
      progress = 0;
      wheelSpeed = 0;
      autoCompleting = false;
      syncChapterBadge(0);
      clearCanvas();
      stopRenderLoop();
    }

    function applyWheelImpulse(deltaY: number) {
      if (!activeTrans || activeTrans.mode === 'time' || autoCompleting) return;
      const strength = Math.max(0.85, Math.min(Math.abs(deltaY) / 80, 2.0));
      const pushingForward = deltaY * activeTrans.direction > 0;

      if (pushingForward) {
        wheelSpeed += IMPULSE_FORWARD * strength;
      } else {
        const reverseGain = wheelSpeed > 0 ? IMPULSE_REVERSE : IMPULSE_REVERSE * IMPULSE_REVERSE_DECAY;
        wheelSpeed -= reverseGain * strength;
      }

      wheelSpeed = Math.max(-MAX_SPEED, Math.min(MAX_SPEED, wheelSpeed));
    }

    function beginWheelTransition(brk: ActBreak, dir: 1 | -1, alignedY: number, deltaY: number) {
      cancelActiveTransition();

      originY = alignedY;
      lockedY = alignedY;
      if (Math.abs(lockedY - window.scrollY) > 0.5) {
        window.scrollTo({ top: lockedY, behavior: 'instant' as ScrollBehavior });
      }

      const outId = dir === 1 ? brk.fromId : brk.toId;
      const inId = dir === 1 ? brk.toId : brk.fromId;
      const landAtBottom = dir === -1;

      destY = computeDestY(inId, landAtBottom);
      swappedToDest = false;

      activeTrans = {
        outId,
        inId,
        topTone: dir === 1 ? brk.fromTone : brk.toTone,
        bottomTone: dir === 1 ? brk.toTone : brk.fromTone,
        seed: brk.seed,
        direction: dir,
        mode: 'wheel',
        landAtBottom,
      };
      progress = 0;
      wheelSpeed = 0;
      autoCompleting = false;

      outgoingContent = getContentEl(outId);
      if (outgoingContent) {
        gsap.killTweensOf(outgoingContent);
      }

      chapterNum = dir === 1 ? brk.toNum : brk.fromNum;
      chapterTitle = getLocalizedSectionLabel(inId);

      applyWheelImpulse(deltaY);
      startRenderLoop();
    }

    function beginTimedNavigation(targetSectionId: string, onComplete?: () => void) {
      const targetEl = document.getElementById(targetSectionId);
      if (!targetEl) {
        onComplete?.();
        return;
      }

      const curId = getCurrentSectionId();
      const curMeta = SECTION_META[curId] ?? SECTION_META.beranda;
      const targetMeta = SECTION_META[targetSectionId] ?? SECTION_META.beranda;
      const targetY = computeDestY(targetSectionId, false);

      if (!activeTrans && Math.abs(targetY - window.scrollY) < 30) {
        onComplete?.();
        return;
      }

      if (!activeTrans && curMeta.act === targetMeta.act) {
        isSameActScrolling = true;
        gsap.to(window, {
          duration: 0.9,
          scrollTo: { y: targetY },
          ease: 'power3.inOut',
          onComplete: () => {
            isSameActScrolling = false;
            currentAct = targetMeta.act;
            onComplete?.();
          },
        });
        return;
      }

      cancelActiveTransition();

      const dir: 1 | -1 = targetY >= window.scrollY ? 1 : -1;
      const bottomTone = targetMeta.tone;
      const topTone: SurfaceTone = curMeta.tone === bottomTone
        ? (bottomTone === 'amethyst' ? 'void' : 'amethyst')
        : curMeta.tone;

      originY = window.scrollY;
      lockedY = originY;
      destY = targetY;
      swappedToDest = false;

      activeTrans = {
        outId: curId,
        inId: targetSectionId,
        topTone,
        bottomTone,
        seed: targetMeta.seed,
        direction: dir,
        mode: 'time',
        landAtBottom: false,
        onComplete,
      };
      progress = 0;
      wheelSpeed = 0;
      autoCompleting = false;

      outgoingContent = getContentEl(curId);
      if (outgoingContent) {
        gsap.killTweensOf(outgoingContent);
      }

      chapterNum = targetMeta.num;
      chapterTitle = getLocalizedSectionLabel(targetSectionId);

      timedProxy.p = 0;
      timedTween = gsap.to(timedProxy, {
        p: 1,
        duration: 2.35,
        ease: 'sine.inOut',
        onUpdate: () => {
          progress = timedProxy.p;
        },
        onComplete: () => {
          timedTween = null;
          progress = 1;
        },
      });
      startRenderLoop();
    }

    function settleToEdge(targetY: number, now: number) {
      // Never restart an in-flight settle toward the same edge (fixes fast-scroll sticking!)
      if (edgeSettleTween && edgeSettleTargetY === targetY) return;

      edgeAccum = 0;
      edgeAccumDir = 0;
      edgeRestUntil = now + EDGE_SETTLE_MS;

      if (Math.abs(window.scrollY - targetY) <= 1) return;

      if (edgeSettleTween) edgeSettleTween.kill();
      edgeSettleTargetY = targetY;
      isSameActScrolling = true;
      edgeSettleTween = gsap.to(window, {
        scrollTo: { y: targetY },
        duration: 0.12,
        ease: 'power2.out',
        onComplete: () => {
          isSameActScrolling = false;
          edgeSettleTween = null;
          edgeSettleTargetY = null;
        },
      });
    }

    function tryStartTransition(deltaY: number): boolean {
      const now = performance.now();
      const curY = window.scrollY;
      const nextY = curY + deltaY;
      const { minY, maxY } = getActRange(currentAct);

      if (now - edgeAccumLastAt > EDGE_ACCUM_DECAY_MS) {
        edgeAccum = 0;
        edgeAccumDir = 0;
      }

      if (deltaY > 0) {
        if (currentAct >= 4) return false;

        if (curY < maxY - 4 && nextY >= maxY - 4) {
          settleToEdge(maxY, now);
          return true;
        }

        if (curY >= maxY - 4) {
          if (now < cooldownUntil || now < edgeRestUntil) {
            if (Math.abs(curY - maxY) > 1 && !edgeSettleTween) {
              window.scrollTo({ top: maxY, behavior: 'instant' as ScrollBehavior });
            }
            return true;
          }

          if (edgeAccumDir !== 1) {
            edgeAccum = 0;
            edgeAccumDir = 1;
          }
          edgeAccum += Math.abs(deltaY);
          edgeAccumLastAt = now;

          if (edgeAccum < EDGE_THRESHOLD_PX) return true;

          edgeAccum = 0;
          edgeAccumDir = 0;
          const brk = ACT_BREAKS[currentAct - 1];
          if (brk) {
            beginWheelTransition(brk, 1, maxY, deltaY);
            return true;
          }
        }
      } else if (deltaY < 0) {
        if (currentAct <= 1) return false;

        if (curY > minY + 4 && nextY <= minY + 4) {
          settleToEdge(minY, now);
          return true;
        }

        if (curY <= minY + 4) {
          if (now < cooldownUntil || now < edgeRestUntil) {
            if (Math.abs(curY - minY) > 1 && !edgeSettleTween) {
              window.scrollTo({ top: minY, behavior: 'instant' as ScrollBehavior });
            }
            return true;
          }

          if (edgeAccumDir !== -1) {
            edgeAccum = 0;
            edgeAccumDir = -1;
          }
          edgeAccum += Math.abs(deltaY);
          edgeAccumLastAt = now;

          if (edgeAccum < EDGE_THRESHOLD_PX) return true;

          edgeAccum = 0;
          edgeAccumDir = 0;
          const brk = ACT_BREAKS[currentAct - 2];
          if (brk) {
            beginWheelTransition(brk, -1, minY, deltaY);
            return true;
          }
        }
      }

      edgeAccum = 0;
      edgeAccumDir = 0;
      return false;
    }

    function completeTransition() {
      if (!activeTrans) return;
      const trans = activeTrans;
      const targetMeta = SECTION_META[trans.inId];

      if (!swappedToDest) {
        window.scrollTo({ top: destY, behavior: 'instant' as ScrollBehavior });
        ScrollTrigger.update();
        window.dispatchEvent(new CustomEvent('dissolve:section', { detail: { sectionId: trans.inId } }));
      }

      syncChapterBadge(0);
      restoreOutgoingContent();
      restoreIncomingContent();
      clearCanvas();

      if (targetMeta) currentAct = targetMeta.act;
      activeTrans = null;
      swappedToDest = false;
      progress = 0;
      wheelSpeed = 0;
      autoCompleting = false;
      cooldownUntil = performance.now() + 200;
      edgeRestUntil = performance.now() + 220;
      edgeAccum = 0;
      edgeAccumDir = 0;
      stopRenderLoop();
      trans.onComplete?.();
    }

    function onScrollLock() {
      if (activeTrans) {
        if (Math.abs(window.scrollY - lockedY) > 2) {
          window.scrollTo({ top: lockedY, behavior: 'instant' as ScrollBehavior });
        }
        return;
      }

      if (isSameActScrolling) return;

      const curY = window.scrollY;
      const { minY, maxY } = getActRange(currentAct);
      const recentWheel = performance.now() - lastWheelAt < 420;

      if (recentWheel) {
        if (curY > maxY + 1) {
          window.scrollTo({ top: maxY, behavior: 'instant' as ScrollBehavior });
        } else if (curY < minY - 1) {
          window.scrollTo({ top: minY, behavior: 'instant' as ScrollBehavior });
        }
      } else if (curY > maxY + window.innerHeight * 0.45 || curY < minY - window.innerHeight * 0.45) {
        currentAct = detectActFromScrollY();
      }
    }

    function onWheel(e: WheelEvent) {
      if (Math.abs(e.deltaY) < 0.5) return;
      lastWheelAt = performance.now();

      let dy = e.deltaY;
      if (e.deltaMode === 1) dy *= 32;
      else if (e.deltaMode === 2) dy *= window.innerHeight;

      if (activeTrans) {
        e.preventDefault();
        applyWheelImpulse(dy);
        return;
      }

      if (tryStartTransition(dy)) {
        e.preventDefault();
      }
    }

    let lastTouchY: number | null = null;

    function onTouchStart(e: TouchEvent) {
      lastTouchY = e.touches[0]?.clientY ?? null;
    }

    function onTouchMove(e: TouchEvent) {
      if (lastTouchY === null || !e.touches[0]) return;
      lastWheelAt = performance.now();
      const currentY = e.touches[0].clientY;
      const dy = (lastTouchY - currentY) * 1.8;
      lastTouchY = currentY;
      if (Math.abs(dy) < 2) return;

      if (activeTrans) {
        e.preventDefault();
        applyWheelImpulse(dy);
        return;
      }

      if (tryStartTransition(dy)) {
        e.preventDefault();
      }
    }

    function onTouchEnd() {
      lastTouchY = null;
    }

    function onCancelEvent() {
      cancelActiveTransition();
    }

    function onNavigateEvent(e: Event) {
      const ce = e as CustomEvent<{ sectionId: string; onComplete?: () => void; handled?: boolean }>;
      if (!ce.detail?.sectionId) return;
      ce.detail.handled = true;
      beginTimedNavigation(ce.detail.sectionId, ce.detail.onComplete);
    }

    function onSyncEvent(e: Event) {
      const ce = e as CustomEvent<{ sectionId?: string }>;
      refreshActBoundsCache();
      if (ce.detail?.sectionId && SECTION_META[ce.detail.sectionId]) {
        currentAct = SECTION_META[ce.detail.sectionId].act;
      } else {
        currentAct = detectActFromScrollY();
      }
    }

    window.addEventListener('scroll', onScrollLock, { passive: true });
    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: false });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    window.addEventListener('dissolve:cancel', onCancelEvent);
    window.addEventListener('dissolve:navigate', onNavigateEvent);
    window.addEventListener('dissolve:sync', onSyncEvent);

    // ── On-Demand 60/120fps Physics + GPU-Texture WebGL Render Loop ──
    function render(now: number) {
      if (!activeTrans) {
        rafId = 0;
        return;
      }
      rafId = requestAnimationFrame(render);

      const dtMs = Math.min(now - lastNow, 50);
      lastNow = now;

      if (Math.abs(window.scrollY - lockedY) > 2) {
        window.scrollTo({ top: lockedY, behavior: 'instant' as ScrollBehavior });
      }

      if (activeTrans.mode === 'wheel') {
        const frames = dtMs / FRAME_MS;

        if (progress >= AUTO_COMPLETE_THRESHOLD) {
          autoCompleting = true;
        }

        if (autoCompleting) {
          progress = Math.min(1.0, progress + AUTO_COMPLETE_STEP * frames);
        } else {
          const step = Math.max(-MAX_STEP_PER_FRAME, Math.min(MAX_STEP_PER_FRAME, wheelSpeed)) * frames;
          progress = Math.max(0, Math.min(1, progress + step));

          const friction = wheelSpeed >= 0 ? FRICTION_FORWARD : FRICTION_REVERSE;
          wheelSpeed *= Math.pow(friction, frames);
          if (Math.abs(wheelSpeed) < SPEED_EPSILON) {
            wheelSpeed = 0;
          }
        }
      }

      syncOutgoingFade(progress);
      syncDomSwap(progress);
      syncChapterBadge(progress);
      syncIncomingReveal(progress);

      if (activeTrans.mode === 'wheel' && !autoCompleting && progress <= 0.0001 && wheelSpeed <= 0) {
        restoreOutgoingContent();
        restoreIncomingContent();
        activeTrans = null;
        swappedToDest = false;
        progress = 0;
        wheelSpeed = 0;
        cooldownUntil = now + 120;
        syncChapterBadge(0);
        clearCanvas();
        stopRenderLoop();
        return;
      }

      const backdropT = Math.min(Math.max(progress / 0.18, 0), 1);
      const backdropAlpha = 1 - Math.pow(1 - backdropT, 2.5);
      // Wave completes by p = 0.62 (safely before SWAP_FORWARD_P = 0.67 and SWAP_BACK_P = 0.63)
      const waveP = Math.min(Math.max((progress - 0.15) / 0.47, 0), 1);
      const exitAlpha = 1 - Math.min(Math.max((progress - 0.80) / 0.10, 0), 1);

      const pal = getPaletteForTransition(readIsDark(), activeTrans.topTone, activeTrans.bottomTone);
      const elapsed = (now - startTime) * 0.001;

      if (exitAlpha <= 0.001) {
        clearCanvas();
      } else {
        canvasCleared = false;
        gl!.clearColor(0, 0, 0, 0);
        gl!.clear(gl!.COLOR_BUFFER_BIT);

        gl!.uniform2f(loc.res, canvasEl.width, canvasEl.height);
        gl!.uniform1f(loc.time, elapsed);
        gl!.uniform1f(loc.backdropAlpha, backdropAlpha);
        gl!.uniform1f(loc.waveProgress, waveP);
        gl!.uniform1f(loc.exitAlpha, exitAlpha);
        gl!.uniform1f(loc.seed, activeTrans.seed);
        gl!.uniform1f(loc.isDark, pal.darkFlag);
        gl!.uniform1f(loc.flipY, activeTrans.direction === 1 ? 0.0 : 1.0);
        gl!.uniform1f(loc.starBoost, pal.starBoost);

        gl!.uniform3fv(loc.topColor, pal.top);
        gl!.uniform3fv(loc.bottomColor, pal.bottom);
        gl!.uniform3fv(loc.rimCore, pal.rimCore);
        gl!.uniform3fv(loc.rimAccent, pal.rimAccent);
        gl!.uniform3fv(loc.bevel, pal.bevel);
        gl!.uniform3fv(loc.ripple, pal.ripple);
        gl!.uniform3fv(loc.orbA, pal.orbA);
        gl!.uniform3fv(loc.orbB, pal.orbB);

        gl!.drawArrays(gl!.TRIANGLES, 0, 6);
      }

      if (progress >= 1.0) {
        completeTransition();
      }
    }

    return () => {
      stopRenderLoop();
      cancelActiveTransition();
      layoutRo.disconnect();
      window.removeEventListener('load', refreshActBoundsCache);
      window.removeEventListener('resize', refreshActBoundsCache);
      window.removeEventListener('resize', resize);
      window.removeEventListener('scroll', onScrollLock);
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('dissolve:cancel', onCancelEvent);
      window.removeEventListener('dissolve:navigate', onNavigateEvent);
      window.removeEventListener('dissolve:sync', onSyncEvent);
      if (noiseTex) gl.deleteTexture(noiseTex);
      gl.deleteBuffer(buf);
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    };
  });
</script>

{#if webglSupported}
  <canvas
    bind:this={canvasEl}
    aria-hidden="true"
    class="fixed inset-0 w-screen h-screen pointer-events-none select-none z-40 block"
  ></canvas>
{/if}

<!-- Subtle floating Act Chapter indicator revealed underneath as the wave crosses center -->
<div
  bind:this={chapterEl}
  aria-hidden="true"
  class="fixed inset-0 z-[41] pointer-events-none select-none flex items-center justify-center opacity-0"
>
  <div
    bind:this={chapterInnerEl}
    class="flex flex-col items-center justify-center py-2 px-4"
  >
    <span
      class="text-xs font-bold tracking-[0.38em] uppercase mb-2"
      style="color: var(--theme-pink);"
    >
      #{chapterNum}
    </span>
    <span
      class="text-2xl sm:text-4xl font-extrabold tracking-[0.22em] uppercase"
      style="color: var(--text-primary); text-shadow: 0 0 28px rgba(212, 72, 247, 0.35);"
    >
      {chapterTitle}
    </span>
    <div
      class="w-20 h-0.5 rounded-full mt-3.5"
      style="background: var(--theme-grad); box-shadow: 0 0 14px rgba(212, 72, 247, 0.55);"
    ></div>
  </div>
</div>
