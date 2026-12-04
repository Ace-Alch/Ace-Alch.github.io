for (const viewer of document.querySelectorAll('.assembly-viewer')) {
  const model = viewer.querySelector('model-viewer');
  const status = viewer.querySelector('[role="status"]');
  model.addEventListener('load', () => {
    for (const button of viewer.querySelectorAll('[data-orbit]')) button.disabled = false;
  });
  model.addEventListener('error', () => {
    status.textContent = 'The interactive model could not load. The preview image is still available.';
  });
  viewer.addEventListener('click', event => {
    const orbit = event.target.closest('[data-orbit]')?.dataset.orbit;
    if (!orbit) return;
    model.cameraOrbit = orbit;
    model.jumpCameraToGoal();
  });
}
