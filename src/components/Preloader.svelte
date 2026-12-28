<script lang="ts">
  import { onMount } from 'svelte';
  import { gsap } from '../utils/gsapSetup';

  /** Called right before the radial portal opens, while screen is still 100% covered */
  export let onBeforeReveal: () => void = () => {};
  /** Called once the portal finishes opening and Preloader is ready to unmount */
  export let onDone: () => void = () => {};

  let canvasEl: HTMLCanvasElement;
  let logoEl: HTMLDivElement;
  let progressEl: HTMLDivElement;
  let webglSupported = true;

  let displayPct = 0;
  let statusText = 'INITIALIZING';

  const PRELOAD_IMAGES = [
    '/img/profil2.jpg',
    '/img/project_img/KenyakuOCR_v2.jpg',
    '/img/project_img/SobatDimsum.png',
    '/img/project_img/OCR_JP.png',
    '/img/project_img/3DPong.png',
    '/img/project_img/UniBookStore.png',
  ];

  function createNoiseTexture(gl: WebGLRenderingContext): WebGLTexture | null {
    const size = 256;
    const data = new Uint8Array(size * size * 4);

    function hashP(x: number, y: number, period: number, seed: number): number {
      const ix = ((x % period) + period) % period;
      const iy = ((y % period) + period) % period;
      const n = Math.sin(ix * 127.1 + iy * 311.7 + seed * 74.7) * 43758.5453123;
      return n - Math.floor(n);
    }

    function pNoise(u: number, v: number, period: number, seed: number): number {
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

    function pFbm(u: number, v: number, basePeriod: number, octaves: number, seed: number): number {
      let sum = 0;
      let amp = 0.5;
      let norm = 0;
      let p = basePeriod;
      for (let o = 0; o < octaves; o++) {
        sum += amp * pNoise(u, v, p, seed + o * 13.37);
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
        data[idx++] = Math.round(pFbm(u, v, 4, 4, 2.5) * 255);
        data[idx++] = Math.round(pFbm(u, v, 4, 4, 27.1) * 255);
        data[idx++] = Math.round(pFbm(u, v, 12, 3, 59.3) * 255);
        data[idx++] = Math.round(hashP(x, y, size, 88.7) * 255);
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

  const FRAG_SRC = `
    precision mediump float;

    varying vec2 v_uv;

    uniform sampler2D u_noiseTex;
    uniform vec2 u_res;
    uniform float u_time;
    uniform float u_reveal; // 0.0 = fully closed dark curtain, 1.0 = radial portal fully open
    uniform float u_isDark;

    uniform vec3 u_bgColor;
    uniform vec3 u_rimCore;
    uniform vec3 u_rimAccent;
    uniform vec3 u_bevel;
    uniform vec3 u_ripple;

    void main() {
      float aspect = u_res.x / max(u_res.y, 1.0);
      vec2 centered = (v_uv - 0.5) * vec2(aspect, 1.0);
      float dist = length(centered);
      vec2 p = vec2(v_uv.x * aspect, v_uv.y);

      float t = u_time * 0.06;

      // Ambient cosmic curtain color
      vec3 bg = u_bgColor;
      float centerGlow = exp(-dist * dist * 3.8);
      bg = mix(bg, u_rimAccent, centerGlow * mix(0.05, 0.10, u_isDark));

      // Subtle twinkling stars while closed
      float starSample = texture2D(u_noiseTex, p * 0.52 + vec2(0.11, 0.07)).a;
      float star = smoothstep(0.986, 0.998, starSample) * (0.6 + 0.4 * sin(u_time * 2.4 + starSample * 40.0));
      bg += mix(vec3(1.0, 0.94, 0.82), u_rimAccent, step(0.992, starSample)) * star * u_isDark * 0.75;

      // Fast-path while loading (portal not open yet)
      if (u_reveal <= 0.0005) {
        gl_FragColor = vec4(bg, 1.0);
        return;
      }

      // Organic domain-warped radial portal edge
      vec4 warpTex = texture2D(u_noiseTex, p * 0.42 + vec2(t * 0.5, -t * 0.35));
      vec2 q = (warpTex.rg - 0.5) * 0.38;

      vec4 mainTex = texture2D(u_noiseTex, p * 0.62 + q - vec2(t * 0.25, u_reveal * 0.25));
      vec4 fineTex = texture2D(u_noiseTex, p * 1.55 + q * 1.35 + vec2(t * 0.3, u_reveal * 0.4));

      float angle = atan(centered.y, centered.x);
      float angularWave =
        sin(angle * 3.0 + u_reveal * 2.2) * 0.032 +
        cos(angle * 5.0 - u_time * 0.4) * 0.018;

      float organicOffset =
        angularWave +
        (mainTex.r - 0.5) * 0.22 +
        (mainTex.b - 0.5) * 0.11 +
        (fineTex.b - 0.5) * 0.05;

      // Max distance from center to screen corner + margin for organic tendrils
      float maxR = length(vec2(aspect * 0.5, 0.5)) + 0.34;
      // Starts tightly behind the center </> MFR monogram so ignition erupts straight from the logo
      float portalR = mix(-0.08, maxR, u_reveal);

      // field > 0 = still covered by curtain, field < 0 = open portal revealing page!
      float field = (dist + organicOffset) - portalR;

      // Early exits
      if (field < -0.26) {
        discard;
      }
      if (field > 0.34) {
        gl_FragColor = vec4(bg, 1.0);
        return;
      }

      float activeEnv = smoothstep(0.0, 0.05, u_reveal) * (1.0 - smoothstep(0.93, 1.0, u_reveal));
      float curtainMask = smoothstep(-0.004, 0.008, field);

      // Trailing metallic droplets floating inside the newly opened portal edge
      float sprayZone = smoothstep(-0.22, -0.003, field) * (1.0 - smoothstep(-0.003, 0.014, field));
      float dropThresh = mix(0.76, 0.48, clamp((field + 0.20) / 0.20, 0.0, 1.0));
      float droplets = smoothstep(dropThresh, dropThresh + 0.06, fineTex.r * 0.55 + fineTex.b * 0.45) * sprayZone * activeEnv;
      float specks = smoothstep(0.84, 0.94, fineTex.a) * sprayZone * 0.85 * activeEnv;

      // Molten white-silver core rim + neon pink-violet plasma aura
      float rimCore = exp(-pow(field * 78.0, 2.0)) * activeEnv;
      float rimAura = exp(-pow((field - 0.012) * 20.0, 2.0)) * 0.65 * activeEnv;
      float glint = 0.76 + 0.24 * sin(fineTex.b * 15.0 + u_time * 1.8);

      // Granular metallic sparkle band hugging the curtain edge
      float shimmerZone = smoothstep(0.0, 0.025, field) * (1.0 - smoothstep(0.025, 0.22, field)) * activeEnv;
      float grain = texture2D(u_noiseTex, gl_FragCoord.xy / 192.0 + vec2(floor(u_time * 12.0) * 0.13, 0.0)).a;
      float sparkle = smoothstep(0.60, 0.95, grain) * shimmerZone;
      float bevelBand = smoothstep(0.004, 0.024, field) * (1.0 - smoothstep(0.024, 0.12, field)) * activeEnv;

      // Faint concentric wavy contour ripples expanding ahead into the dark curtain
      float rippleZone = smoothstep(0.02, 0.06, field) * (1.0 - smoothstep(0.06, 0.30, field));
      float rippleLines = pow(abs(sin(field * 84.0 - u_time * 0.7 + mainTex.r * 3.0)), 12.0);
      float rippleAlpha = rippleLines * rippleZone * mix(0.16, 0.20, u_isDark) * activeEnv;

      vec3 curtainCol = mix(bg, u_ripple, rippleAlpha);
      curtainCol = mix(curtainCol, u_bevel, bevelBand * mix(0.25, 0.44, u_isDark));
      curtainCol = mix(curtainCol, mix(u_bevel, u_rimCore, 0.65), sparkle * mix(0.32, 0.52, u_isDark));

      float auraStrength = rimAura * mix(0.38, 0.65, u_isDark);
      float coreStrength = rimCore * glint * mix(0.92, 1.0, u_isDark);
      float dropVis = clamp(droplets * 0.96 + specks * 0.78, 0.0, 1.0);
      vec3 dropletCol = mix(u_rimAccent, u_rimCore, smoothstep(0.18, 0.80, droplets));

      vec3 fxCol = mix(u_rimAccent, dropletCol, clamp(dropVis * 1.15, 0.0, 1.0));
      fxCol = mix(fxCol, u_rimCore, clamp(coreStrength * 1.25, 0.0, 1.0));

      vec3 col = mix(fxCol, curtainCol, curtainMask);
      col = mix(col, u_rimAccent, clamp(auraStrength * (1.0 - curtainMask * 0.45), 0.0, 0.75));
      col = mix(col, u_rimCore, clamp(coreStrength, 0.0, 1.0));

      float alpha = clamp(
        curtainMask +
        coreStrength * 0.98 +
        auraStrength * 0.75 +
        dropVis * 0.95,
        0.0,
        1.0
      );

      gl_FragColor = vec4(col, alpha);
    }
  `;

  function compileShader(gl: WebGLRenderingContext, type: number, src: string) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.error('Preloader shader error:', gl.getShaderInfoLog(shader));
      gl.deleteShader(shader);
      return null;
    }
    return shader;
  }

  onMount(() => {
    const savedTheme = localStorage.getItem('theme');
    const isDark = savedTheme ? savedTheme === 'dark' : true;

    // Block ALL scroll/wheel/touch/key inputs in capture phase until portal reveal finishes!
    const blockEvent = (e: Event) => {
      e.preventDefault();
      e.stopImmediatePropagation();
    };
    const blockScrollKeys = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Space', ' ', 'Home', 'End'].includes(e.key)) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    };

    window.addEventListener('wheel', blockEvent, { capture: true, passive: false });
    window.addEventListener('touchmove', blockEvent, { capture: true, passive: false });
    window.addEventListener('keydown', blockScrollKeys, { capture: true, passive: false });

    // ── WebGL Setup ─────────────────────────────────────────────
    const gl = canvasEl?.getContext('webgl', {
      alpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      premultipliedAlpha: false,
      powerPreference: 'high-performance',
    });

    let program: WebGLProgram | null = null;
    let vs: WebGLShader | null = null;
    let fs: WebGLShader | null = null;
    let buf: WebGLBuffer | null = null;
    let noiseTex: WebGLTexture | null = null;
    let loc: Record<string, WebGLUniformLocation | null> = {};

    if (gl) {
      vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
      fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
      if (vs && fs) {
        program = gl.createProgram()!;
        gl.attachShader(program, vs);
        gl.attachShader(program, fs);
        gl.linkProgram(program);
        if (gl.getProgramParameter(program, gl.LINK_STATUS)) {
          gl.useProgram(program);
          buf = gl.createBuffer();
          gl.bindBuffer(gl.ARRAY_BUFFER, buf);
          gl.bufferData(
            gl.ARRAY_BUFFER,
            new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
            gl.STATIC_DRAW
          );
          const posLoc = gl.getAttribLocation(program, 'a_pos');
          gl.enableVertexAttribArray(posLoc);
          gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

          noiseTex = createNoiseTexture(gl);
          gl.activeTexture(gl.TEXTURE0);
          gl.bindTexture(gl.TEXTURE_2D, noiseTex);

          loc = {
            noiseTex: gl.getUniformLocation(program, 'u_noiseTex'),
            res: gl.getUniformLocation(program, 'u_res'),
            time: gl.getUniformLocation(program, 'u_time'),
            reveal: gl.getUniformLocation(program, 'u_reveal'),
            isDark: gl.getUniformLocation(program, 'u_isDark'),
            bgColor: gl.getUniformLocation(program, 'u_bgColor'),
            rimCore: gl.getUniformLocation(program, 'u_rimCore'),
            rimAccent: gl.getUniformLocation(program, 'u_rimAccent'),
            bevel: gl.getUniformLocation(program, 'u_bevel'),
            ripple: gl.getUniformLocation(program, 'u_ripple'),
          };
          gl.uniform1i(loc.noiseTex, 0);
        } else {
          webglSupported = false;
        }
      } else {
        webglSupported = false;
      }
    } else {
      webglSupported = false;
    }

    function resize() {
      if (!canvasEl || !gl) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.15);
      const w = Math.max(1, Math.round(window.innerWidth * dpr));
      const h = Math.max(1, Math.round(window.innerHeight * dpr));
      if (canvasEl.width !== w || canvasEl.height !== h) {
        canvasEl.width = w;
        canvasEl.height = h;
        gl.viewport(0, 0, w, h);
      }
    }

    resize();
    window.addEventListener('resize', resize, { passive: true });

    const bgColor = isDark ? [6 / 255, 1 / 255, 18 / 255] : [253 / 255, 246 / 255, 255 / 255];
    const rimCore = isDark ? [1.0, 0.98, 1.0] : [1.0, 1.0, 1.0];
    const rimAccent = isDark ? [212 / 255, 72 / 255, 247 / 255] : [144 / 255, 39 / 255, 241 / 255];
    const bevel = isDark ? [110 / 255, 76 / 255, 160 / 255] : [182 / 255, 134 / 255, 236 / 255];
    const ripple = isDark ? [228 / 255, 206 / 255, 255 / 255] : [144 / 255, 39 / 255, 241 / 255];

    const anim = { reveal: 0, pct: 0 };
    let rafId = 0;
    const startTime = performance.now();

    function syncLogoBurn(reveal: number) {
      if (!logoEl) return;
      if (reveal <= 0.001) return;

      // Phase A (0.00 -> 0.12): </> MFR flares white-hot right as the molten spark ignites in the center
      const flareT = Math.min(reveal / 0.12, 1);
      // Phase B (0.06 -> 0.30): Radial hole burns straight through </> MFR in lockstep with the expanding wave
      const burnT = Math.min(Math.max((reveal - 0.06) / 0.24, 0), 1);
      const burnEased = burnT * burnT * (3 - 2 * burnT);

      const scale = 1 + 0.08 * flareT + 0.06 * burnEased;
      const holePct = burnEased * 115;
      const edgePct = Math.min(holePct + 16, 130);
      const opacity = Math.max(0, 1 - Math.max(0, (burnT - 0.72) / 0.28));

      const glowPx = Math.round(14 + flareT * 26);
      const brightness = (1 + flareT * 0.95).toFixed(2);

      logoEl.style.transform = `scale(${scale.toFixed(4)})`;
      logoEl.style.opacity = opacity.toFixed(4);
      logoEl.style.filter = `brightness(${brightness}) drop-shadow(0 0 ${glowPx}px rgba(245, 220, 255, 0.95)) drop-shadow(0 0 ${Math.round(glowPx * 1.6)}px rgba(212, 72, 247, 0.85))`;

      if (burnEased > 0.001) {
        const mask = `radial-gradient(circle, transparent ${holePct.toFixed(1)}%, black ${edgePct.toFixed(1)}%)`;
        logoEl.style.maskImage = mask;
        logoEl.style.webkitMaskImage = mask;
      }
    }

    function render(now: number) {
      rafId = requestAnimationFrame(render);
      syncLogoBurn(anim.reveal);
      if (!gl || !webglSupported || !program) return;

      const elapsed = (now - startTime) * 0.001;
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);

      gl.uniform2f(loc.res, canvasEl.width, canvasEl.height);
      gl.uniform1f(loc.time, elapsed);
      gl.uniform1f(loc.reveal, anim.reveal);
      gl.uniform1f(loc.isDark, isDark ? 1.0 : 0.0);

      gl.uniform3fv(loc.bgColor, bgColor);
      gl.uniform3fv(loc.rimCore, rimCore);
      gl.uniform3fv(loc.rimAccent, rimAccent);
      gl.uniform3fv(loc.bevel, bevel);
      gl.uniform3fv(loc.ripple, ripple);

      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }

    rafId = requestAnimationFrame(render);

    // ── Real Asset Preloading (Fonts + Hero/Project Images, capped at 1.6s max) ──
    let completed = 0;
    const totalTasks = PRELOAD_IMAGES.length + 1; // +1 for document.fonts
    let finished = false;
    let pctTween: gsap.core.Tween | null = null;
    let exitTl: gsap.core.Timeline | null = null;

    function bumpProgress(targetPct: number) {
      if (pctTween) pctTween.kill();
      pctTween = gsap.to(anim, {
        pct: Math.max(anim.pct, targetPct),
        duration: 0.35,
        ease: 'power2.out',
        onUpdate: () => {
          displayPct = Math.round(anim.pct);
        },
      });
    }

    function markTaskDone() {
      completed++;
      const ratio = Math.min(completed / totalTasks, 1);
      bumpProgress(Math.round(ratio * 92));
    }

    const fontPromise = (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => markTaskDone());
    const imagePromises = PRELOAD_IMAGES.map(
      (src) =>
        new Promise<void>((resolve) => {
          const img = new Image();
          img.onload = () => {
            markTaskDone();
            resolve();
          };
          img.onerror = () => {
            markTaskDone();
            resolve();
          };
          img.src = src;
        })
    );

    const minDisplayMs = new Promise<void>((r) => setTimeout(r, 680));
    const maxCapMs = new Promise<void>((r) => setTimeout(r, 1650));

    Promise.all([minDisplayMs, Promise.race([Promise.all([fontPromise, ...imagePromises]), maxCapMs])]).then(() => {
      if (finished) return;
      finished = true;

      // Align route scroll position & ScrollTrigger behind the 100% opaque dark curtain!
      onBeforeReveal();
      statusText = 'READY';

      exitTl = gsap.timeline({
        onComplete: () => {
          onDone();
        },
      });

      // 1) Reach 100% smoothly
      exitTl.to(anim, {
        pct: 100,
        duration: 0.25,
        ease: 'power2.out',
        onUpdate: () => {
          displayPct = Math.round(anim.pct);
        },
      });

      // 2) Fade ONLY the progress bar & status away, leaving </> MFR alone in the center to ignite!
      if (progressEl) {
        exitTl.to(
          progressEl,
          {
            opacity: 0,
            y: 8,
            duration: 0.26,
            ease: 'power2.in',
          },
          '+=0.05'
        );
      }

      // 3) Ignite </> MFR white-hot and bloom the Radial Molten Portal directly out from the letters!
      if (webglSupported) {
        exitTl.to(
          anim,
          {
            reveal: 1,
            duration: 1.85,
            ease: 'sine.inOut',
          },
          '-=0.10'
        );
      } else if (canvasEl) {
        exitTl.to(canvasEl, { opacity: 0, duration: 0.5, ease: 'power2.out' }, '-=0.1');
      }
    });

    return () => {
      finished = true;
      cancelAnimationFrame(rafId);
      if (pctTween) pctTween.kill();
      if (exitTl) exitTl.kill();
      window.removeEventListener('resize', resize);
      window.removeEventListener('wheel', blockEvent, { capture: true });
      window.removeEventListener('touchmove', blockEvent, { capture: true });
      window.removeEventListener('keydown', blockScrollKeys, { capture: true });
      if (gl) {
        if (noiseTex) gl.deleteTexture(noiseTex);
        if (buf) gl.deleteBuffer(buf);
        if (program) gl.deleteProgram(program);
        if (vs) gl.deleteShader(vs);
        if (fs) gl.deleteShader(fs);
      }
    };
  });
</script>

<div
  class="fixed inset-0 z-[80] flex items-center justify-center select-none"
  aria-busy="true"
  aria-label="Loading portfolio"
>
  {#if webglSupported}
    <canvas
      bind:this={canvasEl}
      class="absolute inset-0 w-full h-full block"
    ></canvas>
  {:else}
    <div class="absolute inset-0 bg-void"></div>
  {/if}

  <!-- Centered Monogram (dead-center at 50%/50% so the radial portal erupts from its exact core) -->
  <div class="relative z-10 flex flex-col items-center text-center px-6">
    <div
      bind:this={logoEl}
      class="font-display text-3xl sm:text-5xl font-bold tracking-tight text-gradient-purple flex items-center gap-2 will-change-transform"
    >
      <span>&lt;/&gt;</span>
      <span>MFR</span>
    </div>

    <div bind:this={progressEl} class="absolute top-full mt-6 flex flex-col items-center">
      <!-- Thin Metallic Progress Track -->
      <div
        class="w-48 sm:w-64 h-[2px] rounded-full overflow-hidden mb-3"
        style="background: rgba(212, 72, 247, 0.16);"
      >
        <div
          class="h-full rounded-full"
          style="width: {displayPct}%; background: var(--theme-grad); box-shadow: 0 0 12px rgba(212, 72, 247, 0.75); transition: width 80ms linear;"
        ></div>
      </div>

      <div class="flex items-center gap-3 text-[11px] font-display tracking-[0.28em] uppercase">
        <span style="color: var(--text-muted);">{statusText}</span>
        <span class="tabular-nums font-bold" style="color: var(--theme-pink);">
          {String(displayPct).padStart(2, '0')}%
        </span>
      </div>
    </div>
  </div>
</div>
