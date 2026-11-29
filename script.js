/**
 * COCONUTS BEACH BAR — script.js (v2)
 * Lenis smooth scroll + GSAP ScrollTrigger effects, with graceful fallbacks.
 */
(function () {
  'use strict';

  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const hasGSAP = typeof window.gsap !== 'undefined' && typeof window.ScrollTrigger !== 'undefined';

  /* ---------- Smooth scroll (Lenis) ---------- */
  let lenis = null;
  if (!reduceMotion && typeof window.Lenis !== 'undefined') {
    lenis = new window.Lenis({ duration: 1.15, easing: t => Math.min(1, 1.001 - Math.pow(2, -10 * t)), smoothWheel: true });
    if (hasGSAP) {
      lenis.on('scroll', ScrollTrigger.update);
      gsap.ticker.add(t => lenis.raf(t * 1000));
      gsap.ticker.lagSmoothing(0);
    } else {
      const raf = t => { lenis.raf(t); requestAnimationFrame(raf); };
      requestAnimationFrame(raf);
    }
  }

  function scrollToTarget(target) {
    const offset = target.id === 'hero' ? 0 : -70;
    if (lenis) lenis.scrollTo(target, { offset, duration: 1.4 });
    else window.scrollTo({ top: target.getBoundingClientRect().top + window.scrollY + offset, behavior: reduceMotion ? 'auto' : 'smooth' });
  }

  /* ---------- Navbar ---------- */
  const nav = $('#navbar');
  const progressBar = $('#progressBar');
  let lastY = 0;
  function onScroll() {
    const y = window.scrollY;
    nav.classList.toggle('is-solid', y > 40);
    // hide on scroll down, show on scroll up
    if (y > 500 && y > lastY + 4 && !menuOpen) nav.classList.add('is-hidden');
    else if (y < lastY - 4 || y < 500) nav.classList.remove('is-hidden');
    lastY = y;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    progressBar.style.transform = `scaleX(${max > 0 ? y / max : 0})`;
  }
  window.addEventListener('scroll', onScroll, { passive: true });

  // Active link
  const navLinks = $$('.nav-link');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(entries => {
      entries.forEach(e => {
        if (e.isIntersecting) {
          navLinks.forEach(l => l.classList.toggle('is-active', l.getAttribute('href') === '#' + e.target.id));
        }
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    ['about', 'services', 'beach', 'kythnos', 'cocktails', 'contact'].forEach(id => { const el = document.getElementById(id); if (el) io.observe(el); });
  }

  /* ---------- Mobile menu ---------- */
  const burger = $('#hamburger');
  const mobileMenu = $('#mobile-menu');
  let menuOpen = false;
  function setMenu(open) {
    menuOpen = open;
    mobileMenu.classList.toggle('open', open);
    mobileMenu.setAttribute('aria-hidden', String(!open));
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    if (lenis) open ? lenis.stop() : lenis.start();
    else document.body.style.overflow = open ? 'hidden' : '';
  }
  burger.addEventListener('click', () => setMenu(!menuOpen));
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && menuOpen) { setMenu(false); burger.focus(); } });

  // Anchor links
  $$('a[href^="#"]').forEach(a => {
    a.addEventListener('click', e => {
      const id = a.getAttribute('href');
      const target = id.length > 1 && document.querySelector(id);
      if (!target) return;
      e.preventDefault();
      const wasOpen = menuOpen;
      if (menuOpen) setMenu(false);
      setTimeout(() => scrollToTarget(target), wasOpen ? 350 : 0);
    });
  });

  /* ---------- Marquee follows scroll velocity ---------- */
  const marquee = $('#marquee');
  if (marquee && lenis && marquee.getAnimations) {
    const anim = marquee.getAnimations()[0];
    let rate = 1;
    lenis.on('scroll', ({ velocity }) => {
      const target = (velocity < 0 ? -1 : 1) * (1 + Math.min(Math.abs(velocity) * 0.12, 5));
      rate = target;
      if (anim) anim.playbackRate = rate;
    });
    // ease back to normal speed
    setInterval(() => {
      if (!anim) return;
      const sign = anim.playbackRate < 0 ? -1 : 1;
      anim.playbackRate = sign * Math.max(1, Math.abs(anim.playbackRate) * 0.9);
    }, 60);
  }

  /* ---------- Custom cursor ---------- */
  const cursor = $('#cursor');
  if (finePointer && !reduceMotion && cursor) {
    document.documentElement.classList.add('has-cursor');
    let cx = innerWidth / 2, cy = innerHeight / 2, tx = cx, ty = cy;
    window.addEventListener('pointermove', e => { tx = e.clientX; ty = e.clientY; }, { passive: true });
    (function loop() {
      cx += (tx - cx) * 0.2; cy += (ty - cy) * 0.2;
      cursor.style.transform = `translate3d(${cx}px, ${cy}px, 0)`;
      requestAnimationFrame(loop);
    })();
    document.addEventListener('pointerover', e => {
      const view = e.target.closest('.cocktail-item, .k-card');
      const link = e.target.closest('a, button');
      cursor.classList.toggle('is-view', !!view);
      cursor.classList.toggle('is-link', !view && !!link);
      if (view) cursor.querySelector('.cursor-label').textContent = view.classList.contains('k-card') ? 'Explore' : 'View';
    });
    document.addEventListener('pointerleave', () => { cursor.style.opacity = '0'; });
    document.addEventListener('pointerenter', () => { cursor.style.opacity = ''; });
  }

  /* ---------- Slider arrows (mobile carousels) ---------- */
  $$('.slider-nav').forEach(navEl => {
    const scroller = document.getElementById(navEl.dataset.target);
    if (!scroller) return;
    const prev = navEl.querySelector('[data-dir="-1"]');
    const next = navEl.querySelector('[data-dir="1"]');
    const step = () => {
      const card = scroller.querySelector('.k-card, .cocktail-item');
      const gap = parseFloat(getComputedStyle(card.parentElement).columnGap) || 16;
      return card.getBoundingClientRect().width + gap;
    };
    const update = () => {
      const max = scroller.scrollWidth - scroller.clientWidth - 2;
      prev.disabled = scroller.scrollLeft <= 2;
      next.disabled = scroller.scrollLeft >= max;
    };
    [prev, next].forEach(btn => btn.addEventListener('click', () => {
      scroller.scrollBy({ left: step() * Number(btn.dataset.dir), behavior: reduceMotion ? 'auto' : 'smooth' });
    }));
    scroller.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    update();
  });

  /* ---------- Tap to move (Kythnos, mobile) ---------- */
  const kVp = document.getElementById('kViewport');
  if (kVp) {
    const mqMobile = window.matchMedia('(max-width: 899px)');
    kVp.addEventListener('click', e => {
      if (!mqMobile.matches || !e.target.closest('.k-card')) return;
      const cards = Array.from(kVp.querySelectorAll('.k-card'));
      const vpLeft = kVp.getBoundingClientRect().left + (parseFloat(getComputedStyle(kVp).scrollPaddingLeft) || 0);
      // current = the card whose left edge sits closest to the snap line
      let cur = 0, best = Infinity;
      cards.forEach((c, i) => { const d = Math.abs(c.getBoundingClientRect().left - vpLeft); if (d < best) { best = d; cur = i; } });
      const tapped = cards.indexOf(e.target.closest('.k-card'));
      let target;
      if (tapped !== cur) target = tapped;                       // tapped the peeking card
      else {
        const r = cards[cur].getBoundingClientRect();
        target = (e.clientX - r.left) < r.width * 0.35 ? cur - 1 : cur + 1;  // left side = back, right side = forward
      }
      target = Math.max(0, Math.min(cards.length - 1, target));
      kVp.scrollBy({ left: cards[target].getBoundingClientRect().left - vpLeft, behavior: reduceMotion ? 'auto' : 'smooth' });
    });
  }

  /* ---------- Tilt + spotlight cards ---------- */
  if (finePointer && !reduceMotion) {
    $$('.tilt').forEach(card => {
      card.addEventListener('pointermove', e => {
        const r = card.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width;
        const py = (e.clientY - r.top) / r.height;
        card.style.setProperty('--mx', `${px * 100}%`);
        card.style.setProperty('--my', `${py * 100}%`);
        card.style.transform = `rotateX(${(0.5 - py) * 8}deg) rotateY(${(px - 0.5) * 10}deg) translateY(-4px)`;
      });
      card.addEventListener('pointerleave', () => { card.style.transform = ''; });
    });
  }

  /* ---------- Lightbox ---------- */
  const items = $$('.cocktail-item');
  const lb = $('#lightbox'), lbImg = $('#lbImg'), lbCap = $('#lbCaption');
  let idx = 0, lastFocus = null;
  function show(i) {
    idx = (i + items.length) % items.length;
    const img = items[idx].querySelector('img');
    lbImg.src = img.src; lbImg.alt = img.alt;
    lbCap.textContent = items[idx].querySelector('figcaption').textContent;
  }
  function openLb(i) {
    lastFocus = document.activeElement;
    show(i);
    lb.hidden = false;
    requestAnimationFrame(() => lb.classList.add('active'));
    if (lenis) lenis.stop(); else document.body.style.overflow = 'hidden';
    $('#lbClose').focus();
  }
  function closeLb() {
    lb.classList.remove('active');
    setTimeout(() => { lb.hidden = true; }, 400);
    if (lenis) lenis.start(); else document.body.style.overflow = '';
    if (lastFocus) lastFocus.focus();
  }
  items.forEach((it, i) => {
    it.tabIndex = 0;
    it.setAttribute('role', 'button');
    it.setAttribute('aria-label', 'View cocktail: ' + it.querySelector('figcaption').textContent);
    it.addEventListener('click', () => openLb(i));
    it.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openLb(i); } });
  });
  $('#lbClose').addEventListener('click', closeLb);
  $('#lbNext').addEventListener('click', () => show(idx + 1));
  $('#lbPrev').addEventListener('click', () => show(idx - 1));
  lb.addEventListener('click', e => { if (e.target === lb) closeLb(); });
  document.addEventListener('keydown', e => {
    if (lb.hidden) return;
    if (e.key === 'Escape') closeLb();
    if (e.key === 'ArrowRight') show(idx + 1);
    if (e.key === 'ArrowLeft') show(idx - 1);
  });

  /* ================= GSAP scroll choreography ================= */
  onScroll();
  if (!hasGSAP || reduceMotion) return;
  gsap.registerPlugin(ScrollTrigger);

  // Split helpers
  function splitWords(el) {
    const walk = node => {
      Array.from(node.childNodes).forEach(n => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach(part => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(' ')); return; }
            const w = document.createElement('span'); w.className = 'w';
            const wi = document.createElement('span'); wi.className = 'wi'; wi.textContent = part;
            w.appendChild(wi); frag.appendChild(w);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1 && n.tagName !== 'BR') walk(n);
      });
    };
    walk(el);
    return el.querySelectorAll('.wi');
  }
  function splitChars(el) {
    const text = el.textContent;
    el.setAttribute('aria-label', text);
    el.textContent = '';
    Array.from(text).forEach(c => {
      const s = document.createElement('span');
      s.className = 'ch'; s.setAttribute('aria-hidden', 'true');
      s.textContent = c === ' ' ? ' ' : c;
      el.appendChild(s);
    });
    return el.querySelectorAll('.ch');
  }

  /* Hero intro */
  const heroChars = $$('[data-chars]').map(splitChars);
  const intro = gsap.timeline({ defaults: { ease: 'expo.out' } });
  intro
    .from('.hero-img', { scale: 1.25, duration: 2.4, ease: 'power3.out' }, 0)
    .from(heroChars[0], { yPercent: 110, duration: 1.4, stagger: 0.045 }, 0.2)
    .from(heroChars[1], { yPercent: 110, duration: 1.4, stagger: 0.04 }, 0.45)
    .from('.hero-eyebrow, .hero-sub, .hero-actions > *, .hero-meta', { y: 24, opacity: 0, duration: 1.2, stagger: 0.08, clearProps: 'transform,opacity' }, 0.8)
    .from('.nav-inner', { y: -30, opacity: 0, duration: 1.2 }, 0.6);

  // Hero parallax on scroll
  gsap.to('.hero-img', { yPercent: 12, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
  gsap.to('.hero-content', { y: -80, opacity: 0.1, ease: 'none', scrollTrigger: { trigger: '.hero', start: '30% top', end: 'bottom top', scrub: true } });

  // Headline word reveals
  $$('.split').forEach(h => {
    const words = splitWords(h);
    gsap.from(words, {
      yPercent: 110, rotate: 4, duration: 1.2, ease: 'expo.out', stagger: 0.06,
      scrollTrigger: { trigger: h, start: 'top 85%', once: true }
    });
  });

  $$('.fade-up').forEach(el => {
    gsap.from(el, { y: 40, opacity: 0, duration: 1.2, ease: 'expo.out', clearProps: 'transform,opacity', scrollTrigger: { trigger: el, start: 'top 88%', once: true } });
  });
  $$('.stagger').forEach(group => {
    gsap.from(group.children, {
      y: 60, opacity: 0, duration: 1.1, ease: 'expo.out', stagger: 0.08,
      scrollTrigger: { trigger: group, start: 'top 85%', once: true },
      clearProps: 'transform,opacity'
    });
  });
  $$('.eyebrow').forEach(el => {
    gsap.from(el, { x: -20, opacity: 0, duration: 1, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 90%', once: true } });
  });

  // Image clip reveal + inner parallax
  $$('.clip-reveal').forEach(el => {
    gsap.fromTo(el, { clipPath: 'inset(18% 12% 18% 12% round 28px)' }, {
      clipPath: 'inset(0% 0% 0% 0% round 28px)', duration: 1.6, ease: 'expo.out',
      scrollTrigger: { trigger: el, start: 'top 80%', once: true }
    });
  });
  $$('[data-parallax]').forEach(img => {
    const amt = parseFloat(img.dataset.parallax) || 10;
    gsap.fromTo(img, { yPercent: -amt / 2 }, { yPercent: amt / 2, ease: 'none', scrollTrigger: { trigger: img.parentElement, start: 'top bottom', end: 'bottom top', scrub: true } });
  });
  gsap.from('.about-badge', { scale: 0, rotate: -90, duration: 1.4, ease: 'back.out(1.6)', scrollTrigger: { trigger: '.about-visual', start: 'top 65%', once: true } });

  // Beach: framed image expands to full bleed
  gsap.fromTo('#beachMedia',
    { clipPath: 'inset(6% 5% 6% 5% round 36px)' },
    { clipPath: 'inset(0% 0% 0% 0% round 0px)', ease: 'none', scrollTrigger: { trigger: '.beach', start: 'top 85%', end: 'top 10%', scrub: true } });
  gsap.fromTo('#beachMedia img', { scale: 1.08 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: '.beach', start: 'top bottom', end: 'bottom top', scrub: true } });

  // Kythnos: horizontal scroll (desktop)
  const mm = gsap.matchMedia();
  mm.add('(min-width: 900px)', () => {
    const track = $('#kTrack');
    const vp = $('.kythnos-viewport');
    const pin = $('.kythnos-pin');
    const prog = $('#kProgress');
    document.documentElement.classList.add('is-pinning');
    const dist = () => Math.max(0, track.scrollWidth - (vp.clientWidth - parseFloat(getComputedStyle(vp).paddingLeft)) + 40);
    const tween = gsap.to(track, {
      x: () => -dist(), ease: 'none',
      scrollTrigger: {
        trigger: pin, start: 'top top', end: () => '+=' + dist(), pin: true, scrub: 0.8,
        invalidateOnRefresh: true, anticipatePin: 1,
        onUpdate: self => { prog.style.transform = `scaleX(${0.16 + self.progress * 0.84})`; }
      }
    });
    // subtle per-card parallax inside the horizontal track
    $$('.k-img img').forEach(img => {
      gsap.fromTo(img, { xPercent: -6 }, { xPercent: 6, ease: 'none', scrollTrigger: { trigger: img.closest('.k-card'), containerAnimation: tween, start: 'left right', end: 'right left', scrub: true } });
    });
    return () => document.documentElement.classList.remove('is-pinning');
  });
  mm.add('(max-width: 899px)', () => {
    const vp = $('.kythnos-viewport'), prog = $('#kProgress');
    const upd = () => { const m = vp.scrollWidth - vp.clientWidth; prog.style.transform = `scaleX(${0.16 + (m > 0 ? vp.scrollLeft / m : 0) * 0.84})`; };
    vp.addEventListener('scroll', upd, { passive: true });
    return () => vp.removeEventListener('scroll', upd);
  });

  // Route line draws as you scroll
  const stops = $$('.route-stop');
  mm.add({ desk: '(min-width: 900px)', mob: '(max-width: 899px)' }, ctx => {
    const axis = ctx.conditions.desk ? 'scaleX' : 'scaleY';
    gsap.fromTo('#routeFill', { [axis]: 0 }, {
      [axis]: 1, ease: 'none',
      scrollTrigger: {
        trigger: '#routeLine', start: 'top 75%', end: 'bottom 55%', scrub: true,
        onUpdate: self => stops.forEach((s, i) => s.classList.toggle('is-on', self.progress >= i / (stops.length - 1) - 0.02))
      }
    });
  });

  // Cocktails stagger in
  gsap.from('.cocktail-item', { y: 80, opacity: 0, duration: 1.2, ease: 'expo.out', stagger: 0.06, scrollTrigger: { trigger: '#cocktailStrip', start: 'top 85%', once: true }, clearProps: 'transform,opacity' });

  // CTA zoom
  gsap.fromTo('#ctaImg', { scale: 1.3 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: '.cta', start: 'top bottom', end: 'bottom top', scrub: true } });

  // Footer wordmark rises
  gsap.from('#footerWord', { yPercent: 60, ease: 'none', scrollTrigger: { trigger: '.footer', start: 'top bottom', end: 'bottom bottom', scrub: true } });

  window.addEventListener('load', () => ScrollTrigger.refresh());
})();
