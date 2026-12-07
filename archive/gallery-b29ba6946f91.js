(() => {
  let mounted;
  let pending;
  const element = (tag, className, text) => {
    const item = document.createElement(tag);
    if (className) item.className = className;
    if (text) item.textContent = text;
    return item;
  };
  const link = (className, label, href) => {
    const item = element('a', className, label);
    item.href = href;
    return item;
  };
  const scrollToProjects = () => {
    if (['#projects', '#project-archive', '#selected'].includes(location.hash)) {
      document.getElementById('projects')?.scrollIntoView();
    }
  };
  const mount = async () => {
    if (!document.documentElement.hasAttribute('data-portfolio-ready')) return;
    const anchor = document.querySelector('main.portfolio-minimal #projects');
    if (!anchor || anchor === mounted || anchor === pending) return;
    pending = anchor;
    try {
      const response = await fetch('/archive/projects.json?v=showcase');
      if (!response.ok) throw Error('Project data unavailable');
      const records = await response.json();
      if (!anchor.isConnected || pending !== anchor) return;
      const section = element('section', 'section shell archive-section');
      section.id = 'project-archive';
      section.setAttribute('aria-labelledby', 'portfolio-project-heading');
      section.innerHTML = `
        <div class="archive-heading">
          <h2 id="portfolio-project-heading">Engineering projects</h2>
          <a class="archive-profile-link" href="https://github.com/Ace-Alch">GitHub profile ↗</a>
        </div>
        <div class="archive-tools">
          <label>Search projects<input type="search" placeholder="Project or tool"></label>
          <label>Discipline<select><option value="">All disciplines</option></select></label>
          <label>Format<select data-material>
            <option value="">All formats</option>
            <option value="demo">Interactive demos</option>
            <option value="case">Project pages</option>
          </select></label>
          <button type="button" class="archive-reset" hidden>Clear filters</button>
        </div>
        <p class="archive-count" role="status"></p>
        <div class="archive-grid"></div>`;
      const input = section.querySelector('input');
      const category = section.querySelector('select');
      const material = section.querySelector('[data-material]');
      const grid = section.querySelector('.archive-grid');
      const reset = section.querySelector('.archive-reset');
      for (const name of [...new Set(records.map(project => project.category))].sort()) {
        category.add(new Option(name, name));
      }
      const render = () => {
        const query = input.value.trim().toLowerCase();
        const matches = records.filter(project =>
          (!category.value || project.category === category.value) &&
          (!material.value || Boolean(project.demo) === (material.value === 'demo')) &&
          [project.title, project.purpose, ...project.stack, project.status, project.presentation.headline].join(' ').toLowerCase().includes(query));
        grid.replaceChildren();
        for (const project of matches) {
          const card = element('article', 'archive-card');
          const presentation = project.presentation;
          card.dataset.presentation = presentation.style;
          const details = project.details || '/work/' + encodeURIComponent(project.slug) + '/';
          const cover = element('div', 'archive-cover');
          const img = element('img');
          img.src = project.banner || '/atelier/visuals/' + encodeURIComponent(project.slug) + '.svg';
          img.alt = '';
          img.loading = 'lazy';
          img.decoding = 'async';
          cover.append(img);

          const body = element('div', 'archive-body');
          body.append(element('p', 'archive-meta', project.category + ' · ' + project.status),
            element('h3', '', project.title),
            element('p', 'archive-description', project.purpose));

          const stack = element('ul', 'archive-stack');
          for (const tool of project.stack.slice(0, 3)) {
            stack.append(element('li', '', tool));
          }
          body.append(stack);

          const actions = element('div', 'archive-actions');
          actions.append(link('archive-action archive-action-primary', 'Project details', details));
          if (project.demo) actions.append(link('archive-action', 'Open demo', project.demo));
          if (project.assembly) actions.append(link('archive-action', 'View assembly', project.assembly));
          actions.append(link('archive-action', 'Repository ↗', project.repo));
          for (const action of actions.children) {
            action.setAttribute('aria-label', action.textContent + ' for ' + project.title);
          }
          body.append(actions);
          card.append(cover, body);
          grid.append(card);
        }
        if (!matches.length) grid.append(element('p', 'archive-empty', 'No projects match these filters.'));
        reset.hidden = !input.value && !category.value && !material.value;
        section.querySelector('.archive-count').textContent = matches.length + (matches.length === 1 ? ' project' : ' projects');
      };
      input.addEventListener('input', render);
      category.addEventListener('change', render);
      material.addEventListener('change', render);
      reset.addEventListener('click', () => {
        input.value = '';
        category.value = '';
        material.value = '';
        render();
        input.focus();
      });
      render();
      anchor.after(section);
      mounted = anchor;
      anchor.classList.add('project-catalog-anchor');
      scrollToProjects();
    } catch (error) {
      console.warn('Could not load the project catalog.', error);
    } finally {
      if (pending === anchor) pending = null;
    }
  };
  let scheduled = false;
  const observer = new MutationObserver(() => {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      mount();
    });
  });
  observer.observe(document.documentElement, {childList: true, subtree: true, attributes: true, attributeFilter: ['data-portfolio-ready']});
  window.addEventListener('hashchange', scrollToProjects);
  mount();
})();
