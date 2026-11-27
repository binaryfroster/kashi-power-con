/* Kashi Power Con — UI interactions, accessible carousel, filters, modal & validation */

(function () {
  // 1. Mobile navigation drawer
  const navBtn = document.querySelector('[data-nav-toggle]');
  const navPanel = document.querySelector('[data-nav-panel]');
  if (navBtn && navPanel) {
    navBtn.addEventListener('click', () => {
      const open = navBtn.getAttribute('aria-expanded') === 'true';
      navBtn.setAttribute('aria-expanded', String(!open));
      navPanel.classList.toggle('is-open', !open);
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && navPanel.classList.contains('is-open')) {
        navBtn.setAttribute('aria-expanded', 'false');
        navPanel.classList.remove('is-open');
        navBtn.focus();
      }
    });
  }

  // 2. Hero stage switcher (3D Interactive View <-> Workshop Photos)
  const modeBtns = document.querySelectorAll('[data-stage-mode]');
  const panel3dWrap = document.getElementById('stage-3d-wrap');
  const photoWrap = document.getElementById('stage-photo-wrap');
  const controls3d = document.getElementById('controls-3d');
  const presets3d = document.getElementById('controls-3d-presets');
  if (modeBtns.length && panel3dWrap && photoWrap) {
    modeBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.dataset.stageMode;
        const is3d = mode === '3d';
        modeBtns.forEach((b) => b.setAttribute('aria-selected', String(b === btn)));
        panel3dWrap.hidden = !is3d;
        photoWrap.hidden = is3d;
        if (controls3d) controls3d.hidden = !is3d;
        if (presets3d) presets3d.hidden = !is3d;
      });
    });
  }

  // 3. Accessible workshop photo slideshow (pauses on hover, focus, reduced motion, and manual pause)
  const photoStage = document.querySelector('[data-photo-stage]');
  if (photoStage) {
    const slides = [...photoStage.querySelectorAll('.photo-slide')];
    const prevBtn = photoStage.querySelector('[data-slide-prev]');
    const nextBtn = photoStage.querySelector('[data-slide-next]');
    const pauseBtn = photoStage.querySelector('[data-slide-pause]');
    let index = 0;
    let userPaused = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let pointerHover = false;
    let focusInside = false;

    const show = (nextIdx) => {
      index = (nextIdx + slides.length) % slides.length;
      slides.forEach((s, i) => s.classList.toggle('is-active', i === index));
    };

    const syncPauseLabel = () => {
      if (pauseBtn) {
        pauseBtn.textContent = userPaused ? 'Play' : 'Pause';
        pauseBtn.setAttribute('aria-pressed', String(userPaused));
      }
    };

    if (prevBtn) prevBtn.addEventListener('click', () => { userPaused = true; syncPauseLabel(); show(index - 1); });
    if (nextBtn) nextBtn.addEventListener('click', () => { userPaused = true; syncPauseLabel(); show(index + 1); });
    if (pauseBtn) {
      syncPauseLabel();
      pauseBtn.addEventListener('click', () => {
        userPaused = !userPaused;
        syncPauseLabel();
      });
    }

    photoStage.addEventListener('pointerenter', () => { pointerHover = true; });
    photoStage.addEventListener('pointerleave', () => { pointerHover = false; });
    photoStage.addEventListener('focusin', () => { focusInside = true; });
    photoStage.addEventListener('focusout', () => { focusInside = false; });

    window.addEventListener('kpc:photo-select', (ev) => {
      if (ev.detail && typeof ev.detail.index === 'number') {
        userPaused = true;
        syncPauseLabel();
        show(ev.detail.index);
      }
    });

    setInterval(() => {
      if (!photoWrap || photoWrap.hidden) return;
      if (!userPaused && !pointerHover && !focusInside) show(index + 1);
    }, 4500);
  }

  // 4. Scroll reveal observer (graceful with reduced motion & no-JS)
  const reveals = document.querySelectorAll('[data-reveal]');
  if (reveals.length && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-in');
            io.unobserve(entry.target);
          }
        });
      },
      { rootMargin: '0px 0px -8% 0px' }
    );
    reveals.forEach((el) => io.observe(el));
  } else {
    reveals.forEach((el) => el.classList.add('is-in'));
  }

  // 5. Product category filter on product.html
  const filterBtns = document.querySelectorAll('[data-filter]');
  const productCards = document.querySelectorAll('[data-category]');
  if (filterBtns.length && productCards.length) {
    filterBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const cat = btn.dataset.filter;
        filterBtns.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
        productCards.forEach((card) => {
          const match = cat === 'all' || card.dataset.category === cat;
          card.hidden = !match;
        });
      });
    });
  }

  // 6. Native <dialog> detail modal for products & gallery
  const dialog = document.getElementById('detail-dialog');
  if (dialog && typeof dialog.showModal === 'function') {
    const dTitle = document.getElementById('dialog-title');
    const dImg = document.getElementById('dialog-img');
    const dDesc = document.getElementById('dialog-desc');
    const dMeta = document.getElementById('dialog-meta');
    const dClose = document.getElementById('dialog-close');

    document.querySelectorAll('[data-detail-trigger]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (dTitle) dTitle.textContent = btn.dataset.title || '';
        if (dImg) {
          dImg.src = btn.dataset.img || '';
          dImg.alt = btn.dataset.title || '';
        }
        if (dDesc) dDesc.textContent = btn.dataset.desc || '';
        if (dMeta) dMeta.textContent = btn.dataset.meta || '';
        dialog.showModal();
      });
    });

    if (dClose) dClose.addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', (e) => {
      if (e.target === dialog) dialog.close();
    });
  }

  // 7. Print / Save eBrochure trigger
  document.querySelectorAll('[data-print-brochure]').forEach((btn) => {
    btn.addEventListener('click', () => window.print());
  });

  // 8. Progressive Enquiry Form validation (honest about local preview vs hosted email.php)
  document.querySelectorAll('form[data-enquiry-form]').forEach((form) => {
    const status = form.querySelector('.form-status');
    const fields = [...form.querySelectorAll('input:not([type="hidden"]):not([type="submit"]):not([type="reset"]), textarea')];

    const validateField = (el) => {
      if (el.closest('.hp-trap')) return true;
      const help = form.querySelector(`#${el.id}-help`);
      let msg = '';
      if (el.hasAttribute('required') && !el.value.trim()) {
        msg = 'Please enter this field.';
      } else if (el.type === 'email' && el.value.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(el.value.trim())) {
        msg = 'Enter a valid email address such as name@company.in.';
      } else if (el.type === 'tel' && el.value.trim() && !/^[+\d\s()-]{7,18}$/.test(el.value.trim())) {
        msg = 'Enter a valid 10-digit mobile or landline number.';
      }
      el.setAttribute('aria-invalid', msg ? 'true' : 'false');
      if (help) {
        help.textContent = msg;
        help.dataset.state = msg ? 'error' : '';
      }
      return !msg;
    };

    fields.forEach((el) => {
      el.addEventListener('blur', () => validateField(el));
      el.addEventListener('input', () => {
        if (el.getAttribute('aria-invalid') === 'true') validateField(el);
      });
    });

    form.addEventListener('reset', () => {
      fields.forEach((el) => {
        el.setAttribute('aria-invalid', 'false');
        const help = form.querySelector(`#${el.id}-help`);
        if (help) {
          help.textContent = '';
          help.dataset.state = '';
        }
      });
      if (status) {
        status.textContent = '';
        status.dataset.state = '';
      }
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      let firstBad = null;
      fields.forEach((el) => {
        if (!validateField(el) && !firstBad) firstBad = el;
      });
      if (firstBad) {
        firstBad.focus();
        if (status) {
          status.textContent = 'Check the highlighted fields above before sending.';
          status.dataset.state = 'error';
        }
        return;
      }

      if (window.location.protocol === 'file:') {
        if (status) {
          status.textContent = 'Local preview mode: nothing was sent. Deploy with email.php on your web host or call +91 9425516981 directly.';
          status.dataset.state = 'info';
        }
        return;
      }

      const submitBtn = form.querySelector('button[type="submit"], input[type="submit"]');
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.setAttribute('aria-busy', 'true');
      }
      if (status) {
        status.textContent = 'Sending enquiry…';
        status.dataset.state = 'info';
      }

      try {
        const res = await fetch(form.getAttribute('action') || 'email.php', {
          method: 'POST',
          body: new FormData(form)
        });
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const text = (await res.text()).trim();
        if (status) {
          status.textContent = text || 'Your enquiry reached the server endpoint. For urgent panel quotes, call +91 9425516981.';
          status.dataset.state = 'info';
        }
      } catch {
        if (status) {
          status.textContent = 'Unable to reach email.php from this host. Please email seew.raipur@gmail.com or call +91 9425516981.';
          status.dataset.state = 'error';
        }
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.removeAttribute('aria-busy');
        }
      }
    });
  });
})();
