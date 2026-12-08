/* ============================================================
   STRATON ALLY — motion layer
   char-by-char mask reveal · scroll progress · parallax
   ============================================================ */
(() => {
  "use strict";

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const isHomePage = document.documentElement.classList.contains("home-page");
  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));

  /* ---------------------------------------------------------
     0. Preloader (mesh3d-style 0% -> 100% intro on refresh)
     --------------------------------------------------------- */
  const loader = $("#saLoader");
  if (loader) {
    const loaderNum = $("[data-sa-loader-num]", loader);
    const loaderBar = $("[data-sa-loader-bar]", loader);
    let pageLoaded = document.readyState === "complete";
    window.addEventListener("load", () => { pageLoaded = true; }, { once: true });

    const settleLoader = () => {
      loader.style.setProperty("--sa-arc", "1");
      if (loaderNum) loaderNum.textContent = "100%";
      if (loaderBar) loaderBar.style.width = "100%";
      window.setTimeout(() => {
        loader.classList.add("is-done");
        document.body.classList.remove("is-locked", "is-loading");
        window.dispatchEvent(new Event("sa:ready"));
      }, 1500);
    };

    if (reduceMotion) {
      settleLoader();
    } else {
      document.body.classList.add("is-locked", "is-loading");
      const start = performance.now();
      const minDuration = 2600;
      let shown = 0;
      let settled = false;

      const tickLoader = (now) => {
        const elapsed = now - start;
        const t = Math.min(1, elapsed / minDuration);
        /* easeInOutSine — a steady, readable climb through every number */
        const eased = (1 - Math.cos(Math.PI * t)) / 2;
        const cap = pageLoaded || elapsed > minDuration * 1.25 ? 100 : 96;

        /* never step backwards, so the readout stays clean */
        shown = Math.max(shown, Math.min(cap, eased * cap));
        const pct = Math.round(shown);

        if (loaderNum) loaderNum.textContent = `${pct}%`;
        if (loaderBar) loaderBar.style.width = `${pct}%`;
        loader.style.setProperty("--sa-arc", (shown / 100).toFixed(4));

        if (pct < 100) {
          requestAnimationFrame(tickLoader);
        } else if (!settled) {
          settled = true;
          settleLoader();
        }
      };

      requestAnimationFrame(tickLoader);
    }
  }

  /* ---------------------------------------------------------
     1. Split text into characters (mesh3d-style mask reveal)
     --------------------------------------------------------- */
  const splitTargets = isHomePage ? $$("[data-split]") : [];

  splitTargets.forEach((el) => {
    const text = el.textContent || "";
    const baseDelay = parseInt(el.dataset.delay || "0", 10);
    const inHero = Boolean(el.closest("#top"));
    const step = el.classList.contains("fast") ? 18 : inHero ? 44 : 28;
    el.textContent = "";
    el.classList.add("split");

    let i = 0;

    const makeChar = (ch) => {
      const outer = document.createElement("span");
      outer.className = "char" + (ch === " " ? " space" : "");
      const inner = document.createElement("span");
      inner.textContent = ch === " " ? "\u00A0" : ch;
      inner.style.setProperty("--d", `${baseDelay + i * step}ms`);
      outer.appendChild(inner);
      i += 1;
      return outer;
    };

    /* keep words intact so lines never break mid-word */
    text.split(/(\s+)/).forEach((token) => {
      if (!token) return;
      if (/^\s+$/.test(token)) {
        el.appendChild(makeChar(" "));
        return;
      }
      const word = document.createElement("span");
      word.className = "word";
      Array.from(token).forEach((ch) => word.appendChild(makeChar(ch)));
      el.appendChild(word);
    });
    el.setAttribute("aria-label", text);
  });

  /* ---------------------------------------------------------
     2. Reveal observers (start after preloader opens)
     --------------------------------------------------------- */
  const revealEls = isHomePage ? $$(".reveal") : [];

  const startReveals = () => {
    if (!reduceMotion && "IntersectionObserver" in window) {
      const io = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            entry.target.classList.add("is-in");
            io.unobserve(entry.target);
          });
        },
        { rootMargin: "0px 0px -12% 0px", threshold: 0.08 }
      );

      revealEls.forEach((el) => io.observe(el));

      const splitIO = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            entry.target.classList.add("is-in");
            splitIO.unobserve(entry.target);
          });
        },
        { rootMargin: "0px 0px -10% 0px", threshold: 0.05 }
      );

      splitTargets.forEach((el) => splitIO.observe(el));
    } else {
      revealEls.forEach((el) => el.classList.add("is-in"));
      splitTargets.forEach((el) => el.classList.add("is-in"));
    }
  };

  if (document.body.classList.contains("is-loading")) {
    window.addEventListener("sa:ready", startReveals, { once: true });
  } else {
    startReveals();
  }

  /* ---------------------------------------------------------
     3. Scroll progress + header behaviour + parallax
     --------------------------------------------------------- */
  const progressNum = $("#progressNum");
  const progressBar = $("#progressBar");
  const header = $("#siteHeader");
  const toTop = $("#toTop");
  const heroMedia = $(".hero-media video, .hero-media img");

  let lastY = window.scrollY;
  let ticking = false;

  function onScroll() {
    const y = window.scrollY;
    const docH = document.documentElement.scrollHeight - window.innerHeight;
    const pct = docH > 0 ? Math.min(100, Math.max(0, (y / docH) * 100)) : 0;

    if (progressNum) progressNum.textContent = `${Math.round(pct)}%`;
    if (progressBar) progressBar.style.width = `${pct}%`;

    if (header) {
      header.classList.remove("is-hidden");
    }
    if (toTop) toTop.classList.toggle("is-visible", y > window.innerHeight * 1.2);

    if (heroMedia && !reduceMotion && y < window.innerHeight * 1.2) {
      const k = Math.min(1, y / window.innerHeight);
      heroMedia.style.transform = `scale(${1.14 + k * 0.06}) translateY(${k * 40}px)`;
      heroMedia.style.opacity = String(Math.max(0.2, 0.92 - k * 0.55));
    }

    lastY = y;
    ticking = false;
  }

  if (isHomePage) {
    window.addEventListener(
      "scroll",
      () => {
        if (!ticking) {
          ticking = true;
          requestAnimationFrame(onScroll);
        }
      },
      { passive: true }
    );
    onScroll();
  }

  /* ---------------------------------------------------------
     4. Counters
     --------------------------------------------------------- */
  const counters = $$("[data-count]");

  function animateCounter(el) {
    const target = parseFloat(el.dataset.count || "0");
    const decimals = parseInt(el.dataset.decimals || "0", 10);
    const suffix = el.dataset.suffix || "";
    const duration = 1600;
    const start = performance.now();

    function frame(now) {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      el.textContent = (target * eased).toFixed(decimals) + suffix;
      if (t < 1) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  if (counters.length) {
    if (reduceMotion || !("IntersectionObserver" in window)) {
      counters.forEach((el) => {
        const decimals = parseInt(el.dataset.decimals || "0", 10);
        el.textContent = parseFloat(el.dataset.count).toFixed(decimals) + (el.dataset.suffix || "");
      });
    } else {
      const cio = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            animateCounter(entry.target);
            cio.unobserve(entry.target);
          });
        },
        { threshold: 0.5 }
      );
      counters.forEach((el) => cio.observe(el));
    }
  }

  /* ---------------------------------------------------------
     5. Video playback on demand
     --------------------------------------------------------- */
  const inlineVideos = $$(".row, .work-card");

  inlineVideos.forEach((card) => {
    if (!isHomePage) return;
    const video = $("video", card);
    if (!video) return;
    video.muted = true;
    card.addEventListener("mouseenter", () => {
      if (reduceMotion) return;
      const play = video.play();
      if (play && typeof play.catch === "function") play.catch(() => {});
    });
    card.addEventListener("mouseleave", () => {
      video.pause();
    });
    card.addEventListener("focusin", () => {
      const play = video.play();
      if (play && typeof play.catch === "function") play.catch(() => {});
    });
    card.addEventListener("focusout", () => video.pause());
  });

  /* ---------------------------------------------------------
     6. Work rail: arrows, drag, index
     --------------------------------------------------------- */
  const rail = $("#workRail");
  const prevBtn = $("#workPrev");
  const nextBtn = $("#workNext");
  const workIndex = $("#workIndex");

  if (rail) {
    const step = () => {
      const card = $(".work-card", rail);
      const gap = parseFloat(getComputedStyle(rail).columnGap || getComputedStyle(rail).gap || "24");
      return card ? card.getBoundingClientRect().width + gap : 400;
    };

    const syncIndex = () => {
      if (!workIndex) return;
      const total = $$(".work-card", rail).length || 1;
      const max = rail.scrollWidth - rail.clientWidth;
      const p = max > 0 ? rail.scrollLeft / max : 0;
      const idx = Math.min(total, Math.round(p * (total - 1)) + 1);
      workIndex.textContent = String(idx).padStart(2, "0");
    };

    prevBtn?.addEventListener("click", () => rail.scrollBy({ left: -step(), behavior: "smooth" }));
    nextBtn?.addEventListener("click", () => rail.scrollBy({ left: step(), behavior: "smooth" }));
    rail.addEventListener("scroll", syncIndex, { passive: true });

    /* drag to scroll (pointer) */
    let down = false;
    let startX = 0;
    let startLeft = 0;

    rail.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      down = true;
      startX = e.clientX;
      startLeft = rail.scrollLeft;
      rail.style.cursor = "grabbing";
    });
    window.addEventListener("pointermove", (e) => {
      if (!down) return;
      const dx = e.clientX - startX;
      if (Math.abs(dx) > 4) rail.scrollLeft = startLeft - dx;
    });
    ["pointerup", "pointercancel"].forEach((evt) =>
      window.addEventListener(evt, () => {
        down = false;
        rail.style.cursor = "";
      })
    );

    /* keyboard support */
    rail.setAttribute("tabindex", "0");
    rail.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight") {
        e.preventDefault();
        rail.scrollBy({ left: step(), behavior: "smooth" });
      }
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        rail.scrollBy({ left: -step(), behavior: "smooth" });
      }
    });
    syncIndex();
  }

  /* ---------------------------------------------------------
     7. Mobile menu
     --------------------------------------------------------- */
  const menuBtn = $("#menuBtn");
  const menuOverlay = $("#menuOverlay");
  const menuClose = $("#menuClose");

  /* the animated particle-wave terrain is the menu background: remember where
     it lives so it can be handed back to the page when the menu closes */
  const terrain = $("#galTerrain");
  const terrainHome = terrain
    ? { parent: terrain.parentElement, next: terrain.nextSibling }
    : null;

  function setMenu(open) {
    if (!menuOverlay || !menuBtn) return;
    menuOverlay.classList.toggle("is-open", open);
    document.body.classList.toggle("is-locked", open);
    menuBtn.setAttribute("aria-expanded", String(open));

    if (terrain && terrainHome) {
      if (open && terrain.parentElement !== menuOverlay) {
        menuOverlay.insertBefore(terrain, menuOverlay.firstChild);
      } else if (!open && terrain.parentElement === menuOverlay) {
        terrainHome.parent.insertBefore(terrain, terrainHome.next);
      }
    }
    if (open) {
      /* focus the dialog itself, so the first link does not get a focus box
         drawn over the menu */
      menuOverlay.setAttribute("tabindex", "-1");
      menuOverlay.focus({ preventScroll: true });
    } else {
      menuBtn.focus({ preventScroll: true });
    }
  }

  menuBtn?.addEventListener("click", () => setMenu(!menuOverlay.classList.contains("is-open")));
  menuClose?.addEventListener("click", () => setMenu(false));
  $$("a", menuOverlay || document.createElement("div")).forEach((a) =>
    a.addEventListener("click", () => setMenu(false))
  );
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && menuOverlay?.classList.contains("is-open")) setMenu(false);
  });

  /* ---------------------------------------------------------
     8. Anchor scrolling with header offset
     --------------------------------------------------------- */
  $$('a[href^="#"]').forEach((link) => {
    link.addEventListener("click", (e) => {
      const id = link.getAttribute("href");
      if (!id || id === "#") return;
      const target = document.querySelector(id);
      if (!target) return;
      e.preventDefault();
      const top = target.getBoundingClientRect().top + window.scrollY;
      window.scrollTo({ top: id === "#top" ? 0 : top, behavior: isHomePage && !reduceMotion ? "smooth" : "auto" });
      history.replaceState(null, "", id);
    });
  });

  /* ---------------------------------------------------------
     9. Misc
     --------------------------------------------------------- */
  const year = $("#year");
  if (year) year.textContent = String(new Date().getFullYear());

  const form = $("#contactForm");
  if (form) {
    form.addEventListener("submit", (e) => {
      if (!form.checkValidity()) {
        e.preventDefault();
        form.reportValidity();
      }
    });
  }

  const capabilityCards = $("#capability-cards");
  if (capabilityCards) {
    const tabs = $$("[data-capability-tab]");
    const cards = $$(".gal-card", capabilityCards);
    const selectCapability = (active) => {
      tabs.forEach((tab) => {
        tab.setAttribute("aria-selected", String(tab === active));
        tab.tabIndex = tab === active ? 0 : -1;
      });
      capabilityCards.setAttribute("aria-labelledby", active.id);
      const selected = active.dataset.capabilityTab;
      capabilityCards.classList.toggle("is-filtered", Boolean(selected));
      cards.forEach((card) => {
        card.hidden = Boolean(selected) && card.id !== selected;
        if (card.hidden) $("video", card)?.pause();
      });
    };
    tabs.forEach((tab, index) => {
      tab.addEventListener("click", () => selectCapability(tab));
      tab.addEventListener("focus", () => selectCapability(tab));
      tab.addEventListener("pointerenter", (event) => {
        if (event.pointerType === "mouse") selectCapability(tab);
      });
      tab.addEventListener("keydown", (event) => {
        const offset = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
        let next = offset ? tabs[(index + offset + tabs.length) % tabs.length] : null;
        if (event.key === "Home") next = tabs[0];
        if (event.key === "End") next = tabs.at(-1);
        if (!next) return;
        event.preventDefault();
        selectCapability(next);
        next.focus();
      });
    });
    const deepLink = tabs.find((tab) => "#" + tab.dataset.capabilityTab === location.hash);
    if (deepLink) selectCapability(deepLink);
  }

  const concepts = $("#concepts");
  if (concepts) {
    const cards = $$(".gal-card", concepts);
    const count = $("[data-browse-count='concept']");
    const allCardsFit = matchMedia("(min-width: 901px)");
    let active = 0;

    const selectConcept = (index) => {
      cards[active].removeAttribute("aria-current");
      active = (index + cards.length) % cards.length;
      cards[active].setAttribute("aria-current", "true");
      count.textContent = `${String(active + 1).padStart(2, "0")} / ${String(cards.length).padStart(2, "0")}`;
    };

    const moveConcept = (offset) => {
      selectConcept(active + offset);
      if (allCardsFit.matches) {
        cards.forEach((card, index) => {
          card.style.order = (index - active + cards.length) % cards.length;
        });
      } else {
        concepts.scrollLeft = cards[active].offsetLeft;
      }
    };
    allCardsFit.addEventListener("change", () => {
      cards.forEach((card) => { card.style.order = ""; });
      if (!allCardsFit.matches) concepts.scrollLeft = cards[active].offsetLeft;
    });
    $("[data-browse='concept-prev']").addEventListener("click", () => moveConcept(-1));
    $("[data-browse='concept-next']").addEventListener("click", () => moveConcept(1));
    concepts.addEventListener("scroll", () => {
      const nearest = cards.reduce((best, card, index) =>
        Math.abs(card.offsetLeft - concepts.scrollLeft) < Math.abs(cards[best].offsetLeft - concepts.scrollLeft) ? index : best, 0);
      selectConcept(nearest);
    }, { passive: true });
    cards.forEach((card, index) => card.addEventListener("focus", () => selectConcept(index)));
    selectConcept(0);
  }

  const team = $(".team-browser");
  if (team) {
    const tabList = $("[aria-label='Office teams']");
    const tabs = $$("[role='tab']", tabList);
    const panels = $$(".team-rail", team);
    let pinned = 0;
    let active = 0;

    const showTeam = (index) => {
      active = index;
      tabs.forEach((tab, tabIndex) => {
        const selected = index === tabIndex;
        tab.setAttribute("aria-selected", String(selected));
        tab.tabIndex = selected ? 0 : -1;
        panels[tabIndex].hidden = !selected;
      });
    };

    tabs.forEach((tab, index) => {
      tab.addEventListener("pointerenter", (event) => {
        if (event.pointerType === "mouse") showTeam(index);
      });
      tab.addEventListener("click", () => showTeam(pinned = index));
      tab.addEventListener("keydown", (event) => {
        let next;
        if (event.key === "Home") next = 0;
        else if (event.key === "End") next = tabs.length - 1;
        else if (event.key === "ArrowLeft" || event.key === "ArrowRight") next = (index + 1) % tabs.length;
        else return;
        event.preventDefault();
        showTeam(pinned = next);
        tabs[next].focus();
      });
    });
    tabList.addEventListener("pointerleave", () => showTeam(pinned));

    const moveProfile = (direction) => {
      const panel = panels[active];
      const step = panel.firstElementChild.offsetWidth;
      panel.scrollBy({ left: direction * step, behavior: reduceMotion ? "instant" : "smooth" });
    };
    $("[data-browse='profile-prev']", team).addEventListener("click", () => moveProfile(-1));
    $("[data-browse='profile-next']", team).addEventListener("click", () => moveProfile(1));
    panels.forEach((panel) => {
      let drag;
      panel.addEventListener("pointerdown", (event) => {
        if (event.pointerType !== "mouse" || event.button !== 0) return;
        drag = { id: event.pointerId, x: event.clientX, left: panel.scrollLeft };
        panel.setPointerCapture(event.pointerId);
      });
      panel.addEventListener("pointermove", (event) => {
        if (!drag || event.pointerId !== drag.id || Math.abs(event.clientX - drag.x) < 5) return;
        panel.classList.add("is-dragging");
        panel.scrollLeft = drag.left + drag.x - event.clientX;
      });
      panel.addEventListener("lostpointercapture", () => {
        drag = null;
        if (!panel.classList.contains("is-dragging")) return;
        const step = panel.firstElementChild.offsetWidth;
        panel.classList.remove("is-dragging");
        panel.scrollTo({ left: Math.round(panel.scrollLeft / step) * step, behavior: reduceMotion ? "instant" : "smooth" });
      });
      panel.addEventListener("keydown", (event) => {
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
        event.preventDefault();
        moveProfile(event.key === "ArrowLeft" ? -1 : 1);
      });
    });
  }

  const sculptureButton = $("[data-sculpture-open]");
  const inlineSculpture = $("[data-inline-sculpture]");
  const loadSculpture = () => import("./sculpture.js?v=20261208-parity");
  if (inlineSculpture) {
    const showSculpture = () => {
      loadSculpture().then(({ startSculpture }) => startSculpture()).catch(() => {
        /* The inline brand image remains visible when the renderer is unavailable. */
      });
    };
    if (loader && !loader.classList.contains("is-done")) {
      window.addEventListener("sa:ready", showSculpture, { once: true });
    } else {
      showSculpture();
    }
  }
  sculptureButton?.addEventListener("click", async () => {
    sculptureButton.disabled = true;
    try {
      const { openSculpture } = await loadSculpture();
      await openSculpture();
    } catch (error) {
      console.error("Could not open the sculpture viewer.", error);
      sculptureButton.textContent = "Retry 3D sculpture";
    } finally {
      sculptureButton.disabled = false;
    }
  });

  /* 3-step project inquiry form */
  const inquiryForm = $("#inquiryForm");
  if (inquiryForm) {
    const steps = $$("fieldset[data-form-step]", inquiryForm);
    const countEl = $("[data-form-count]", inquiryForm);
    const titleEl = $("[data-form-title]", inquiryForm);
    const backBtn = $("[data-form-back]", inquiryForm);
    const nextBtn = $("[data-form-next]", inquiryForm);
    const emailBtn = $("[data-form-email]", inquiryForm);
    const layoutBtn = $("[data-form-layout]", inquiryForm);
    const companyInput = $("[name='company']", inquiryForm);
    const statusEl = $("[data-form-status]", inquiryForm);
    let current = 0;
    let fullForm = inquiryForm.hasAttribute("data-form-full");

    const renderStep = () => {
      inquiryForm.toggleAttribute("data-form-full", fullForm);
      steps.forEach((fs, idx) => fs.classList.toggle("is-active", fullForm || idx === current));
      if (countEl) countEl.textContent = `${String(current + 1).padStart(2, "0")} / ${String(steps.length).padStart(2, "0")}`;
      if (titleEl) titleEl.textContent = steps[current]?.dataset.stepTitle || "";
      const readyToSubmit = fullForm || current === steps.length - 1;
      if (backBtn) backBtn.hidden = fullForm || current === 0;
      if (nextBtn) nextBtn.textContent = readyToSubmit ? "Save project brief ↗" : "Next step ↗";
      if (emailBtn) emailBtn.hidden = !readyToSubmit;
      if (layoutBtn) layoutBtn.textContent = fullForm ? "Use step-by-step form" : "Show all fields";
      if (layoutBtn && companyInput) companyInput.required = !fullForm;
    };

    layoutBtn?.addEventListener("click", () => {
      fullForm = !fullForm;
      if (statusEl) statusEl.textContent = "";
      renderStep();
    });

    backBtn?.addEventListener("click", () => {
      if (current > 0) {
        current -= 1;
        if (statusEl) statusEl.textContent = "";
        renderStep();
      }
    });

    inquiryForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const activeSet = fullForm ? inquiryForm : steps[current];
      const fields = $$("input, select, textarea", activeSet || inquiryForm);
      for (const field of fields) {
        if (!field.checkValidity() || (field.required && !field.value.trim())) {
          if (statusEl && isHomePage) {
            statusEl.textContent = field.type === "email"
              ? "Enter a valid work email address."
              : "Please complete every field in this step.";
          }
          field.focus();
          field.reportValidity();
          return;
        }
      }
      if (!fullForm && current < steps.length - 1) {
        current += 1;
        if (statusEl) statusEl.textContent = "";
        renderStep();
        const firstInput = $("input, select, textarea", steps[current]);
        firstInput?.focus();
        return;
      }

      const data = Object.fromEntries(new FormData(inquiryForm).entries());
      if (emailBtn && e.submitter === emailBtn) {
        const note = [
          `Name: ${data.name}`,
          `Email: ${data.email}`,
          `Company: ${data.company}`,
          `Project type: ${data.project}`,
          `Budget range: ${data.budget || "Prefer to discuss"}`,
          "",
          "What needs to change?",
          data.description,
        ].join("\r\n");
        window.location.href = `mailto:info@stratonally.com?subject=Project%20Note&body=${encodeURIComponent(note)}`;
        return;
      }
      try {
        localStorage.setItem("stratonally_brief", JSON.stringify({ ...data, savedAt: new Date().toISOString() }));
      } catch (err) {
        /* ignore storage errors */
      }
      if (isHomePage) {
        const brief = [
          "STRATON ALLY — PROJECT BRIEF",
          "",
          `Name: ${data.name}`,
          `Email: ${data.email}`,
          `Company: ${data.company}`,
          `Project: ${data.project}`,
          "",
          data.description,
          "",
          "Saved locally. This brief has not been sent.",
        ].join("\n");
        const url = URL.createObjectURL(new Blob([brief], { type: "text/plain;charset=utf-8" }));
        const link = document.createElement("a");
        link.href = url;
        link.download = "straton-ally-project-brief.txt";
        document.body.append(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 10000);
        if (statusEl) statusEl.textContent = "Your brief is ready to download. Your details remain here for edits.";
        return;
      }
      if (statusEl) {
        statusEl.textContent = `Brief saved for ${data.name || "your team"}. Email info@stratonally.com or call +1 (213) 993-0155 to review it together.`;
      }
    });

    renderStep();
  }

  /* ---------------------------------------------------------
     10. Media plays while it is on screen (rows, cards, chapters)
     --------------------------------------------------------- */
  const mediaCards = $$(".row, .work-card, .chapter, .reel-card");

  mediaCards.forEach((card) => {
    const video = $("video", card);
    if (!video) return;
    video.muted = true;

    const play = () => {
      const p = video.play();
      if (p && typeof p.catch === "function") p.catch(() => {});
      card.classList.add("is-live");
    };

    if (reduceMotion || !("IntersectionObserver" in window)) {
      video.pause();
      return;
    }

    const vio = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            play();
          } else {
            video.pause();
            card.classList.remove("is-live");
          }
        });
      },
      { threshold: 0.32 }
    );
    vio.observe(card);
  });

  /* ---------------------------------------------------------
     11. Stage recordings — play the clip that is on screen
     --------------------------------------------------------- */
  const stageVideos = $$(".stage-media video, .gal-video video");

  if (!isHomePage) {
    stageVideos.forEach((video) => {
      video.autoplay = false;
      video.removeAttribute("autoplay");
      video.pause();
    });
  } else if (stageVideos.length) {
    stageVideos.forEach((video) => {
      video.muted = true;
    });

    if (reduceMotion) {
      stageVideos.forEach((video) => video.pause());
    } else if ("IntersectionObserver" in window) {
      const stageIO = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            const video = entry.target;
            if (entry.isIntersecting) {
              const played = video.play();
              if (played && typeof played.catch === "function") played.catch(() => {});
            } else {
              video.pause();
            }
          });
        },
        { threshold: 0.12 }
      );

      stageVideos.forEach((video) => stageIO.observe(video));
    }
  }

  /* ---------------------------------------------------------
     12. Hero wireframe mesh (mesh3d-style rotating object)
     --------------------------------------------------------- */
  const meshCanvas = $("#heroMesh");

  if (isHomePage && meshCanvas && !reduceMotion) {
    const ctx = meshCanvas.getContext("2d");
    if (ctx) {
      const COUNT = 96;
      const GOLDEN = Math.PI * (3 - Math.sqrt(5));
      const pts = [];

      for (let i = 0; i < COUNT; i += 1) {
        const y = 1 - (i / (COUNT - 1)) * 2;
        const r = Math.sqrt(Math.max(0, 1 - y * y));
        const phi = i * GOLDEN;
        pts.push([Math.cos(phi) * r, y, Math.sin(phi) * r]);
      }

      /* connect each point to its three nearest neighbours */
      const edges = [];
      const seen = new Set();
      pts.forEach((p, i) => {
        const near = pts
          .map((q, j) => [
            Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]),
            j,
          ])
          .filter((n) => n[1] !== i)
          .sort((a, b) => a[0] - b[0])
          .slice(0, 3);
        near.forEach((n) => {
          const j = n[1];
          const key = i < j ? `${i}-${j}` : `${j}-${i}`;
          if (!seen.has(key)) {
            seen.add(key);
            edges.push([i, j]);
          }
        });
      });

      let meshW = 0;
      let meshH = 0;
      let radius = 260;
      let angle = 0;
      let meshTick = 0;

      const sizeMesh = () => {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        meshW = meshCanvas.clientWidth;
        meshH = meshCanvas.clientHeight;
        meshCanvas.width = Math.round(meshW * dpr);
        meshCanvas.height = Math.round(meshH * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        radius = Math.min(meshW, meshH) * 0.36;
      };

      const drawMesh = () => {
        ctx.clearRect(0, 0, meshW, meshH);
        if (!meshW || !meshH) return;

        const cx = meshW * 0.5;
        const cy = meshH * 0.48;
        const cosY = Math.cos(angle);
        const sinY = Math.sin(angle);
        const tilt = 0.42;
        const cosX = Math.cos(tilt);
        const sinX = Math.sin(tilt);

        const projected = pts.map((p) => {
          const x1 = p[0] * cosY - p[2] * sinY;
          const z1 = p[0] * sinY + p[2] * cosY;
          const y1 = p[1] * cosX - z1 * sinX;
          const z2 = p[1] * sinX + z1 * cosX;
          const persp = 2.9 / (2.9 + z2);
          return {
            x: cx + x1 * radius * persp,
            y: cy + y1 * radius * persp,
            z: z2,
          };
        });

        edges.forEach(([a, b]) => {
          const p1 = projected[a];
          const p2 = projected[b];
          const depth = (p1.z + p2.z) * 0.5;
          const alpha = 0.1 + (1 - (depth + 1) / 2) * 0.42;
          ctx.strokeStyle = `rgba(207, 222, 229, ${alpha.toFixed(3)})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(p1.x, p1.y);
          ctx.lineTo(p2.x, p2.y);
          ctx.stroke();
        });

        projected.forEach((p) => {
          const alpha = 0.12 + (1 - (p.z + 1) / 2) * 0.7;
          ctx.fillStyle = `rgba(236, 255, 62, ${alpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 1.9, 0, Math.PI * 2);
          ctx.fill();
        });
      };

      const loop = () => {
        if (window.scrollY < window.innerHeight * 1.05) {
          angle += 0.0022;
          drawMesh();
        }
        meshTick = requestAnimationFrame(loop);
      };

      sizeMesh();
      drawMesh();
      window.addEventListener("resize", sizeMesh);
      meshTick = requestAnimationFrame(loop);
      window.addEventListener("pagehide", () => cancelAnimationFrame(meshTick));
    }
  }

})();

/* ============================================================
   LAZY VIDEO PRELOADING — buffer videos only near viewport
   ============================================================ */
(() => {
  const lazyVideos = Array.from(document.querySelectorAll('video[preload="none"]'));
  if (!lazyVideos.length || !("IntersectionObserver" in window)) return;

  const preloadObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const v = entry.target;
        v.preload = "metadata";
        if (v.paused && v.readyState === 0) v.load();
        preloadObserver.unobserve(v);
      });
    },
    { rootMargin: "300px 0px" }
  );

  lazyVideos.forEach((v) => preloadObserver.observe(v));
})();
