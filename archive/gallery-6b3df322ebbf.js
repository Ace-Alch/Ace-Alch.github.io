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

  const githubIcon = () => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(svg.namespaceURI, 'path');
    path.setAttribute('fill', 'currentColor');
    path.setAttribute('d', 'M12 0C5.37 0 0 5.37 0 12c0 5.3 3.44 9.8 8.21 11.39.6.11.82-.26.82-.58 0-.29-.01-1.04-.02-2.04-3.34.72-4.04-1.61-4.04-1.61-.55-1.39-1.33-1.76-1.33-1.76-1.09-.74.08-.73.08-.73 1.2.08 1.84 1.23 1.84 1.23 1.07 1.84 2.81 1.31 3.5 1 .11-.78.42-1.32.76-1.62-2.67-.3-5.47-1.33-5.47-5.93 0-1.31.47-2.38 1.23-3.22-.12-.3-.53-1.52.12-3.17 0 0 1.01-.32 3.3 1.23a11.5 11.5 0 0 1 6 0c2.29-1.55 3.3-1.23 3.3-1.23.65 1.65.24 2.87.12 3.17.76.84 1.23 1.91 1.23 3.22 0 4.61-2.81 5.63-5.49 5.92.43.37.82 1.1.82 2.22 0 1.61-.01 2.91-.01 3.31 0 .32.22.7.83.58A12 12 0 0 0 24 12C24 5.37 18.63 0 12 0Z');
    svg.append(path);
    return svg;
  };
  const makeSummary = project => {
    const wrapper = element('div', 'project-info');
    const button = element('button', 'archive-icon project-info-trigger', 'i');
    button.type = 'button';
    button.setAttribute('aria-label', 'About ' + project.title);
    button.setAttribute('aria-expanded', 'false');
    const panel = element('div', 'project-summary');
    panel.id = 'summary-' + project.slug;
    panel.hidden = true;
    button.setAttribute('aria-controls', panel.id);
    panel.append(element('h4', '', project.title));
    for (const paragraph of project.summary || [project.purpose]) {
      panel.append(element('p', '', paragraph));
    }
    wrapper.append(panel, button);
    const setOpen = open => {
      button.setAttribute('aria-expanded', String(open));
      panel.hidden = !open;
    };
    let hoverOpened = false;
    wrapper.addEventListener('pointerenter', event => {
      if (event.pointerType === 'mouse') {
        hoverOpened = true;
        setOpen(true);
      }
    });
    wrapper.addEventListener('pointerleave', event => {
      if (event.pointerType === 'mouse' && hoverOpened) {
        hoverOpened = false;
        setOpen(false);
      }
    });
    wrapper.addEventListener('focusout', event => {
      if (!wrapper.contains(event.relatedTarget) && !hoverOpened) setOpen(false);
    });
    button.addEventListener('click', event => {
      if (hoverOpened && event.detail > 0) return;
      setOpen(panel.hidden);
    });
    wrapper.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !panel.hidden) {
        setOpen(false);
        hoverOpened = false;
        button.focus();
        event.stopPropagation();
      }
    });
    return wrapper;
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
      const response = await fetch('/archive/projects.json?v=explore');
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
            <option value="demo">Interactive projects</option>
            <option value="case">Case studies</option>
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
          (!material.value || Boolean(project.demo || project.assembly) === (material.value === 'demo')) &&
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
            element('h3', '', project.title));

          const stack = element('ul', 'archive-stack');
          for (const tool of project.stack.slice(0, 3)) {
            stack.append(element('li', '', tool));
          }
          body.append(stack);


          const actions = element('div', 'archive-actions');
          const explore = link('archive-action archive-action-primary', 'Explore project', details);
          explore.setAttribute('aria-label', 'Explore project ' + project.title);
          actions.append(explore);
          const controls = element('div', 'archive-card-controls');
          controls.append(makeSummary(project));
          const repository = link('archive-icon repository-link', '', project.repo);
          repository.setAttribute('aria-label', 'Repository for ' + project.title);
          const tooltip = element('span', 'repository-tooltip', 'Repository');
          tooltip.setAttribute('aria-hidden', 'true');
          repository.append(githubIcon(), tooltip);
          controls.append(repository);
          actions.append(controls);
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
