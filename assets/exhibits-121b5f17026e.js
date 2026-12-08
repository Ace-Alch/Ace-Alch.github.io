const root = document.documentElement;
const clamp = (number, low, high) => Math.max(low, Math.min(high, number));
const ease = n => n * n * (3 - 2 * n);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const isQuiet = () => reduced.matches || root.dataset.motion === 'reduced' || root.classList.contains('motion-off');

function make(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

export function mountExhibit(shell, gallery, projects) {
  const archive = projects ? shell.closest('.exhibit-projects') : null;
  const sourceCard = projects ? '.shelf-item' : '.certificate-exhibit';
  const titleSelector = projects ? 'h3' : 'h2';
  const cards = [...gallery.querySelectorAll(sourceCard)].map(card => {
    const link = card.querySelector(projects ? '.shelf-cover' : '.certificate-card');
    const art = link.querySelector('img');
    return {card, link, art, title:card.querySelector(titleSelector).textContent.trim(), search:card.textContent.toLocaleLowerCase()};
  });
  const pin = make('div','exhibit-pin');
  const stage = make('div','exhibit-stage');
  stage.tabIndex = 0;
  stage.setAttribute('aria-label',projects?'Project shelf. Scroll the page or use the arrow keys to browse.':'Certificate ring. Scroll the page or use the arrow keys to browse.');
  stage.dataset.exhibit = projects ? 'projects' : 'certificates';
  const rail = make('div','exhibit-rail');
  rail.setAttribute('aria-hidden','true');
  const caption = make('div','exhibit-caption');
  const copy = make('div','exhibit-copy');
  const links = make('div','exhibit-actions');
  caption.append(copy,links);
  const nav = make('div','exhibit-navigation');
  const previous = make('button','studio-round','←');
  const next = make('button','studio-round','→');
  previous.type = next.type = 'button';
  previous.setAttribute('aria-label',projects?'Previous project':'Previous certificate');
  next.setAttribute('aria-label',projects?'Next project':'Next certificate');
  const indexLabel = make('span','exhibit-index');
  const cue = make('span','exhibit-cue','Scroll the page to browse');
  nav.append(previous,indexLabel,next,cue);
  nav.hidden = true;
  const panels = cards.map(({title,art},i)=>{
    const panel = make('div','exhibit-object');
    const edge = make('div','exhibit-spine');
    edge.textContent = title;
    const figure = make('button','exhibit-face');
    figure.type='button';
    figure.setAttribute('aria-label','Open '+title);
    const image=art.cloneNode(false);
    image.loading='lazy';
    image.decoding='async';
    if(projects) {
      figure.style.setProperty('--banner-ratio', String(Number(art.getAttribute('width')) / Number(art.getAttribute('height'))));
    }
    figure.append(image);
    panel.append(edge,figure);
    panel.style.setProperty('--binding', ['#25478c','#354a54','#8f533a','#284953','#6e4458'][i%5]);
    return {panel,figure};
  });
  stage.append(rail,...panels.map(item=>item.panel));
  const noResults = make('p','exhibit-empty','No projects match these filters.');
  noResults.hidden = true;
  shell.classList.add('exhibit-track');
  shell.insertBefore(pin,shell.firstChild);
  for (const child of [...shell.children]) {
    if (child===pin||child.tagName==='DIALOG') continue;
    pin.append(child);
  }
  pin.insertBefore(nav,gallery);
  pin.insertBefore(stage,gallery);
  pin.insertBefore(noResults,gallery);
  pin.insertBefore(caption,gallery);
  const dialog=make('dialog','exhibit-sheet');
  dialog.dataset.exhibitSheet = projects ? 'project' : 'certificate';
  const close=make('button','studio-round exhibit-close','×');
  close.type='button';
  close.setAttribute('aria-label',projects?'Close project details':'Close certificate');
  const sheetArtwork=make('div','exhibit-sheet-artwork');
  const sheetFrame=make('figure','exhibit-sheet-frame');
  if(!projects) {
    const glitter=make('div','exhibit-glitter');
    glitter.setAttribute('aria-hidden','true');
    const dust=document.createDocumentFragment();
    for(let i=0;i<52;i++){
      const mote=make('i','exhibit-mote');
      const side=i%4, along=6+(i*29%89), horizontal=side===0||side===2;
      mote.style.setProperty('--x',(horizontal?along:side===1?98:2)+'%');
      mote.style.setProperty('--y',(horizontal?side===0?2:98:along)+'%');
      mote.style.setProperty('--dx',(horizontal?(i*17%121)-60:side===1?85+i%40:-85-i%40)+'px');
      mote.style.setProperty('--dy',(horizontal?side===0?-68-i%65:64+i%44:(i*11%131)-80)+'px');
      mote.style.setProperty('--size',(i%13===0?4.5:1+(i*7%25)*.1)+'px');
      mote.style.setProperty('--delay',(.36+(i*13%67)*.012)+'s');
      dust.append(mote);
    }
    glitter.append(dust);
    sheetArtwork.append(glitter);
  }
  const sheetImage=make('img');
  const heading=make('h2','exhibit-sheet-title');
  heading.id='expanded-exhibit-title';
  const sheetCopy=make('div','exhibit-sheet-copy');
  dialog.setAttribute('aria-labelledby',heading.id);
  sheetFrame.append(sheetImage);
  sheetArtwork.append(sheetFrame);
  dialog.append(close,sheetArtwork,heading,sheetCopy);
  shell.append(dialog);
  close.addEventListener('click',()=>dialog.close());
  let opener;
  dialog.addEventListener('close',()=>opener?.focus({preventScroll:true}));

  let filtered=cards.map((_,i)=>i);
  let frame=0, step=1, active=0, width=0, height=0, lastActive=-1;
  let previousOffset=NaN;
  let pinTop=0;
  let activeMode=!isQuiet();
  const viewport=new ResizeObserver(()=>layout());
  viewport.observe(stage);
  function layout() {
    activeMode=!isQuiet();
    const available=Math.max(300,innerHeight);
    step=clamp(Math.round(available*.44),215,380);
    shell.classList.toggle('exhibit-animated',activeMode);
    archive?.classList.toggle('exhibit-archive-active',activeMode);
    stage.hidden=!activeMode||!filtered.length;
    caption.hidden=stage.hidden;
    nav.hidden=stage.hidden;
    gallery.hidden=activeMode;
    if(activeMode) shell.style.setProperty('--exhibit-distance',step*Math.max(0,filtered.length-1)+'px');
    else shell.style.removeProperty('--exhibit-distance');
    pinTop=parseFloat(getComputedStyle(pin).top)||0;
    width=stage.clientWidth;
    height=stage.clientHeight;
    previousOffset=NaN;
    queue();
  }

  function scrollToItem(n, instant=false) {
    if(!filtered.length)return;
    const top=shell.getBoundingClientRect().top+scrollY-pinTop;
    window.scrollTo({top:Math.max(0,top + clamp(n,0,filtered.length-1)*step),behavior:instant||isQuiet()?'instant':'smooth'});
  }
  previous.addEventListener('click',()=>scrollToItem(active-1));
  next.addEventListener('click',()=>scrollToItem(active+1));
  stage.addEventListener('keydown',e=>{
    if(e.target!==stage||!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
    e.preventDefault();
    scrollToItem(e.key==='Home'?0:e.key==='End'?filtered.length-1:active+(e.key==='ArrowRight'?1:-1));
  });

  function showDetails(id,button) {
    const {card,art,title}=cards[id];
    opener=button;
    heading.textContent=title;
    sheetImage.src=art.src;
    sheetImage.alt=art.alt||title;
    const original=card.querySelector(projects?'.shelf-content':'.certificate-caption').cloneNode(true);
    original.querySelector(titleSelector)?.remove();
    sheetCopy.replaceChildren(...original.childNodes);
    if(!projects)sheetCopy.append(make('p','exhibit-public-copy','Public copy · Private identifiers hidden'));
    const bounds=button.getBoundingClientRect();
    dialog.showModal();
    if(!isQuiet() && typeof dialog.animate==='function'){
      dialog.animate([{clipPath:'inset('+Math.max(0,bounds.top)+'px '+Math.max(0,innerWidth-bounds.right)+'px '+Math.max(0,innerHeight-bounds.bottom)+'px '+Math.max(0,bounds.left)+'px round 8px)'},{clipPath:'inset(0 round 0)'}],{duration:projects?680:580,easing:'cubic-bezier(.76,0,.18,1)'});
    }
  }

  panels.forEach(({figure,panel},id)=>{
    panel.addEventListener('click',()=>{
      const i=filtered.indexOf(id);
      if(i>=0&&i!==active)scrollToItem(i);
    });
    figure.addEventListener('click',e=>{
      if(filtered[active]!==id)return;
      e.stopPropagation();
      showDetails(id,figure);
    });
  });
  if(!projects) cards.forEach(({link},id)=>link.addEventListener('click',e=>{
    if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
    e.preventDefault();
    showDetails(id,link);
  }));

  function projectInfo(main) {
    const wrapper=make('div','exhibit-info');
    const button=make('button','studio-round exhibit-info-button','i');
    button.type='button';
    button.setAttribute('aria-label','Project summary');
    button.setAttribute('aria-controls','exhibit-project-summary');
    button.setAttribute('aria-expanded','false');
    const panel=make('div','exhibit-summary');
    panel.id='exhibit-project-summary';
    panel.hidden=true;
    for(const paragraph of main.querySelectorAll(':scope > p'))panel.append(paragraph);
    wrapper.append(button,panel);
    const setOpen=open=>{
      button.setAttribute('aria-expanded',String(open));
      panel.hidden=!open;
    };
    wrapper.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')setOpen(true);});
    wrapper.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse')setOpen(false);});
    button.addEventListener('click',e=>{if(e.pointerType!=='mouse')setOpen(panel.hidden);});
    wrapper.addEventListener('focusout',e=>{if(!wrapper.contains(e.relatedTarget))setOpen(false);});
    wrapper.addEventListener('keydown',e=>{if(e.key==='Escape')setOpen(false);});
    return wrapper;
  }

  function paintCaption(id) {
    if(lastActive===id)return;
    const direction=lastActive<id?1:-1;
    lastActive=id;
    const item=cards[id].card;
    const context=item.querySelector(projects?'.shelf-content':'.certificate-caption');
    const main=context.cloneNode(true);
    const actionSet=[];
    if(projects)actionSet.push(projectInfo(main));
    if(projects) main.querySelectorAll('.studio-button,.shelf-github').forEach(a=>{actionSet.push(a);a.remove();});
    copy.replaceChildren(...main.childNodes);
    links.replaceChildren(...actionSet);
    if(!isQuiet() && typeof copy.animate==='function')copy.animate([{transform:'translateY('+direction*9+'px)',opacity:.15},{transform:'translateY(0)',opacity:1}],{duration:270,easing:'cubic-bezier(.22,1,.36,1)'});
    nav.querySelector('.exhibit-index').textContent=String(active+1).padStart(2,'0')+' / '+String(filtered.length).padStart(2,'0');
    previous.disabled=!active;
    next.disabled=active===filtered.length-1;
  }

  // Integral of the Vasari shelf's perspective curve, in normalized arc units.
  const path = new Float32Array(257);
  for(let i=1;i<path.length;i++)path[i]=path[i-1]+1/128/(1+Math.pow((i-.5)/128,1.6));
  function projectPose(relative) {
    const face=ease(clamp(1-Math.abs(relative),0,1));
    const r=relative;
    const B=Math.abs(r)<1?(r+Math.sin(Math.PI*r)/Math.PI)/2:Math.sign(r)*.5;
    const units=r*.168+B*.66;
    const depth=1/(1+Math.pow(Math.abs(units),1.6));
    const index=Math.min(255,Math.abs(units)*128);
    const i=Math.floor(index);
    const arc=Math.sign(units)*(path[i]+(path[i+1]-path[i])*(index-i));
    const spread=width*.66;
    return {x:arc*spread,y:(1-depth)*height*.33,z:(depth-1)*width*.59,scale:depth,turn:Math.sign(r)*24*(1-face),face};
  }
  // Project a tilted ring into the scene. The front edge is low and close.
  function ringPose(relative,count) {
    const angle=relative*Math.PI*2/count;
    const radial=Math.sin(angle);
    const depth=Math.cos(angle);
    const front=(1+depth)*.5;
    const face=ease(clamp(1-Math.abs(relative),0,1));
    return {
      x:radial*width*.39,
      y:(depth*.22-.09)*height,
      z:(front-1)*Math.min(width*.62,height*1.35),
      scale:.51+.23*front+.26*face,
      turn:-radial*43,
      pitch:(1-front)*11,
      face,
      front
    };
  }
  function paint() {
    frame=0;
    if(!activeMode||!filtered.length||!width||!height)return;
    const y=shell.getBoundingClientRect().top-pinTop;
    const offset=clamp(-y/step,0,filtered.length-1);
    if(Math.abs(offset-previousOffset)<.0001)return;
    previousOffset=offset;
    active=Math.round(offset);
    const selected=filtered[active];
    paintCaption(selected);
    for(let i=0;i<filtered.length;i++){
      const id=filtered[i];
      let r=i-offset;
      if(!projects) r-=Math.round(r/filtered.length)*filtered.length;
      const {panel,figure}=panels[id];
      panel.hidden=projects&&Math.abs(r)>7;
      if(panel.hidden){
        panel.removeAttribute('data-front');
        figure.tabIndex=-1;
        continue;
      }
      const p=projects?projectPose(r):ringPose(r,filtered.length);
      const position='translate3d('+p.x.toFixed(2)+'px,'+p.y.toFixed(2)+'px,'+p.z.toFixed(2)+'px)';
      const yaw=' rotateY('+p.turn.toFixed(2)+'deg)';
      const pitch=projects?'':' rotateX('+p.pitch.toFixed(2)+'deg)';
      panel.style.transform=position+yaw+pitch+' scale('+p.scale.toFixed(4)+')';
      panel.style.zIndex=String(1000-Math.round(Math.abs(r)*80));
      panel.style.setProperty('--open',p.face.toFixed(4));
      panel.style.setProperty('--ring-light',projects?'1':String(.69+.31*p.front));
      figure.tabIndex=selected===id?0:-1;
      panel.toggleAttribute('data-front',selected===id);
      if(!projects)figure.setAttribute('aria-label',(selected===id?'Open ':'Select ')+cards[id].title);
    }
  }
  function queue(){if(!frame)frame=requestAnimationFrame(paint);}
  const controls=archive?.querySelector('.archive-controls');
  if(controls) {
    controls.hidden=false;
    const query=controls.querySelector('input');
    const category=controls.querySelector('[data-category]');
    const format=controls.querySelector('[data-format]');
    const status=controls.querySelector('.archive-count');
    function filter(){
      const shelfStart=shell.getBoundingClientRect().top;
      const atShelf=activeMode && shelfStart < pinTop+60 && pin.getBoundingClientRect().bottom > pinTop;
      const term=query.value.trim().toLocaleLowerCase();
      filtered=[];
      cards.forEach(({card,search},i)=>{
        const accepts=(!category.value||card.dataset.category===category.value)&&(!format.value||card.dataset.format===format.value)&&(!term||search.includes(term));
        card.hidden=!accepts;
        panels[i].panel.hidden=!accepts;
        if(accepts)filtered.push(i);
        else {
          panels[i].panel.removeAttribute('data-front');
          panels[i].figure.tabIndex=-1;
        }
      });
      status.textContent=filtered.length?(filtered.length+' '+(filtered.length===1?'project':'projects')):'No projects match these filters.';
      noResults.hidden=!!filtered.length;
      lastActive=-1;
      layout();
      if(atShelf && activeMode && filtered.length>0)scrollToItem(0,true);
    }
    controls.addEventListener('submit',e=>e.preventDefault());
    controls.addEventListener('reset',()=>queueMicrotask(filter));
    query.addEventListener('input',filter);
    category.addEventListener('change',filter);
    format.addEventListener('change',filter);
  }
  addEventListener('scroll',queue,{passive:true});
  addEventListener('resize',layout,{passive:true});
  reduced.addEventListener('change',layout);
  const motionObserver=new MutationObserver(layout);
  motionObserver.observe(root,{attributes:true,attributeFilter:['data-motion','class']});
  layout();
  return () => {
    viewport.disconnect();
    motionObserver.disconnect();
    cancelAnimationFrame(frame);
    removeEventListener('scroll',queue);
    removeEventListener('resize',layout);
    reduced.removeEventListener('change',layout);
  };
}

export function mountCertificates(main) {
  const original=main?.querySelector('.certificate-gallery');
  if(!original||main.querySelector('.certificate-scroll-exhibit'))return ()=>{};
  const host=make('div','certificate-scroll-exhibit');
  const cloned=original.cloneNode(true);
  for(const button of cloned.querySelectorAll('.certificate-card')) {
    const link=make('a','certificate-card');
    const art=button.querySelector('img');
    link.href=art.getAttribute('src');
    link.setAttribute('aria-label',button.getAttribute('aria-label'));
    link.append(...button.childNodes);
    button.replaceWith(link);
  }
  host.append(cloned);
  original.after(host);
  original.hidden=true;
  const disconnect=mountExhibit(host,cloned,false);
  return ()=>{
    disconnect();
    host.remove();
    original.hidden=false;
  };
}
