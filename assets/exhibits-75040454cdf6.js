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
  const cue = make('span','exhibit-cue',projects?'Scroll the page to browse':'Scroll to rotate');
  nav.append(previous,indexLabel,next,cue);
  const ticks=projects?make('span','project-shelf-ticks'):null;
  if(ticks) {
    ticks.setAttribute('aria-hidden','true');
    nav.append(ticks);
  }
  nav.hidden = true;
  const panels = cards.map(({title,art,link},i)=>{
    const panel = make('div','exhibit-object');
    const edge = make('div','exhibit-spine');
    edge.textContent = title;
    const figure = make(projects?'a':'button','exhibit-face');
    if(projects)figure.href=link.href;
    else figure.type='button';
    figure.tabIndex=-1;
    figure.setAttribute('aria-label',(projects?'Open ':'Select ')+title);
    const image=art.cloneNode(false);
    image.loading='lazy';
    image.decoding='async';
    if(projects) {
      figure.style.setProperty('--banner-ratio', String(Number(art.getAttribute('width')) / Number(art.getAttribute('height'))));
    }
    figure.append(image);
    panel.append(edge,figure);
    panel.style.setProperty('--binding', ['#25478c','#354a54','#8f533a','#284953','#6e4458'][i%5]);
    return {panel,figure,edge,opacity:-1};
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
  const orbitToggle=projects?null:make('button','exhibit-motion-toggle','Enable certificate orbit');
  if(orbitToggle) {
    orbitToggle.type='button';
    orbitToggle.hidden=true;
    pin.insertBefore(orbitToggle,gallery);
  }
  let showDetails;
  if(!projects) {
  const dialog=make('dialog','exhibit-sheet');
  dialog.dataset.exhibitSheet = 'certificate';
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

  showDetails=(id,button)=>{
    const {card,art,title}=cards[id];
    opener=button;
    heading.textContent=title;
    sheetImage.src=art.src;
    sheetImage.alt=art.alt||title;
    const original=card.querySelector(projects?'.shelf-content':'.certificate-caption').cloneNode(true);
    original.querySelector(titleSelector)?.remove();
    sheetCopy.replaceChildren(...original.childNodes);
    if(!projects)sheetCopy.append(make('p','exhibit-public-copy','Public copy · Private identifiers hidden'));
    dialog.showModal();
    if(!isQuiet())dialog.animate?.([{opacity:0,transform:'translateY(12px) scale(.97)'},{opacity:1,transform:'none'}],{duration:280,easing:'ease-out'});
  };
  }

  let filtered=cards.map((_,i)=>i);
  let frame=0, step=1, active=0, width=0, height=0, lastActive=-1, frontId=-1;
  let previousOffset=NaN;
  let stop=-1, position=0, startPosition=0, changeTime=0;
  let pinTop=0, origin=0;
  let activeMode=!isQuiet(), inView=false, geometryDirty=true;
  let orbitRequested=false, entryOwed=!projects, entryStart;

  const visibility=new IntersectionObserver(([entry])=>{
    inView=entry.isIntersecting;
    if(inView)invalidate();
    else entryStart=undefined;
  },{rootMargin:'96px 0px'});
  visibility.observe(pin);
  const intro=projects?null:new IntersectionObserver(([entry])=>{
    if(!entry.isIntersecting||entry.intersectionRatio<.2||!activeMode||document.hidden)return;
    intro.disconnect();
    inView=true;
    if(geometryDirty)measure();
    if(entryOwed&&!isQuiet()&&scrollY<origin+step*.5)entryStart=performance.now();
    entryOwed=false;
    queue();
  },{threshold:.2});
  intro?.observe(stage);
  const viewport=new ResizeObserver(invalidate);
  viewport.observe(stage);
  const main=shell.closest('main');
  if(main)viewport.observe(main);

  function measure() {
    geometryDirty=false;
    pinTop=parseFloat(getComputedStyle(pin).top)||0;
    origin=shell.getBoundingClientRect().top+scrollY-pinTop-(projects?0:Math.min(96,step*.42));
    width=stage.clientWidth;
    height=stage.clientHeight;
    previousOffset=NaN;
  }
  function invalidate() {
    geometryDirty=true;
    queue();
  }
  function layout() {
    activeMode=!isQuiet()||orbitRequested;
    if(!activeMode)entryStart=undefined;
    const available=Math.max(300,innerHeight);
    step=projects?clamp(Math.round(available*.44),215,380):clamp(Math.round(available*.28),165,240);
    shell.classList.toggle('exhibit-animated',activeMode);
    archive?.classList.toggle('exhibit-archive-active',activeMode);
    stage.hidden=!activeMode||!filtered.length;
    caption.hidden=stage.hidden;
    nav.hidden=stage.hidden;
    gallery.hidden=activeMode;
    if(orbitToggle)orbitToggle.hidden=activeMode;
    if(activeMode) shell.style.setProperty('--exhibit-distance',step*Math.max(0,filtered.length-1)+'px');
    else shell.style.removeProperty('--exhibit-distance');
    invalidate();
  }

  function scrollToItem(n, instant=false) {
    if(!filtered.length)return;
    if(geometryDirty)measure();
    window.scrollTo({top:Math.max(0,origin+clamp(n,0,filtered.length-1)*step),behavior:instant||isQuiet()?'instant':'smooth'});
  }
  orbitToggle?.addEventListener('click',()=>{
    orbitRequested=true;
    entryOwed=false;
    inView=true;
    layout();
    stage.focus({preventScroll:true});
  });
  previous.addEventListener('click',()=>scrollToItem(active-1));
  next.addEventListener('click',()=>scrollToItem(active+1));
  stage.addEventListener('keydown',e=>{
    if(e.target!==stage||!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
    e.preventDefault();
    scrollToItem(e.key==='Home'?0:e.key==='End'?filtered.length-1:active+(e.key==='ArrowRight'?1:-1));
  });

  panels.forEach(({figure,panel},id)=>{
    panel.addEventListener('click',()=>{
      const i=filtered.indexOf(id);
      if(i>=0&&i!==active)scrollToItem(i);
    });
    figure.addEventListener('click',e=>{
      if(filtered[active]!==id) { if(projects)e.preventDefault(); return; }
      e.stopPropagation();
      if(!projects)showDetails(id,figure);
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

  const certificateCaption=projects?null:{
    title:make('h2'),
    issuer:make('p'),
    date:make('span')
  };
  if(certificateCaption)copy.append(certificateCaption.title,certificateCaption.issuer,certificateCaption.date);
  let captionAnimation;
  function paintCaption(id) {
    if(lastActive===id)return;
    const direction=lastActive<id?1:-1;
    lastActive=id;
    const {card,title}=cards[id];
    if(projects) {
      const content=card.querySelector('.shelf-content').cloneNode(true);
      const actionSet=[projectInfo(content),...content.querySelectorAll('.studio-button,.shelf-github')];
      actionSet.slice(1).forEach(link=>link.remove());
      copy.replaceChildren(...content.childNodes);
      links.replaceChildren(...actionSet);
    } else {
      const content=card.querySelector('.certificate-caption');
      certificateCaption.title.textContent=title;
      certificateCaption.issuer.textContent=content.querySelector('p')?.textContent??'';
      certificateCaption.date.textContent=content.lastElementChild.textContent;
    }
    captionAnimation?.cancel();
    if(typeof copy.animate==='function')captionAnimation=copy.animate([{transform:'translateY('+direction*9+'px)',opacity:.15},{transform:'translateY(0)',opacity:1}],{duration:270,easing:'cubic-bezier(.22,1,.36,1)'});
    indexLabel.textContent=String(active+1).padStart(2,'0')+' / '+String(filtered.length).padStart(2,'0');
    if(ticks) {
      if(ticks.childElementCount!==filtered.length) {
        ticks.replaceChildren(...filtered.map(()=>make('i')));
      }
      ticks.querySelector('[data-current]')?.removeAttribute('data-current');
      ticks.children[active].setAttribute('data-current','');
    }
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
  function setFront(id, isFront) {
    if(id<0)return;
    const {panel,figure}=panels[id];
    panel.toggleAttribute('data-front',isFront);
    figure.tabIndex=isFront?0:-1;
    if(!projects)figure.setAttribute('aria-label',(isFront?'Open ':'Select ')+cards[id].title);
  }

  function distance(index,offset,count) {
    const delta=index-offset;
    return projects?delta:delta-Math.round(delta/count)*count;
  }

  // Advance past 62% of a step. Reversing past 38% returns to the previous stop.
  function projectStop(offset, now) {
    if(stop<0) {
      stop=position=startPosition=Math.round(offset);
      changeTime=now;
      return position;
    }
    const next=offset>stop+.62?Math.floor(offset+.38):
      offset<stop-.62?Math.ceil(offset-.38):stop;
    if(next!==stop) {
      startPosition=position;
      changeTime=now;
      stop=next;
    }
    const progress=clamp((now-changeTime)/195,0,1);
    position=progress===1?stop:startPosition+(stop-startPosition)*ease(progress);
    if(position!==stop)queue();
    return position;
  }

  function paint(now) {
    frame=0;
    if(!inView||!activeMode||document.hidden||!filtered.length)return;
    if(geometryDirty)measure();
    if(!width||!height)return;
    const count=filtered.length;
    const offset=clamp((scrollY-origin)/step,0,count-1);
    let visualOffset=projects?projectStop(offset,now):offset;
    if(entryStart!==undefined) {
      const phase=clamp((now-entryStart)/1350,0,1);
      const influence=1-clamp(offset/.72,0,1);
      visualOffset-=.76*Math.sin(Math.PI*ease(phase))*influence;
      if(phase<1&&influence>0)queue();
      else entryStart=undefined;
    }
    const index=projects?stop:Math.round(offset);
    if(visualOffset===previousOffset&&index===active)return;
    previousOffset=visualOffset;
    active=index;
    const selected=filtered[active];
    if(selected!==frontId) {
      setFront(frontId,false);
      setFront(selected,true);
      frontId=selected;
    }
    // Depth order changes only when the scroll crosses a half-step.
    const layerOffset=(Math.floor(visualOffset*2)+.5)*.5;
    for(let i=0;i<count;i++){
      const r=distance(i,visualOffset,count);
      const item=panels[filtered[i]];
      const {panel,figure,edge}=item;
      const hidden=projects&&Math.abs(r)>7;
      if(panel.hidden!==hidden)panel.hidden=hidden;
      if(hidden)continue;
      const pose=projects?projectPose(r):ringPose(r,count);
      const position='translate3d('+pose.x.toFixed(2)+'px,'+pose.y.toFixed(2)+'px,'+pose.z.toFixed(2)+'px)';
      const yaw=' rotateY('+pose.turn.toFixed(2)+'deg)';
      const pitch=projects?'':' rotateX('+pose.pitch.toFixed(2)+'deg)';
      panel.style.transform=position+yaw+pitch+' scale('+pose.scale.toFixed(4)+')';
      const order=String(100-Math.round(Math.abs(distance(i,layerOffset,count))*4));
      if(panel.style.zIndex!==order)panel.style.zIndex=order;
      const opacity=Math.round(1000*(projects?pose.face:.69+.31*pose.front))/1000;
      if(item.opacity!==opacity) {
        item.opacity=opacity;
        figure.style.opacity=opacity;
        if(projects)edge.style.opacity=1-opacity;
      }
    }
    paintCaption(selected);
  }
  function queue(){
    if(inView&&activeMode&&!document.hidden&&!frame)frame=requestAnimationFrame(paint);
  }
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
        else if(i===frontId) {
          setFront(frontId,false);
          frontId=-1;
        }
      });
      status.textContent=filtered.length?(filtered.length+' '+(filtered.length===1?'project':'projects')):'No projects match these filters.';
      noResults.hidden=!!filtered.length;
      lastActive=-1;
      stop=-1;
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
  document.addEventListener('visibilitychange',invalidate);
  reduced.addEventListener('change',layout);
  const motionObserver=new MutationObserver(layout);
  motionObserver.observe(root,{attributes:true,attributeFilter:['data-motion','class']});
  layout();
  return () => {
    viewport.disconnect();
    visibility.disconnect();
    intro?.disconnect();
    motionObserver.disconnect();
    cancelAnimationFrame(frame);
    captionAnimation?.cancel();
    removeEventListener('scroll',queue);
    removeEventListener('resize',layout);
    document.removeEventListener('visibilitychange',invalidate);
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
