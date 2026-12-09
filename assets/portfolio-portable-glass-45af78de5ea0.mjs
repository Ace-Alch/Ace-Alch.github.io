/* Paint nearby real text and media into a small lens on engines without SVG backdrop filters. */
const root = document.documentElement;
const forcedColors = matchMedia('(forced-colors: active)');
const surfaces = '[data-liquid-surface]';
const sceneContent = 'main :is(h1,h2,h3,h4,p,li,figcaption,a,img,.education-view canvas)';
const ignoreArtwork = '.exhibit-stage,.skill-stage,.view-frame,.canvas-container';

export function startPortableGlass() {
  const active = new Map();
  const textCache = new WeakMap();
  const pictureURLs = new WeakMap();
  const nearby = new Set();
  const watched = new Set();
  let sceneDirty = true;
  let eligible = [];
  let highlighted;
  let geometryVersion = 0;
  let frame = 0;

  const visibility = new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) {
      if (isIntersecting) nearby.add(target);
      else nearby.delete(target);
    }
    queue();
  }, {rootMargin:'160px 0px'});

  function updateScene() {
    sceneDirty = false;
    geometryVersion++;
    eligible = [...document.querySelectorAll(surfaces)];
    const next = new Set(document.querySelectorAll(sceneContent));
    for (const node of watched) {
      if (next.has(node)) continue;
      visibility.unobserve(node);
      watched.delete(node);
      nearby.delete(node);
    }
    for (const node of next) {
      // Parent text already includes inline links and nested list text.
      if (node.closest(ignoreArtwork) || (node.matches('a,p') && node.parentElement.closest('h1,h2,h3,h4,p,li,figcaption')) ||
        (node.matches('li') && node.querySelector('p,li')) || watched.has(node)) continue;
      watched.add(node);
      visibility.observe(node);
    }
  }

  function buildLens(node, box) {
    const canvas = document.createElement('canvas');
    const source = document.createElement('canvas');
    canvas.className = 'portable-glass-backdrop';
    canvas.setAttribute('aria-hidden','true');
    const output = canvas.getContext('2d');
    const sample = source.getContext('2d', {willReadFrequently:true});
    if (!output || !sample) return;
    if (getComputedStyle(node).position === 'static') node.dataset.portableLensPosition = '';
    node.dataset.portableLens = '';
    node.prepend(canvas);
    return {canvas,source,output,sample};
  }

  function resizeLens(lens, box, node) {
    const isRail = node.dataset.liquidSurface === 'rail';
    const scale = Math.min(1, (isRail ? 352 : 212) / box.width, 72 / box.height);
    const width = Math.max(2, Math.round(box.width * scale));
    const height = Math.max(2, Math.round(box.height * scale));
    const inset = Math.ceil(29 * scale);
    const shortest = Math.min(width,height);
    const corner = getComputedStyle(node).borderTopLeftRadius;
    const radius = Math.max(1, Math.min(shortest / 2, (parseFloat(corner) || 0) *
      (corner.endsWith('%') ? shortest / 100 : scale)));
    const shape = [width,height,radius,inset].join('/');
    if (lens.shape === shape) return;
    lens.shape = shape;
    const sampleWidth = width + inset * 2;
    const sampleHeight = height + inset * 2;
    lens.canvas.width = width;
    lens.canvas.height = height;
    lens.source.width = sampleWidth;
    lens.source.height = sampleHeight;
    lens.image = lens.output.createImageData(width,height);
    lens.map = new Uint32Array(width*height);
    lens.alpha = new Float32Array(width*height);
    const bezel = Math.max(5,Math.min(18*scale,radius));
    const pull = Math.min(30*scale,Math.max(12*scale,shortest*.41));
    for (let y=0;y<height;y++) {
      const cy = y+.5-height/2;
      for (let x=0;x<width;x++) {
        const cx = x+.5-width/2;
        const ex = Math.abs(cx)-(width/2-radius);
        const ey = Math.abs(cy)-(height/2-radius);
        const qx = Math.max(0,ex);
        const qy = Math.max(0,ey);
        const length = Math.hypot(qx,qy);
        const depth = radius - length - Math.min(0,Math.max(ex,ey));
        const i = y*width+x;
        if(depth<0) continue;
        const bend = Math.pow(Math.max(0,1-depth/bezel),1.85);
        const dx = (length ? qx/length : Number(ex>=ey)) * Math.sign(cx);
        const dy = (length ? qy/length : Number(ey>ex)) * Math.sign(cy);
        const sx = Math.max(0,Math.min(sampleWidth-1,Math.round(inset+x-dx*bend*pull-cx*.065)));
        const sy = Math.max(0,Math.min(sampleHeight-1,Math.round(inset+y-dy*bend*pull-cy*.075)));
        lens.map[i] = (sy*sampleWidth+sx)*4;
        lens.alpha[i] = Math.min(1,depth) * (.46+.53*bend);
      }
    }
    lens.pad = inset;
  }

  function readText(node, bounds) {
    const old = textCache.get(node);
    const text = node.textContent;
    if (old?.version === geometryVersion && old.text === text && Math.abs(old.width-bounds.width)<1) return old.parts;
    const parts = [];
    const walker = document.createTreeWalker(node,NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    for(let text=walker.nextNode();text && parts.length<110;text=walker.nextNode()) {
      if (text.parentElement.closest('svg,[aria-hidden="true"]')) continue;
      const style = getComputedStyle(text.parentElement);
      if (style.visibility !== 'visible' || style.display === 'none') continue;
      const fontSize = parseFloat(style.fontSize);
      if (!fontSize) continue;
      const font = [style.fontStyle,style.fontWeight,style.fontSize,style.fontFamily].join(' ');
      for (const word of text.data.matchAll(/\S+/gu)) {
        range.setStart(text,word.index);
        range.setEnd(text,word.index+word[0].length);
        const b = range.getBoundingClientRect();
        if (!b.width || !b.height) continue;
        parts.push({value:word[0],x:b.left-bounds.left,y:b.top-bounds.top+(b.height+fontSize*.7)*.5,font,color:style.color});
        if(parts.length>=110) break;
      }
    }
    textCache.set(node,{width:bounds.width,version:geometryVersion,text,parts});
    return parts;
  }

  function isLocalImage(node) {
    const url = node.currentSrc || node.src;
    const entry = pictureURLs.get(node);
    if (entry?.url === url) return entry.local;
    let local = false;
    try { local = new URL(url,location.href).origin === location.origin; } catch {}
    pictureURLs.set(node,{url,local});
    return local;
  }

  function paint(lens, box, targets, geometry) {
    const {sample,source,output,image,map,alpha,pad,canvas} = lens;
    const dx = canvas.width/box.width;
    const dy = canvas.height/box.height;
    const edge = pad/Math.min(dx,dy);
    sample.setTransform(1,0,0,1,0,0);
    sample.clearRect(0,0,source.width,source.height);
    sample.setTransform(dx,0,0,dy,pad-box.left*dx,pad-box.top*dy);
    for (const [node,rect] of geometry) {
      if (targets.some(target=>target.contains(node)) || rect.bottom<box.top-edge ||
        rect.top>box.bottom+edge || rect.right<box.left-edge || rect.left>box.right+edge) continue;
      if (node instanceof HTMLImageElement) {
        if(node.complete && node.naturalWidth && isLocalImage(node)) {
          sample.globalAlpha=.7;
          sample.drawImage(node,rect.left,rect.top,rect.width,rect.height);
        }
      } else if (node instanceof HTMLCanvasElement) {
        if(!node.width || !node.height) continue;
        sample.globalAlpha=.66;
        sample.drawImage(node,rect.left,rect.top,rect.width,rect.height);
      } else {
        sample.globalAlpha=.7;
        for (const {value,x,y,font,color} of readText(node,rect)) {
          if (y+rect.top<box.top-edge-6 || y+rect.top>box.bottom+edge+16) continue;
          sample.fillStyle=color;
          sample.font=font;
          sample.fillText(value,rect.left+x,rect.top+y);
        }
      }
    }
    const pixels = sample.getImageData(0,0,source.width,source.height).data;
    const out = image.data;
    for(let i=0;i<map.length;i++) {
      const s=map[i], d=i*4;
      out[d]=pixels[s];
      out[d+1]=pixels[s+1];
      out[d+2]=pixels[s+2];
      out[d+3]=pixels[s+3]*alpha[i];
    }
    output.putImageData(image,0,0);
  }

  function clear(node,lens) {
    lens.canvas.remove();
    delete node.dataset.portableLens;
    delete node.dataset.portableLensPosition;
    active.delete(node);
  }

  function render() {
    frame = 0;
    if (forcedColors.matches || document.hidden) {
      for (const [node,lens] of active) clear(node,lens);
      return;
    }
    if (sceneDirty) updateScene();
    const compact = innerWidth <= 760;
    const visible = [];
    const candidates = eligible.filter(node =>
      (!node.matches('input,select,textarea') && node === highlighted) || node.matches('[data-liquid-surface="rail"],[data-liquid-surface="floating"],.hero-actions .button,.portal-tile,.story-links .pill,.footer,.exhibit-caption,.skill-group,.studio-button,.exhibit-navigation button'));
    if (highlighted && eligible.includes(highlighted)) {
      candidates.splice(candidates.indexOf(highlighted),1);
      candidates.unshift(highlighted);
    }
    const header = candidates.find(node => node.matches('.site-nav,.portfolio-bar'));
    if (header) {
      candidates.splice(candidates.indexOf(header),1);
      candidates.unshift(header);
    }
    for (const node of candidates) {
      if (visible.length === (compact ? 2 : 3)) break;
      if (visible.some(([target])=>target.contains(node)||node.contains(target))) continue;
      const b = node.getBoundingClientRect();
      if(b.width>=28&&b.height>=22&&b.width*b.height<130000&&b.bottom>0&&b.top<innerHeight)visible.push([node,b]);
    }
    const targets = visible.map(([node])=>node);
    for (const [node,lens] of active) if(!targets.includes(node)) clear(node,lens);
    if(!visible.length) return;
    const upper=Math.min(...visible.map(([,rect])=>rect.top))-26;
    const lower=Math.max(...visible.map(([,rect])=>rect.bottom))+26;
    const geometry=[...nearby].map(node=>[node,node.getBoundingClientRect()])
      .filter(([,rect])=>rect.width&&rect.height&&rect.bottom>=upper&&rect.top<=lower).slice(0,80);
    for(const [node,box] of visible) {
      let lens=active.get(node);
      if (!lens) {
        lens=buildLens(node,box);
        if (!lens) continue;
        active.set(node,lens);
      }
      resizeLens(lens,box,node);
      paint(lens,box,targets,geometry);
    }
  }

  function queue() { if (!frame) frame=requestAnimationFrame(render); }
  const relayout=()=>{geometryVersion++;queue();};
  const media=()=>{sceneDirty=true;queue();};
  addEventListener('scroll',queue,{passive:true,capture:true});
  addEventListener('resize',relayout,{passive:true});
  document.addEventListener('load',relayout,true);
  document.addEventListener('visibilitychange',queue);
  function aim(event) {
    const node=event.target.closest?.(surfaces);
    if(node!==highlighted) {
      highlighted=node;
      queue();
    }
  }
  document.addEventListener('pointerover',aim,{passive:true});
  document.addEventListener('focusin',aim);
  forcedColors.addEventListener('change',queue);
  document.fonts?.ready.then(relayout);
  new MutationObserver(records=>{
    if (!records.some(({addedNodes,removedNodes})=>[...addedNodes,...removedNodes]
      .some(node=>node instanceof Element&&!node.classList.contains('portable-glass-backdrop')))) return;
    media();
  }).observe(document.body,{childList:true,subtree:true});
  new MutationObserver(relayout).observe(root,{attributes:true,attributeFilter:['data-theme']});
  queue();
}
