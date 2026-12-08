const root = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const appearance = document.querySelector('[data-appearance]');
const motion = document.querySelector('[data-motion-choice]');
const preferenceKey = 'mehdi-appearance';
function preferences() {
  try {
    const data = JSON.parse(localStorage.getItem(preferenceKey) || '{}');
    return data && typeof data === 'object' ? data : {};
  } catch { return {}; }
}
function applyPreferences(saved) {
  root.dataset.theme = saved.theme === 'light' ? 'light' : 'dark';
  root.dataset.studioMotion = saved.quiet || reduced.matches ? 'reduced' : 'full';
  if (appearance) appearance.value = root.dataset.theme;
  if (motion) motion.checked = saved.quiet === true;
}
applyPreferences(preferences());
function saveAppearance() {
  const values = {...preferences(),version:3,theme:appearance?.value ?? root.dataset.theme,quiet:motion?.checked ?? false};
  applyPreferences(values);
  try { localStorage.setItem(preferenceKey,JSON.stringify(values)); } catch {}
}
appearance?.addEventListener('change',saveAppearance);
motion?.addEventListener('change',saveAppearance);
reduced.addEventListener('change',()=>applyPreferences(preferences()));
addEventListener('storage',event=>{ if(event.key===preferenceKey)applyPreferences(preferences()); });

const header = document.querySelector('.studio-header');
if(header) {
  const popups=[...header.querySelectorAll('details')];
  for(const popup of popups) {
    popup.addEventListener('toggle',()=>{ if(popup.open) for(const other of popups) if(other!==popup)other.open=false; });
    popup.addEventListener('keydown',event=>{
      if(event.key==='Escape' && popup.open) { popup.open=false; popup.querySelector('summary').focus(); }
    });
    popup.addEventListener('click',event=>{if(event.target.closest('a'))popup.open=false;});
  }
  document.addEventListener('pointerdown',event=>{for(const popup of popups)if(!popup.contains(event.target))popup.open=false;},{passive:true});
}

const stage=document.querySelector('.hero-device');
if(stage) {
  const shape=stage.querySelector('.hero-cube');
  const spin=stage.querySelector('button');
  let turn=-31;
  let pending=0;
  let point;
  stage.addEventListener('pointermove',event=>{
    if(event.pointerType==='touch'||root.dataset.studioMotion==='reduced')return;
    point=[event.clientX,event.clientY];
    if(pending)return;
    pending=requestAnimationFrame(()=>{
      pending=0;
      const box=stage.getBoundingClientRect();
      shape.style.setProperty('--cube-x',(-19-(point[1]-box.top-box.height/2)*.24)+'deg');
      shape.style.setProperty('--cube-y',(turn+(point[0]-box.left-box.width/2)*.38)+'deg');
    });
  },{passive:true});
  stage.addEventListener('pointerleave',()=>{
    cancelAnimationFrame(pending);
    pending=0;
    shape.style.removeProperty('--cube-x');
    shape.style.setProperty('--cube-y',turn+'deg');
  });
  spin.hidden=false;
  spin.addEventListener('click',()=>{
    turn+=45;
    shape.style.setProperty('--cube-y',turn+'deg');
  });
}

const shelf=document.querySelector('.shelf');
if(shelf) {
  const controls=document.querySelector('.archive-controls');
  const query=controls.querySelector('input');
  const category=controls.querySelector('[data-category]');
  const format=controls.querySelector('[data-format]');
  const status=document.querySelector('.archive-count');
  const prev=document.querySelector('[data-shelf-prev]');
  const next=document.querySelector('[data-shelf-next]');
  const all=[...shelf.children];
  let visible=all;
  let frame=0;
  function paint() {
    frame=0;
    if(!visible.length){prev.disabled=true;next.disabled=true;return;}
    const current=shelf.scrollLeft;
    const origin=visible[0].offsetLeft;
    let active=0;
    for(let i=1;i<visible.length;i++){
      if (Math.abs(visible[i].offsetLeft-origin-current)<Math.abs(visible[active].offsetLeft-origin-current)) active=i;
    }
    const center=Math.min(visible.length-1,active+(shelf.clientWidth>900?1:0));
    visible.forEach((card,i)=>{
      const slot=String(Math.max(-3,Math.min(3,i-center)));
      if(card.dataset.slot!==slot)card.dataset.slot=slot;
    });
    prev.disabled=current<2;
    next.disabled=current+shelf.clientWidth>=shelf.scrollWidth-3;
  }
  function queue(){if(!frame)frame=requestAnimationFrame(paint);}
  function move(direction){
    if (!visible.length)return;
    const width=visible[0].offsetWidth;
    shelf.scrollBy({left:direction*(width+16),behavior:root.dataset.studioMotion==='reduced'?'instant':'smooth'});
  }
  function filter(){
    const term=query.value.trim().toLocaleLowerCase();
    visible=all.filter(card=>{
      const match=(!category.value||card.dataset.category===category.value)&&
        (!format.value||card.dataset.format===format.value)&&
        (!term||card.textContent.toLocaleLowerCase().includes(term));
      card.hidden=!match;
      return match;
    });
    status.textContent=visible.length ? visible.length+' '+(visible.length===1?'project':'projects') : 'No projects match these filters.';
    shelf.scrollLeft=0;
    queue();
  }
  controls.hidden=false;
  document.querySelector('.shelf-nav').hidden=false;
  shelf.dataset.enhanced='';
  shelf.addEventListener('scroll',queue,{passive:true});
  shelf.addEventListener('keydown',event=>{
    if(event.target!==shelf || !['ArrowLeft','ArrowRight'].includes(event.key))return;
    event.preventDefault();move(event.key==='ArrowRight'?1:-1);
  });
  query.addEventListener('input',filter);
  category.addEventListener('change',filter);
  format.addEventListener('change',filter);
  controls.addEventListener('submit',event=>event.preventDefault());
  controls.addEventListener('reset',()=>queueMicrotask(filter));
  prev.addEventListener('click',()=>move(-1));
  next.addEventListener('click',()=>move(1));
  new ResizeObserver(queue).observe(shelf);
  filter();
}

const gallery=document.querySelector('.certificate-gallery');
const dialog=document.querySelector('.studio-print');
if(gallery && dialog?.showModal) {
  const items=[...gallery.querySelectorAll('.certificate-exhibit')];
  const controls=document.querySelector('.ring-nav');
  const print=dialog.querySelector('img');
  const title=dialog.querySelector('h2');
  const caption=dialog.querySelector('p');
  const count=controls.querySelector('output');
  const layout=controls.querySelector('[data-ring-layout]');
  let index=0;
  let list=false;
  let start;
  let dragTime=-Infinity;
  let lastFocus;
  const wrap=i=>(i+items.length)%items.length;
  function position(){
    gallery.toggleAttribute('data-ring',!list);
    items.forEach((item,i)=>{
      let slot=wrap(i-index);
      if(slot>Math.floor(items.length/2))slot-=items.length;
      item.dataset.slot=slot;
      item.hidden=!list&&Math.abs(slot)>2;
      item.style.zIndex=list?'':String(10-Math.abs(slot));
    });
    count.textContent=(index+1)+' / '+items.length;
    layout.textContent=list?'Ring view':'List view';
  }
  function rotate(amount){index=wrap(index+amount);position();}
  controls.hidden=false;
  items.forEach((item,i)=>{
    const card=item.querySelector('a');
    item.classList.add('ring-item');
    card.setAttribute('aria-haspopup','dialog');
    card.addEventListener('click',event=>{
      if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
      event.preventDefault();
      if(performance.now()-dragTime<320)return;
      const img=card.querySelector('img');
      print.src=img.getAttribute('src');print.alt=img.alt;
      title.textContent=item.querySelector('h2').textContent;
      caption.textContent=[...item.querySelectorAll('.certificate-caption p,.certificate-caption span')].map(e=>e.textContent.trim()).filter(Boolean).join(' · ');
      lastFocus=card;
      dialog.showModal();
    });
    card.addEventListener('keydown',event=>{
      if(list||!['ArrowLeft','ArrowRight'].includes(event.key))return;
      event.preventDefault();rotate(event.key==='ArrowRight'?1:-1);items[index].querySelector('a').focus({preventScroll:true});
    });
  });
  controls.querySelector('[data-ring-prev]').addEventListener('click',()=>rotate(-1));
  controls.querySelector('[data-ring-next]').addEventListener('click',()=>rotate(1));
  layout.addEventListener('click',()=>{list=!list;position();});
  gallery.addEventListener('pointerdown',event=>{if(event.isPrimary&&!list)start=event.clientX;});
  addEventListener('pointerup',event=>{
    if(start===undefined)return;
    const dx=event.clientX-start;
    start=undefined;
    if(Math.abs(dx)>26){dragTime=performance.now();rotate(dx<0?1:-1);}
  });
  addEventListener('pointercancel',()=>{start=undefined;});
  dialog.addEventListener('click',event=>{if(event.target===dialog){const b=dialog.getBoundingClientRect();if(event.clientX<b.left||event.clientX>b.right||event.clientY<b.top||event.clientY>b.bottom)dialog.close();}});
  dialog.addEventListener('close',()=>lastFocus?.focus());
  position();
}

const education=document.querySelector('#education');
if(education) {
  const observer=new IntersectionObserver(([entry])=>{
    if(!entry.isIntersecting)return;
    observer.disconnect();
    root.dataset.motion=root.dataset.studioMotion==='reduced'?'reduced':'auto';
    import('/assets/education-route-94420c57d192.mjs').then(module=>module.mountEducation(education)).catch(()=>{});
  },{rootMargin:'180px'});
  observer.observe(education);
  new MutationObserver(()=>{root.dataset.motion=root.dataset.studioMotion==='reduced'?'reduced':'auto';})
    .observe(root,{attributes:true,attributeFilter:['data-studio-motion']});
}
document.querySelector('[data-print]')?.addEventListener('click',()=>print());
