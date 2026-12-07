document.querySelectorAll('.project-experience').forEach(section => {
  const button = section.querySelector('[data-experience-start]');
  const stage = section.querySelector('[data-experience-stage]');
  const launch = section.querySelector('[data-experience-link]');
  if (!button || !stage || !launch) return;

  stage.id = 'interactive-stage';
  button.setAttribute('aria-controls', stage.id);
  button.setAttribute('aria-expanded', 'false');
  button.hidden = false;
  button.addEventListener('click', () => {
    const running = Boolean(stage.firstElementChild);
    if (running) {
      stage.replaceChildren();
    } else {
      const frame = document.createElement('iframe');
      frame.title = section.getAttribute('aria-label');
      frame.src = launch.href;
      frame.allow = 'fullscreen';
      stage.append(frame);
    }
    button.textContent = running ? 'Start here' : 'Close interactive view';
    button.setAttribute('aria-expanded', String(!running));
  });
});
