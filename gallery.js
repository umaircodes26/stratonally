/* ============================================================
   STRATON ALLY — gallery stage
   Volumetric particle terrain (raw WebGL) + chapter motion
   ============================================================ */
(() => {
  "use strict";

  const canvas = document.getElementById("galTerrain");
  const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const isHomePage = document.body.classList.contains("home-page");

  /* ---------------------------------------------------------
     1. Terrain field
     --------------------------------------------------------- */
  if (canvas) {
    const gl =
      canvas.getContext("webgl", { alpha: false, antialias: false, depth: false, powerPreference: "high-performance" }) ||
      canvas.getContext("experimental-webgl");

    if (!gl) {
      document.body.classList.add("no-gl");
    } else {
      const VERT = `
        precision highp float;

        attribute vec3 aPos;
        attribute float aRand;
        attribute float aKind;

        uniform mat4 uProj;
        uniform mat4 uView;
        uniform float uTime;
        uniform float uScroll;
        uniform float uDpr;
        uniform vec2 uPointer;

        varying float vH;
        varying float vFog;
        varying float vContour;
        varying float vKind;
        varying float vPointerDist;
        varying float vTwinkle;

        float hills(vec2 p) {
          float h = 0.0;
          h += sin(p.x * 0.16 + 0.9) * cos(p.y * 0.12 - 0.5) * 3.4;
          h += sin(p.x * 0.37 + p.y * 0.19 + 1.7) * 1.45;
          h += sin(p.x * 0.95 - p.y * 0.61 + 0.6) * 0.46;
          h += sin(p.x * 2.1 + p.y * 1.7) * 0.13;
          h -= exp(-p.x * p.x * 0.0055) * 2.6;
          return h;
        }

        void main() {
          vec3 p = aPos;
          float drift = uTime * 0.55 + uScroll * 1.7;
          p.z += drift;
          p.x += (fract(aRand * 13.17) - 0.5) * 0.36;
          p.z += (fract(aRand * 7.31) - 0.5) * 0.36;

          float h = hills(p.xz);
          h += sin(p.x * 0.045 + uTime * 0.19) * 0.7;
          h += sin(p.z * 0.055 - uTime * 0.14) * 0.55;

          float y = h;
          float size = 1.0;
          float twinkle = 1.0;

          if (aKind > 0.5) {
            y = h + 1.4 + fract(aRand * 5.7) * 7.5;
            y += sin(uTime * (0.35 + aRand * 0.5) + aRand * 41.0) * 0.55;
            size = 1.35;
            twinkle = 0.45 + 0.55 * (0.5 + 0.5 * sin(uTime * (1.1 + aRand) + aRand * 17.0));
          }

          vec4 mv = uView * vec4(p.x, y, p.z, 1.0);
          vec4 clip = uProj * mv;
          gl_Position = clip;

          float dist = max(-mv.z, 0.6);
          gl_PointSize = clamp(uDpr * size * (1.15 + fract(aRand * 3.9) * 2.2) * (54.0 / dist), 1.5 * uDpr, 15.0 * uDpr);

          vH = h;
          vKind = aKind;
          vTwinkle = twinkle;
          vFog = (1.0 - smoothstep(7.0, 92.0, dist)) * smoothstep(0.6, 3.4, dist);
          vContour = 1.0 - smoothstep(0.0, 0.17, abs(fract(h * 1.35) - 0.5));
          vPointerDist = length(clip.xy / clip.w - uPointer);
        }
      `;

      const FRAG = `
        precision mediump float;

        varying float vH;
        varying float vFog;
        varying float vContour;
        varying float vKind;
        varying float vPointerDist;
        varying float vTwinkle;

        vec3 hue(float t) {
          return clamp(0.5 + 0.5 * cos(6.28318 * (t + vec3(0.0, 0.33, 0.67))), 0.0, 1.0);
        }

        void main() {
          vec2 uv = gl_PointCoord - 0.5;
          float r = length(uv);
          if (r > 0.5) discard;

          float soft = 1.0 - smoothstep(0.06, 0.5, r);
          float core = pow(soft, 1.9);

          vec3 deep = vec3(0.10, 0.17, 0.05);
          vec3 mid = vec3(0.50, 0.68, 0.18);
          vec3 hot = vec3(0.88, 1.0, 0.55);

          float t = clamp(vH * 0.16 + 0.48, 0.0, 1.0);
          vec3 col = mix(deep, mid, smoothstep(0.0, 0.7, t));
          col = mix(col, hot, smoothstep(0.6, 1.0, t) * 0.85);

          col += hot * vContour * 0.55;
          col = mix(col, vec3(0.95, 1.0, 0.72), vKind * 0.7);

          float p = 1.0 - smoothstep(0.0, 0.62, vPointerDist);
          vec3 iri = hue(vPointerDist * 1.6 + vH * 0.08);
          col = mix(col, col * 0.35 + iri * 0.9, p * 0.5);

          float alpha = core * vFog * (0.62 + vContour * 0.5);
          alpha *= mix(1.0, 0.55 + vTwinkle * 0.8, vKind);

          gl_FragColor = vec4(col, alpha);
        }
      `;

      const compile = (type, source) => {
        const sh = gl.createShader(type);
        gl.shaderSource(sh, source);
        gl.compileShader(sh);
        if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
          console.warn("gallery terrain shader:", gl.getShaderInfoLog(sh));
          return null;
        }
        return sh;
      };

      const vs = compile(gl.VERTEX_SHADER, VERT);
      const fs = compile(gl.FRAGMENT_SHADER, FRAG);
      const program = vs && fs ? gl.createProgram() : null;

      if (!program) {
        document.body.classList.add("no-gl");
      } else {
        gl.attachShader(program, vs);
        gl.attachShader(program, fs);
        gl.linkProgram(program);

        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
          document.body.classList.add("no-gl");
        } else {
          gl.useProgram(program);

          const loc = {
            aPos: gl.getAttribLocation(program, "aPos"),
            aRand: gl.getAttribLocation(program, "aRand"),
            aKind: gl.getAttribLocation(program, "aKind"),
            uProj: gl.getUniformLocation(program, "uProj"),
            uView: gl.getUniformLocation(program, "uView"),
            uTime: gl.getUniformLocation(program, "uTime"),
            uScroll: gl.getUniformLocation(program, "uScroll"),
            uDpr: gl.getUniformLocation(program, "uDpr"),
            uPointer: gl.getUniformLocation(program, "uPointer"),
          };

          const mobile = window.innerWidth < 860;
          const cols = mobile ? 178 : 316;
          const rows = mobile ? 118 : 214;
          const dust = mobile ? 900 : 1900;
          const spanX = 122;
          const spanZ = 80;
          const zStart = -72;

          const count = cols * rows + dust;
          const data = new Float32Array(count * 5);

          let o = 0;
          for (let j = 0; j < rows; j += 1) {
            for (let i = 0; i < cols; i += 1) {
              data[o] = -spanX / 2 + (i / (cols - 1)) * spanX;
              data[o + 1] = 0;
              data[o + 2] = zStart + (j / (rows - 1)) * spanZ;
              data[o + 3] = Math.random();
              data[o + 4] = 0;
              o += 5;
            }
          }
          for (let n = 0; n < dust; n += 1) {
            data[o] = (Math.random() - 0.5) * spanX;
            data[o + 1] = 0;
            data[o + 2] = zStart + Math.random() * spanZ;
            data[o + 3] = Math.random();
            data[o + 4] = 1;
            o += 5;
          }

          const buffer = gl.createBuffer();
          gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
          gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);

          const stride = 5 * 4;
          gl.enableVertexAttribArray(loc.aPos);
          gl.vertexAttribPointer(loc.aPos, 3, gl.FLOAT, false, stride, 0);
          gl.enableVertexAttribArray(loc.aRand);
          gl.vertexAttribPointer(loc.aRand, 1, gl.FLOAT, false, stride, 12);
          gl.enableVertexAttribArray(loc.aKind);
          gl.vertexAttribPointer(loc.aKind, 1, gl.FLOAT, false, stride, 16);

          gl.disable(gl.DEPTH_TEST);
          gl.enable(gl.BLEND);
          gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
          gl.clearColor(0.031, 0.035, 0.051, 1);

          /* ---- matrices ---- */
          const proj = new Float32Array(16);
          const view = new Float32Array(16);

          const perspective = (out, fovy, aspect, near, far) => {
            const f = 1 / Math.tan(fovy / 2);
            const nf = 1 / (near - far);
            out.fill(0);
            out[0] = f / aspect;
            out[5] = f;
            out[10] = (far + near) * nf;
            out[11] = -1;
            out[14] = 2 * far * near * nf;
          };

          const lookAt = (out, eye, center, up) => {
            let z0 = eye[0] - center[0];
            let z1 = eye[1] - center[1];
            let z2 = eye[2] - center[2];
            let len = Math.hypot(z0, z1, z2) || 1;
            z0 /= len; z1 /= len; z2 /= len;

            let x0 = up[1] * z2 - up[2] * z1;
            let x1 = up[2] * z0 - up[0] * z2;
            let x2 = up[0] * z1 - up[1] * z0;
            len = Math.hypot(x0, x1, x2) || 1;
            x0 /= len; x1 /= len; x2 /= len;

            const y0 = z1 * x2 - z2 * x1;
            const y1 = z2 * x0 - z0 * x2;
            const y2 = z0 * x1 - z1 * x0;

            out[0] = x0; out[1] = y0; out[2] = z0; out[3] = 0;
            out[4] = x1; out[5] = y1; out[6] = z1; out[7] = 0;
            out[8] = x2; out[9] = y2; out[10] = z2; out[11] = 0;
            out[12] = -(x0 * eye[0] + x1 * eye[1] + x2 * eye[2]);
            out[13] = -(y0 * eye[0] + y1 * eye[1] + y2 * eye[2]);
            out[14] = -(z0 * eye[0] + z1 * eye[1] + z2 * eye[2]);
            out[15] = 1;
          };

          /* ---- sizing ---- */
          let dpr = Math.min(window.devicePixelRatio || 1, 2);

          const resize = () => {
            dpr = Math.min(window.devicePixelRatio || 1, 2);
            const w = Math.max(1, Math.floor(window.innerWidth * dpr));
            const h = Math.max(1, Math.floor(window.innerHeight * dpr));
            if (canvas.width !== w || canvas.height !== h) {
              canvas.width = w;
              canvas.height = h;
            }
            gl.viewport(0, 0, w, h);
            perspective(proj, (55 * Math.PI) / 180, w / h, 0.1, 220);
            gl.uniformMatrix4fv(loc.uProj, false, proj);
          };

          resize();
          window.addEventListener("resize", resize);

          /* ---- pointer ---- */
          const pointer = { x: -4, y: -4, tx: -4, ty: -4 };
          window.addEventListener(
            "pointermove",
            (e) => {
              pointer.tx = (e.clientX / window.innerWidth) * 2 - 1;
              pointer.ty = -((e.clientY / window.innerHeight) * 2 - 1);
            },
            { passive: true }
          );

          let started = false;
          const start = performance.now();
          const pointerVec = new Float32Array(2);

          const draw = (now) => {
            const t = (now - start) / 1000;
            const scroll = window.scrollY / Math.max(1, window.innerHeight);

            pointer.x += (pointer.tx - pointer.x) * 0.06;
            pointer.y += (pointer.ty - pointer.y) * 0.06;

            const eye = [pointer.x * 1.6, 4.4 + Math.sin(t * 0.21) * 0.35 + Math.min(scroll, 6) * 0.18, 12.5];
            const target = [pointer.x * 0.8, 1.8 + Math.sin(t * 0.17) * 0.22, -22];
            lookAt(view, eye, target, [0, 1, 0]);

            gl.uniformMatrix4fv(loc.uView, false, view);
            gl.uniform1f(loc.uTime, t);
            gl.uniform1f(loc.uScroll, scroll);
            gl.uniform1f(loc.uDpr, dpr);
            pointerVec[0] = pointer.x;
            pointerVec[1] = pointer.y;
            gl.uniform2fv(loc.uPointer, pointerVec);

            gl.clear(gl.COLOR_BUFFER_BIT);
            gl.drawArrays(gl.POINTS, 0, count);

            if (!started) {
              started = true;
              canvas.classList.add("is-ready");
            }
          };

          const frame = (now) => {
            if (!document.hidden) draw(now);
            requestAnimationFrame(frame);
          };

          if (reduceMotion) {
            draw(start + 18000);
          } else {
            requestAnimationFrame(frame);
          }
        }
      }
    }
  }

  /* ---------------------------------------------------------
     2. Chapter motion — words drift with the scroll
     --------------------------------------------------------- */
  const words = $$(".gal-word");

  if (isHomePage && words.length && !reduceMotion) {
    let queued = false;

    const updateWords = () => {
      const vh = window.innerHeight || 1;

      words.forEach((el) => {
        const rect = el.getBoundingClientRect();
        const mid = rect.top + rect.height / 2;
        const k = Math.max(-1.4, Math.min(1.4, (mid - vh / 2) / vh));

        el.style.setProperty("--gal-shift", `${(-k * 36).toFixed(1)}px`);

        if (el.closest(".gal-chapter")) {
          el.style.setProperty("--gal-fade", String(Math.max(0.35, 1 - Math.abs(k) * 0.55).toFixed(2)));
        }
      });

      queued = false;
    };

    const queueWords = () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(updateWords);
    };

    window.addEventListener("scroll", queueWords, { passive: true });
    window.addEventListener("resize", queueWords);
    updateWords();
  }

  /* ---------------------------------------------------------
     3. Index cards — play only what is on screen
     --------------------------------------------------------- */
  const cardVideos = $$(".gal-card video");

  if (isHomePage && cardVideos.length && !reduceMotion && "IntersectionObserver" in window) {
    const videoObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const video = entry.target;
          if (entry.isIntersecting) {
            const played = video.play();
            if (played && played.catch) played.catch(() => {});
          } else {
            video.pause();
          }
        });
      },
      { threshold: 0.3 }
    );

    cardVideos.forEach((video) => videoObserver.observe(video));
  }

  /* ---------------------------------------------------------
     4. Share
     --------------------------------------------------------- */
  const share = document.getElementById("galShare");

  if (share) {
    const label = share.textContent;

    share.addEventListener("click", async () => {
      const url = window.location.href;

      try {
        if (navigator.share) {
          await navigator.share({ title: document.title, url });
          return;
        }
        if (navigator.clipboard) {
          await navigator.clipboard.writeText(url);
          share.textContent = "Link copied";
          window.setTimeout(() => {
            share.textContent = label;
          }, 1800);
        }
      } catch (err) {
        /* dismissed or blocked — nothing to do */
      }
    });
  }

  /* ---------------------------------------------------------
     5. Immersive scroll-driven section transitions
     --------------------------------------------------------- */
  const stageSections = $$("main > section");

  if (isHomePage && stageSections.length && !reduceMotion) {
    let stageQueued = false;
    const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

    const updateStageTransitions = () => {
      const vh = window.innerHeight || 1;
      const isMobile = window.innerWidth <= 760;

      stageSections.forEach((sec) => {
        const rect = sec.getBoundingClientRect();
        let scale = 1;
        let y = 0;
        let op = 1;
        let blur = 0;

        if (rect.top > 0) {
          const enter = clamp(rect.top / vh, 0, 1);
          scale = 1 - enter * (isMobile ? 0.03 : 0.06);
          y = enter * (isMobile ? 20 : 36);
          op = 1 - Math.pow(enter, 1.35) * 0.78;
          blur = isMobile ? 0 : enter * 4;
        } else if (rect.bottom < vh) {
          const exit = clamp((vh - rect.bottom) / vh, 0, 1);
          scale = 1 - exit * (isMobile ? 0.035 : 0.07);
          y = -exit * (isMobile ? 18 : 28);
          op = 1 - Math.pow(exit, 1.25) * 0.85;
          blur = isMobile ? 0 : exit * 5;
        }

        sec.style.setProperty("--stage-scale", scale.toFixed(4));
        sec.style.setProperty("--stage-y", `${y.toFixed(1)}px`);
        sec.style.setProperty("--stage-op", op.toFixed(3));
        sec.style.setProperty("--stage-blur", `${blur.toFixed(2)}px`);
      });

      stageQueued = false;
    };

    const queueStageTransitions = () => {
      if (stageQueued) return;
      stageQueued = true;
      requestAnimationFrame(updateStageTransitions);
    };

    window.addEventListener("scroll", queueStageTransitions, { passive: true });
    window.addEventListener("resize", queueStageTransitions);
    window.addEventListener("sa:ready", updateStageTransitions, { once: true });
    updateStageTransitions();
  }
})();
