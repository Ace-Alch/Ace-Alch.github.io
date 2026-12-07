
import { getDisplacementFilter } from './liquid-glass-vendor.mjs';

const selector = [
  '.header-wrap .site-nav', '.portfolio-bar', '.project-chapters', '.hero-actions .button',
  '.story-links .pill', '.archive-icon', '.archive-action-primary', '.project-summary',
  '.certificate-caption', '.appearance', '.portfolio-preferences',
].join(',');
const chromium = /Chrom(?:e|ium)\//.test(navigator.userAgent) && !/CriOS\//.test(navigator.userAgent);
const refracts = chromium && CSS.supports('backdrop-filter', 'url("#lens")');
const surfaces = new Set();
const active = new Set();
const cache = new Map();

function draw(node) {
  if (!node.isConnected || !active.has(node)) return;
  const { width, height } = node.getBoundingClientRect();
  if (width < 2 || height < 2) return;
  const w = Math.round(width), h = Math.round(height);
  const corners = getComputedStyle(node).borderTopLeftRadius;
  const radius = Math.max(0, Math.min(h / 2, w / 2, parseFloat(corners) || 0));
  const large = h >= 62 && w > 210;
  const depth = Math.round(Math.min(w, h) * .17);
  const chroma = large ? 2 : 1.4;
  const strength = large ? 46 : 38;
  const key = [w, h, radius, depth, strength, chroma].join('/');
  if (!cache.has(key)) {
    if (cache.size > 64) cache.delete(cache.keys().next().value);
    cache.set(key, getDisplacementFilter({width: w, height: h, radius, depth, strength, chromaticAberration: chroma}));
  }
  node.style.setProperty('--portfolio-lens', 'url("' + cache.get(key) + '")');
  node.dataset.liquidReady = '';
}

const resize = refracts && 'ResizeObserver' in window ? new ResizeObserver(entries => entries.forEach(entry => draw(entry.target))) : null;
const visibility = refracts && 'IntersectionObserver' in window ? new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (entry.isIntersecting) {
      active.add(entry.target);
      draw(entry.target);
    } else {
      active.delete(entry.target);
      delete entry.target.dataset.liquidReady;
      entry.target.style.removeProperty('--portfolio-lens');
    }
  }
}, {rootMargin:'140px'}) : null;

function register() {
  for (const node of surfaces) {
    if (node.isConnected) continue;
    visibility?.unobserve(node);
    resize?.unobserve(node);
    active.delete(node);
    surfaces.delete(node);
  }
  for (const node of document.querySelectorAll(selector)) {
    if (surfaces.has(node)) continue;
    surfaces.add(node);
    node.dataset.liquidSurface = '';
    if (refracts) {
      resize?.observe(node);
      if (visibility) visibility.observe(node);
      else {
        active.add(node);
        draw(node);
      }
    }
  }
}

let scheduled = false;
new MutationObserver(() => {
  if (scheduled) return;
  scheduled = true;
  requestAnimationFrame(() => { scheduled = false; register(); });
}).observe(document.body,{childList:true,subtree:true});

document.addEventListener('pointermove', event => {
  const node = event.target.closest?.('[data-liquid-surface]');
  if (!node) return;
  const box = node.getBoundingClientRect();
  node.style.setProperty('--reflected-x', Math.round((event.clientX - box.left) / box.width * 100) + '%');
  node.style.setProperty('--reflected-y', Math.round((event.clientY - box.top) / box.height * 100) + '%');
}, {passive:true});
register();
