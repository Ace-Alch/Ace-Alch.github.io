/* Rim pull adapted from Glass-HQ's glass.frag.glsl (MIT). See glass-hq.LICENSE.txt. */
const root = document.documentElement;
const chromium = navigator.userAgentData?.brands?.some(entry => entry.brand === 'Chromium') ??
  (/Chrom(?:e|ium)\//.test(navigator.userAgent) && !/CriOS\//.test(navigator.userAgent));
const phone = matchMedia('(max-width: 760px)');
const portableRequested = phone.matches && new URLSearchParams(location.search).get('glass') === 'canvas';
const supportsLens = !portableRequested && chromium && CSS.supports('backdrop-filter', 'url("#portfolio-rim")');
const quiet = matchMedia('(prefers-reduced-motion: reduce)');
const forcedColors = matchMedia('(forced-colors: active)');
const markup = [
  ['rail', '.portfolio-bar,.header-wrap .site-nav,.project-chapters,.os-topbar,.os-dock,.mode-strip,.view-bar,.transport-bar,.app-toolbar'],
  ['floating', '.appearance,.mobile-navigation,.portfolio-preferences,.portfolio-menu nav,.project-summary,.repository-tooltip,.certificate-dialog,.certificate-caption,.exhibit-summary,dialog.exhibit-sheet,[role="dialog"]:not(.certificate-display-frame,.education-dialog),[data-slot="popover-content"]'],
  ['reading', '.resume-document,.profile-intro,.career-entry,.skill-detail,.skill-group,.story-section,.component-list > li,.archive-body,.certificate-heading,.exhibit-caption,.education-dialog'],
  ['panel', '.glass,.archive-card,.certificate-exhibit,.skill-observatory,.project-live iframe,.sheet,.console,.readout,.counts,.events,.utility-console,.scenario-panel,.inspector,.transport,.monitor-host,.evidence,.view-tools,.camera-controls,.service-controls,.os-window,.story-next,.archive-tools,.portfolio-error,.footer,.tile,.feature-card,.control-panel,.stats-panel,.view-options,.metric-card,.project-data,.toolbar,.legend-panel'],
  ['control', 'button,a.button,a.pill,.project-repo,.archive-action,.archive-icon,.text-link,.back-link,.portfolio-tools summary,.project-chapters a,.portal-tile,.shelf-github,.studio-button,.paper-chip,.career-title,summary,[role="tab"],[role="button"],input:not([type]),input[type="search"],input[type="text"],input[type="number"],select,textarea'],
];
const selector = markup.map(([, query]) => query).join(',');
const ranges = 'input[type="range"]';
const glyphs = new Map([['i','info'],['←','left'],['→','right'],['×','close'],['+','zoomIn'],['−','zoomOut'],['–','zoomOut']]);
const glyphControls = '.exhibit-navigation button,.exhibit-info-button,.exhibit-close,.view-buttons button,button[aria-label^="Zoom"]';
const nodes = new Map();
const inView = new Set();
const lenses = new Set();
const cache = new Map();
let work = 0;
let spotlight;

function profile() {
  const size = parseFloat(getComputedStyle(root).getPropertyValue('--glass-blur'));
  return Number.isFinite(size) ? Math.max(0, Math.min(1, (size - 8) / 35)) : .8;
}

function lensFor(width, height, radius, depth, power) {
  // A bounded texture is enough because only the smooth bevel carries displacement.
  const scale = Math.min(1, 320 / width, 144 / height);
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(2, Math.ceil(width * scale));
  canvas.height = Math.max(2, Math.ceil(height * scale));
  const context = canvas.getContext('2d');
  if (!context) return '';
  const texture = context.createImageData(canvas.width, canvas.height);
  const w = width / 2;
  const h = height / 2;
  const xStart = w - radius;
  const yStart = h - radius;
  const band = Math.max(1, Math.min(depth, radius || depth));
  for (let y = 0; y < canvas.height; y++) {
    const dy = (y + .5) * height / canvas.height - h;
    const edgeY = Math.abs(dy) - yStart;
    for (let x = 0; x < canvas.width; x++) {
      const dx = (x + .5) * width / canvas.width - w;
      const edgeX = Math.abs(dx) - xStart;
      const roundX = Math.max(0, edgeX);
      const roundY = Math.max(0, edgeY);
      const length = Math.hypot(roundX, roundY);
      const inset = radius - length - Math.min(0, Math.max(edgeX, edgeY));
      // Glass-HQ's body shader pulls inward along the surface normal with a power ramp.
      // A centered, weak magnification keeps the face continuous where the two curves meet.
      const curved = inset >= 0 ? Math.pow(1 - Math.min(1, inset / band), 2.5) : 0;
      const nx = length ? roundX / length : Number(edgeX >= edgeY);
      const ny = length ? roundY / length : Number(edgeY > edgeX);
      const magnify = inset >= 0 ? .12 * (1 - curved) : 0;
      const horizontal = -Math.sign(dx) * nx * curved - dx / w * magnify;
      const vertical = -Math.sign(dy) * ny * curved - dy / h * magnify;
      const at = (y * canvas.width + x) * 4;
      texture.data[at] = 128 + 126 * horizontal;
      texture.data[at + 1] = 128 + 126 * vertical;
      texture.data[at + 2] = 128;
      texture.data[at + 3] = 255;
    }
  }
  context.putImageData(texture, 0, 0);
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + width + '" height="' + height + '">' +
    '<filter id="rim" x="0%" y="0%" width="100%" height="100%" color-interpolation-filters="sRGB">' +
    '<feImage x="0" y="0" width="' + width + '" height="' + height + '" preserveAspectRatio="none" href="' +
    canvas.toDataURL() + '" result="bevel"/>' +
    '<feDisplacementMap in="SourceGraphic" in2="bevel" xChannelSelector="R" yChannelSelector="G" scale="' +
    power + '"/></filter></svg>';
  return 'url("data:image/svg+xml,' + encodeURIComponent(svg) + '#rim")';
}

function draw(node, box, depthSetting) {
  const width = Math.round(box.width);
  const height = Math.round(box.height);
  const shortest = Math.min(width, height);
  const corner = getComputedStyle(node).borderTopLeftRadius;
  const radius = Math.max(0, Math.min(shortest / 2,
    (parseFloat(corner) || 0) * (corner.endsWith('%') ? shortest / 100 : 1)));
  const depth = Math.round(Math.min(32, shortest * .47));
  const power = Math.round(Math.max(depth, radius) * ((1.13 + depthSetting * 1.02) * (phone.matches ? 1.5 : 1.12)));
  const key = [width, height, radius, depth, power].join('/');
  if (nodes.get(node).key === key && lenses.has(node)) return;
  if (!cache.has(key)) {
    if (cache.size >= 32) cache.delete(cache.keys().next().value);
    cache.set(key, lensFor(width, height, radius, depth, power));
  }
  const lens = cache.get(key);
  if (!lens) return;
  node.style.setProperty('--portfolio-lens', lens);
  node.dataset.liquidReady = '';
  nodes.get(node).key = key;
  lenses.add(node);
}

function release(node) {
  delete node.dataset.liquidReady;
  node.style.removeProperty('--portfolio-lens');
  lenses.delete(node);
}

function reconcile() {
  work = 0;
  const depth = profile();
  const viewport = innerHeight;
  const compact = innerWidth <= 760;
  if (document.hidden || forcedColors.matches) {
    for (const node of lenses) release(node);
    return;
  }
  const candidates = [...inView].map(node => {
    const {material} = nodes.get(node);
    const box = node.getBoundingClientRect();
    const priority = node.matches('.site-nav,.portfolio-bar') ? 10 :
      node === spotlight ? 9 : {rail: 6, floating: 8, panel: 3, reading: 2, control: 4}[material];
    const distance = Math.max(0, -box.bottom, box.top - viewport);
    return {node, box, priority, distance};
  }).filter(({box}) => box.width >= 24 && box.height >= 23 &&
    box.width * box.height <= (compact ? 105000 : 260000) &&
    (box.height < viewport * .7 || box.width < 220))
    .sort((a, b) => Number(a.distance > 0) - Number(b.distance > 0) ||
      b.priority - a.priority || a.distance - b.distance || a.box.top - b.box.top);
  const selected = new Set();
  let pixels = compact ? 96000 : 290000;
  for (const {node, box, distance} of candidates) {
    if (selected.size === (compact ? 3 : 7)) break;
    const area = box.width * box.height;
    if (distance > 24 || area > pixels && selected.size ||
        [...selected].some(parent => parent.contains(node) || node.contains(parent))) continue;
    selected.add(node);
    pixels -= area;
    draw(node, box, depth);
  }
  for (const node of lenses) {
    if (!selected.has(node)) release(node);
  }
}

function queue() {
  if (supportsLens && !work) work = requestAnimationFrame(reconcile);
}

const observer = supportsLens ? new IntersectionObserver(entries => {
  for (const {target, isIntersecting} of entries) {
    if (isIntersecting) inView.add(target);
    else inView.delete(target);
  }
  queue();
}, {rootMargin:'160px 0px'}) : null;
const viewportEdges = supportsLens ? new IntersectionObserver(queue) : null;
const sizes = supportsLens ? new ResizeObserver(queue) : null;

function register(node) {
  if (nodes.has(node) ||
    node.matches('[role="switch"],.education-tree,.education-dialog button,.skip-link,.certificate-card,.certificate-enlarge,.certificate-display-frame') ||
    node.closest('.certificate-display-frame,.certificate-enlarge,.canvas-container,.skill-stage,.view-frame,.exhibit-stage,.exhibit-sheet-frame,.education-cloud') || node.matches('.skill-group > summary,.career-entry > summary,.career-title')) return;
  const [material] = markup.find(([, match]) => node.matches(match));
  node.dataset.liquidSurface = material;
  nodes.set(node, {material});
  observer?.observe(node);
  viewportEdges?.observe(node);
  sizes?.observe(node);
}

function discardDisconnected() {
  for (const node of nodes.keys()) {
    if (node.isConnected) continue;
    observer?.unobserve(node);
    viewportEdges?.unobserve(node);
    sizes?.unobserve(node);
    inView.delete(node);
    if (lenses.has(node)) release(node);
    nodes.delete(node);
  }
  queue();
}

function applyGlyph(node) {
  const shape=glyphs.get(node.textContent.trim());
  if(!shape || node.querySelector('svg'))return;
  node.dataset.portfolioGlyph=shape;
  if(!node.hasAttribute('aria-label') && !node.hasAttribute('title')) {
    node.setAttribute('aria-label',{zoomIn:'Zoom in',zoomOut:'Zoom out'}[shape] || node.textContent.trim());
  }
}
function scan(container) {
  if (container.matches(glyphControls))applyGlyph(container);
  container.querySelectorAll(glyphControls).forEach(applyGlyph);
  if (container.matches(ranges)) updateRange(container);
  if (container.matches(selector)) register(container);
  container.querySelectorAll(ranges).forEach(updateRange);
  container.querySelectorAll(selector).forEach(register);
}

function updateRange(input) {
  const lower = Number(input.min || 0);
  const upper = Number(input.max || 100);
  if (upper <= lower) return;
  const percent = Math.max(0, Math.min(100, 100 * (input.valueAsNumber - lower) / (upper - lower)));
  if (Number.isFinite(percent)) input.style.setProperty('--control-value', percent + '%');
}

document.addEventListener('input', ({target}) => {
  if (target instanceof HTMLInputElement && target.matches(ranges)) updateRange(target);
}, {passive: true});

const additions = new Set();
let needsCleanup = false;
let refresh = 0;
new MutationObserver(records => {
  for (const {addedNodes, removedNodes} of records) {
    for (const node of addedNodes) if (node instanceof Element) additions.add(node);
    for (const node of removedNodes) if (node instanceof Element) needsCleanup = true;
  }
  if (refresh || (!additions.size && !needsCleanup)) return;
  refresh = requestAnimationFrame(() => {
    refresh = 0;
    for (const node of additions) if (node.isConnected) scan(node);
    additions.clear();
    if (needsCleanup) discardDisconnected();
    needsCleanup = false;
  });
}).observe(document.body, {childList:true, subtree:true});

new MutationObserver(queue).observe(root, {attributes: true, attributeFilter: ['style', 'data-theme']});
forcedColors.addEventListener('change',queue);
document.addEventListener('visibilitychange',queue);
function prioritize(event) {
  const node=event.target.closest?.('[data-liquid-surface]');
  if(node===spotlight)return;
  spotlight=node;
  queue();
}
document.addEventListener('pointerover',prioritize,{passive:true});
document.addEventListener('focusin',prioritize);

let reflected;
let pointer = 0;
document.addEventListener('pointermove', event => {
  if (event.pointerType === 'touch' || quiet.matches ||
    root.dataset.motion === 'reduced') return;
  const node = event.target.closest?.('[data-liquid-surface]');
  if (!node) return;
  cancelAnimationFrame(pointer);
  pointer = requestAnimationFrame(() => {
    const box = node.getBoundingClientRect();
    if (!box.width || !box.height) return;
    if (reflected && reflected !== node) reflected.removeAttribute('data-glass-lit');
    reflected = node;
    node.dataset.glassLit = '';
    node.style.setProperty('--glass-x', Math.round((event.clientX - box.left) / box.width * 100) + '%');
    node.style.setProperty('--glass-y', Math.round((event.clientY - box.top) / box.height * 100) + '%');
  });
}, {passive: true});
document.addEventListener('pointerout', event => {
  if (!reflected || (event.relatedTarget instanceof Node && reflected.contains(event.relatedTarget))) return;
  reflected.removeAttribute('data-glass-lit');
  reflected = null;
});
scan(document.body);

if (!supportsLens) {
  const loadPortable = () => import('/assets/portfolio-portable-glass-45af78de5ea0.mjs').then(({startPortableGlass})=>startPortableGlass())
    .catch(error=>console.warn('Portable glass renderer could not load.',error));
  if (document.readyState === 'complete') requestAnimationFrame(loadPortable);
  else window.addEventListener('load',loadPortable,{once:true});
}
