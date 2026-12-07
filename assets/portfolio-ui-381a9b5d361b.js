
(() => {
  const root = document.documentElement;
  const embedded = window.parent !== window;
  if (embedded) root.setAttribute('data-portfolio-embedded', '');

  const preferenceKey = 'mehdi-appearance';
  const systemMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(preferenceKey) || '{}') || {}; } catch {}

  function applyPreferences(header) {
    const theme = header.querySelector('[data-portfolio-theme]');
    const motion = header.querySelector('[data-portfolio-motion]');
    theme.value = saved.theme === 'light' ? 'light' : 'dark';
    motion.checked = saved.quiet === true;
    root.dataset.theme = theme.value;
    root.dataset.motion = motion.checked ? 'reduced' : 'auto';
    function save() {
      root.dataset.theme = theme.value;
      root.dataset.motion = motion.checked ? 'reduced' : 'auto';
      try {
        localStorage.setItem(preferenceKey, JSON.stringify({
          version: 3, opacity: 80, refraction: 80, ...saved, theme: theme.value, quiet: motion.checked,
        }));
      } catch {}
      queueUpdate();
    }
    theme.addEventListener('change', save);
    motion.addEventListener('change', save);
    header.querySelectorAll('details').forEach(menu => menu.addEventListener('toggle', () => {
      if (!menu.open) return;
      header.querySelectorAll('details[open]').forEach(other => { if (other !== menu) other.open = false; });
    }));
    document.addEventListener('pointerdown', event => {
      header.querySelectorAll('details[open]').forEach(menu => { if (!menu.contains(event.target)) menu.open = false; });
    });
    header.addEventListener('keydown', event => {
      if (event.key !== 'Escape') return;
      const menu = event.target.closest('details[open]');
      if (menu) { menu.open = false; menu.querySelector('summary').focus(); }
    });
  }

  function enableShell(header) {
    if (!header || embedded) return;
    root.setAttribute('data-portfolio-shell', '');
    applyPreferences(header);
    const path = location.pathname;
    const active = path.startsWith('/skills') ? '/skills/' :
      path.startsWith('/certificates') ? '/certificates/' :
      path.startsWith('/profile') || path.startsWith('/resume') ? '/#about' : '/#projects';
    header.querySelectorAll('a[href="' + active + '"]').forEach(link => link.setAttribute('aria-current', 'location'));
  }


  document.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey ||
      event.shiftKey || event.altKey || !(event.target instanceof Element)) return;
    const link = event.target.closest('.header-wrap a, .portfolio-header a, .mobile-navigation a, .project-chapters a');
    if (!link || link.download || (link.target && link.target !== '_self')) return;
    const url = new URL(link.href, location.href);
    if (!url.hash || url.origin !== location.origin ||
      url.pathname !== location.pathname || url.search !== location.search) return;
    let id;
    try { id = decodeURIComponent(url.hash.slice(1)); } catch { return; }
    const destination = document.getElementById(id);
    if (!destination) return;
    event.preventDefault();
    window.dispatchEvent(new Event('portfolio:anchor-jump'));
    if (location.hash !== url.hash) history.pushState(history.state, '', url.hash);
    destination.scrollIntoView({behavior: 'instant', block: 'start'});
    if (event.detail === 0) {
      if (!destination.hasAttribute('tabindex')) destination.setAttribute('tabindex', '-1');
      destination.focus({preventScroll: true});
    }
    const menu = link.closest('.portfolio-menu[open]');
    if (menu) menu.open = false;
  }, true);

  const chapters = [...document.querySelectorAll('.project-flow [data-project-chapter]')];
  const art = [...document.querySelectorAll('.project-flow .story-visual')];
  const chapterLinks = [...document.querySelectorAll('.project-chapters a')];
  let pending = false;
  const clamp = value => Math.max(0, Math.min(1, value));
  function update() {
    pending = false;
    const height = innerHeight;
    const focus = height * .47;
    const reduced = systemMotion.matches || root.dataset.motion === 'reduced' || root.classList.contains('motion-off');
    let active = '';
    let closest = Infinity;
    for (const section of chapters) {
      const bounds = section.getBoundingClientRect();
      const distance = Math.max(bounds.top - focus, focus - bounds.bottom, 0);
      if (distance < closest) {
        closest = distance;
        active = section.id;
      }
      const visibility = 1 - clamp(distance / (height * .45));
      if (reduced) {
        section.style.removeProperty('--chapter-opacity');
        section.style.removeProperty('--chapter-offset');
        section.style.removeProperty('--chapter-rule');
      } else {
        section.style.setProperty('--chapter-opacity', String(.74 + .26 * visibility));
        section.style.setProperty('--chapter-offset', ((1 - visibility) * 22).toFixed(1) + 'px');
        section.style.setProperty('--chapter-rule', (visibility * 100).toFixed(1) + '%');
      }
    }
    for (const visual of art) {
      const bounds = visual.getBoundingClientRect();
      if (reduced || bounds.bottom < 0 || bounds.top > height) {
        visual.style.removeProperty('--visual-drift');
        visual.style.removeProperty('--visual-scale');
      } else {
        const progress = clamp((height - bounds.top) / (height + bounds.height));
        visual.style.setProperty('--visual-drift', ((progress - .5) * 22).toFixed(1) + 'px');
        visual.style.setProperty('--visual-scale', '1.035');
      }
    }
    for (const link of chapterLinks) {
      if (link.hash === '#' + active) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
  }

  function queueUpdate() {
    if (!pending) {
      pending = true;
      requestAnimationFrame(update);
    }
  }

  if (chapters.length) {
    addEventListener('scroll', queueUpdate, { passive: true });
    addEventListener('resize', queueUpdate, { passive: true });
    systemMotion.addEventListener('change', queueUpdate);
    new MutationObserver(queueUpdate).observe(root, { attributes: true, attributeFilter: ['class'] });
    queueUpdate();
  }

  enableShell(document.querySelector('.portfolio-header'));
  const clientShell = document.querySelector('meta[name="portfolio-mount"]');
  if (clientShell && !embedded) {
    function mount() {
      if (document.querySelector('.portfolio-header,.header-wrap')) return;
      const template = document.createElement('template');
      template.innerHTML = clientShell.content;
      const header = template.content.firstElementChild;
      document.body.prepend(header);
      enableShell(header);
    }
    if (document.readyState === 'complete') mount();
    else addEventListener('load', mount, { once: true });
  }
})();
