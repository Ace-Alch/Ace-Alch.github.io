export function mountEducation(section) {
  if (!section?.isConnected || section.querySelector('.education-drive')) return;
  const entries = [...section.querySelectorAll('.career-entry')];
  if (!entries.length) return;
  const block = document.createElement('div');
  block.className = 'education-drive';
  const frame = document.createElement('div');
  frame.className = 'education-view';
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  const paint = canvas.getContext('2d');
  if (!paint) return;
  const backdrop = document.createElement('canvas');
  const scenery = backdrop.getContext('2d');
  const hint = document.createElement('span');
  hint.className = 'education-hint';
  hint.textContent = 'Scroll to drive · Select a tree for details';
  frame.append(canvas, hint);
  block.append(frame);
  const dialog = document.createElement('dialog');
  dialog.id = 'education-degree-details';
  dialog.className = 'education-dialog';
  dialog.setAttribute('aria-labelledby', 'education-dialog-title');
  const close = document.createElement('button');
  close.type = 'button';
  close.textContent = '×';
  close.setAttribute('aria-label', 'Close education details');
  const heading = document.createElement('h3');
  heading.id = 'education-dialog-title';
  const info = document.createElement('p');
  const bullets = document.createElement('ul');
  dialog.append(close, heading, info, bullets);
  block.append(dialog);
  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => { if (event.target === dialog) {
    const bounds = dialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
  }});
  let previous;
  dialog.addEventListener('close', () => previous?.focus({preventScroll: true}));

  const stops = entries.slice().reverse().map((entry, index, list) => {
    const x = .27 + .46 * index / Math.max(1, list.length - 1);
    const wrapper = document.createElement('div');
    wrapper.className = 'education-stop';
    wrapper.style.setProperty('--tree-x', x * 100 + '%');
    const read = selector => entry.querySelector(selector)?.textContent.trim() ?? '';
    const name = read('.career-title strong');
    const school = read('.career-title .eyebrow');
    const date = read('.career-date');
    const cloud = document.createElement('div');
    cloud.className = 'education-cloud';
    cloud.setAttribute('aria-hidden', 'true');
    for (const [tag, value] of [['time', date], ['strong', name], ['span', school], ['small', read('.career-title small')]]) {
      const row = document.createElement(tag);
      row.textContent = value;
      cloud.append(row);
    }
    const tree = document.createElement('button');
    tree.type = 'button';
    tree.className = 'education-tree';
    tree.setAttribute('aria-label', name + ' at ' + school + ' (' + date + ')');
    tree.setAttribute('aria-haspopup', 'dialog');
    tree.setAttribute('aria-controls', dialog.id);
    tree.addEventListener('click', () => {
      previous = tree;
      heading.textContent = name;
      info.textContent = school + ' · ' + date;
      bullets.replaceChildren(...[...entry.querySelectorAll('.career-details li')].map(li => li.cloneNode(true)));
      dialog.showModal();
      close.focus();
    });
    wrapper.append(cloud, tree);
    frame.append(wrapper);
    return {x, wrapper};
  });
  section.append(block);

  const car = new Image();
  let silhouette;
  car.addEventListener('load', () => {
    const preview = document.createElement('canvas');
    const scale = 320 / car.naturalWidth;
    preview.width = 320;
    preview.height = Math.max(1, Math.round(car.naturalHeight * scale));
    const pixels = preview.getContext('2d', {willReadFrequently: true});
    pixels.drawImage(car, 0, 0, preview.width, preview.height);
    const alpha = pixels.getImageData(0, 0, preview.width, preview.height).data;
    let left = preview.width, top = preview.height, right = 0, bottom = 0;
    for (let y=0;y<preview.height;y++) for (let x=0;x<preview.width;x++) {
      if (alpha[(y*preview.width+x)*4+3]<35) continue;
      left=Math.min(left,x); right=Math.max(right,x);
      top=Math.min(top,y); bottom=Math.max(bottom,y);
    }
    const sx = car.naturalWidth/preview.width, sy = car.naturalHeight/preview.height;
    if (right>left && bottom>top) silhouette = [left*sx,top*sy,(right-left+1)*sx,(bottom-top+1)*sy];
    queue();
  });
  car.decoding = 'async';

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const preferences = document.documentElement;
  let still = false;
  let width = 0, height = 0, ratio = 1;
  let travel = 0, scene = 0, visible = false, last = 0, lastPuff = 0;
  let smoke = [];
  let trees = [];
  const clamp = value => Math.max(0, Math.min(1, value));
  const motion = () => {
    still = reduced.matches || preferences.dataset.motion === 'reduced';
    block.toggleAttribute('data-still', still);
    hint.textContent = still ? 'Select a tree for details' : 'Scroll to drive · Select a tree for details';
    queue();
  };
  function randomFrom(seed) {
    let n = seed;
    return () => {
      n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
      return n / 4294967296;
    };
  }
  function gradient(context, y, end, stops) {
    const fill = context.createLinearGradient(0, y, 0, end);
    stops.forEach(([at, color]) => fill.addColorStop(at, color));
    return fill;
  }
  function oval(context, x, y, rw, rh, color) {
    context.fillStyle = color;
    context.beginPath();
    context.ellipse(x, y, rw, rh, 0, 0, 2 * Math.PI);
    context.fill();
  }
  function base() {
    scenery.setTransform(ratio, 0, 0, ratio, 0, 0);
    const rnd = randomFrom(701);
    scenery.fillStyle = gradient(scenery, 0, height * .71, [[0,'#426477'],[.56,'#9fb5af'],[1,'#eed0a0']]);
    scenery.fillRect(0, 0, width, height);
    const sun = scenery.createRadialGradient(width*.84, height*.35, 2, width*.84, height*.35, width*.41);
    sun.addColorStop(0, '#fff3baad');
    sun.addColorStop(.24, '#ffe2ac63');
    sun.addColorStop(1, '#ffe2ac00');
    scenery.fillStyle = sun;
    scenery.fillRect(0,0,width,height*.75);
    for (let i=0; i<26; i++) {
      const x = rnd()*width, y = height*(.15 + rnd()*.27);
      oval(scenery,x,y,23+rnd()*width*.13,2+rnd()*8,'#fff6dc1c');
    }
    for (let layer=0; layer<4; layer++) {
      scenery.beginPath();
      for (let x=0; x<=width+12; x+=12) {
        const y = height*(.52+layer*.045) + (Math.sin(x*.012+layer*2.7)*.034 + Math.cos(x*.023)*.018)*height;
        if (!x) scenery.moveTo(x,y); else scenery.lineTo(x,y);
      }
      scenery.lineTo(width,height*.76); scenery.lineTo(0,height*.76); scenery.closePath();
      scenery.fillStyle=['#7b968c','#5b7d73','#416755','#345b46'][layer];
      scenery.fill();
    }
    scenery.fillStyle = gradient(scenery,height*.66,height,[[0,'#6d7950'],[.54,'#4e603d'],[1,'#202e27']]);
    scenery.fillRect(0,height*.685,width,height*.315);
    for (let i=0;i<2300;i++) {
      const y=height*(.682+rnd()*.318), hue=65+Math.round(rnd()*45);
      scenery.fillStyle='hsla('+hue+',24%,'+(23+rnd()*35)+'%,.37)';
      scenery.fillRect(rnd()*width,y,1+rnd()*2,1+rnd()*2.5);
    }
    scenery.fillStyle = '#bfaf8e';
    scenery.fillRect(0,height*.744,width,height*.179);
    scenery.fillStyle = gradient(scenery,height*.75,height*.915,[[0,'#626767'],[.21,'#454e52'],[1,'#292f34']]);
    scenery.fillRect(0,height*.752,width,height*.164);
    for (let i=0;i<2350;i++) {
      scenery.fillStyle = i%2 ? '#f5efdf1e' : '#12171c45';
      scenery.fillRect(rnd()*width,height*(.754+rnd()*.160),.4+rnd()*2,.4+rnd());
    }
    scenery.fillStyle = '#dfd6b1a8';
    scenery.fillRect(0,height*.760,width,1);
    scenery.fillRect(0,height*.903,width,1);
    scenery.fillStyle = '#f2e7c991';
    const spacing = Math.max(42,width/14);
    for (let x=-spacing*.3;x<width;x+=spacing) scenery.fillRect(x,height*.830,spacing*.52,2);
  }

  function treeTexture(context, size, index) {
    const rng = randomFrom(index ? 8214 : 4614);
    context.save();
    context.translate(size*.53,size);
    context.scale(size,size);
    oval(context,.07,-.005,.34,.044,'#152c2260');
    const bark = context.createLinearGradient(-.07,0,.07,0);
    bark.addColorStop(0,'#1c2b21'); bark.addColorStop(.52,'#53463a'); bark.addColorStop(1,'#a38953');
    context.fillStyle = bark;
    context.beginPath();
    context.moveTo(-.07,0); context.bezierCurveTo(-.014,-.24,-.02,-.48,-.054,-.67);
    context.lineTo(.013,-.67); context.bezierCurveTo(.029,-.49,.018,-.22,.058,0);
    context.fill();
    for(let i=0;i<19;i++) {
      const side = i%2 ? 1 : -1;
      const y = -.29-i*.020;
      context.strokeStyle= i%3 ? '#514b36' : '#9d8755';
      context.lineWidth=.024-i*.0007;
      context.beginPath();
      context.moveTo(0,y);
      context.quadraticCurveTo(side*.10,y-.035,side*(.14+rng()*.23),y-.12-rng()*.18);
      context.stroke();
    }
    const colors = index ? ['#263e31','#36553a','#4d6940','#667f4d','#7d9253','#9ba361'] : ['#283e31','#3e593a','#506940','#687a3f','#87944c','#a0a762'];
    for(let i=0;i<460;i++) {
      const angle=rng()*Math.PI*2, extent=Math.sqrt(rng());
      const px=Math.cos(angle)*extent*.46, py=-.68+Math.sin(angle)*extent*.31;
      const color=colors[Math.min(5,Math.floor(rng()*4 + (px>0?1:0) + (py<-.7?.8:0)))];
      oval(context,px,py,.012+rng()*.039,.009+rng()*.030,color);
    }
    context.restore();
  }

  function layout() {
    const box = frame.getBoundingClientRect();
    width=box.width; height=box.height; ratio=Math.min(2,devicePixelRatio||1);
    if (!width || !height) return;
    canvas.width=backdrop.width=Math.round(width*ratio);
    canvas.height=backdrop.height=Math.round(height*ratio);
    base();
    trees=stops.map((_,index)=>{
      const size=Math.min(height*.32,width*.35)*(index ? 1.05 : 1);
      const sprite=document.createElement('canvas');
      sprite.width=Math.ceil(size*1.14*ratio); sprite.height=Math.ceil(size*1.06*ratio);
      const context=sprite.getContext('2d');
      context.scale(ratio,ratio);
      treeTexture(context,size,index);
      return {sprite,size};
    });
    paint.setTransform(ratio,0,0,ratio,0,0);
    paint.drawImage(backdrop,0,0,width,height);
    queue();
  }
  function queue() { if (visible && !scene) scene = requestAnimationFrame(draw); }
  function draw(now) {
    scene = 0;
    if (!width || !height) return;
    const host=block.getBoundingClientRect(), panel=frame.getBoundingClientRect();
    const target = still ? .79 : clamp((panel.top-host.top)/Math.max(1,host.height-panel.height));
    const gap = target-travel;
    const dt = last ? Math.min(40,now-last) : 16;
    last = now;
    travel = still ? target : Math.abs(gap)<.001 ? target : travel + gap * (1-Math.exp(-dt/105));
    const rolling = !still && Math.abs(gap)>.002;
    const speed = Math.min(1,Math.abs(gap)*9);
    const x = width*(.10+travel*.81);
    const carWidth = Math.min(width*.29, Math.max(108,width*.20));
    const ground = height*.880;
    paint.setTransform(ratio,0,0,ratio,0,0);
    paint.drawImage(backdrop,0,0,width,height);
    stops.forEach(({x:at,wrapper},index) => {
      const distance = x/width-at;
      const growth = still ? 1 : .095+.905*clamp((distance+.18)/.16);
      const tree = trees[index];
      const scaleY=.72+growth*.28;
      paint.globalAlpha=growth;
      paint.drawImage(tree.sprite,at*width-tree.size*.53,height*.744-tree.size*scaleY,tree.size*1.14,tree.size*1.06*scaleY);
      paint.globalAlpha=1;
      wrapper.toggleAttribute('data-arrived',still || distance>=-.012);
    });
    if (rolling && now-lastPuff>47) {
      smoke.push({x:x-carWidth*.44,y:ground-9,born:now});
      lastPuff=now;
    }
    smoke=smoke.filter(p=>now-p.born<830);
    for (const p of smoke) {
      const age = (now-p.born)/830;
      const px=p.x-age*34, py=p.y-age*14;
      const r=4+age*18;
      const puff=paint.createRadialGradient(px,py,0,px,py,r);
      puff.addColorStop(0,'rgba(226,223,203,'+((1-age)*.26)+')');
      puff.addColorStop(1,'rgba(222,224,216,0)');
      oval(paint,px,py,r,r*.75,puff);
    }
    oval(paint,x,ground+1,carWidth*.43,Math.max(4,carWidth*.036),'#12181eb5');
    const phase=x*.48;
    const bounce=rolling ? Math.sin(phase)*(1.2+speed*2)+Math.sin(phase*2.1)*.52 : 0;
    if (car.complete && car.naturalWidth) {
      const crop = silhouette ?? [0,0,car.naturalWidth,car.naturalHeight];
      const carHeight=carWidth*crop[3]/crop[2];
      paint.save();
      paint.translate(x,ground+bounce);
      paint.rotate(rolling ? (Math.sin(phase*.71)*.015+Math.sin(phase*1.6)*.005)*speed : 0);
      paint.drawImage(car,...crop,-carWidth/2,-carHeight,carWidth,carHeight);
      paint.restore();
    }
    if (rolling || smoke.length) queue();
  }
  const resizeObserver=new ResizeObserver(layout);
  resizeObserver.observe(frame);
  const visibilityObserver=new IntersectionObserver(([entry]) => { visible=entry.isIntersecting; if (visible) {
    if (!car.getAttribute('src')) car.src = '/assets/education-car.png';
    queue();
  } }, {rootMargin:'160px 0px'});
  visibilityObserver.observe(block);
  const onScroll=() => queue();
  addEventListener('scroll',onScroll,{passive:true});
  reduced.addEventListener('change',motion);
  const motionObserver=new MutationObserver(motion);
  motionObserver.observe(preferences,{attributes:true,attributeFilter:['data-motion']});
  motion();
  if (location.hash === '#education' && scrollY < 12 && section.getBoundingClientRect().top > innerHeight * .65) {
    section.scrollIntoView({behavior:'instant',block:'start'});
  }
  return () => {
    visible=false;
    cancelAnimationFrame(scene);
    resizeObserver.disconnect();
    visibilityObserver.disconnect();
    motionObserver.disconnect();
    removeEventListener('scroll',onScroll);
    reduced.removeEventListener('change',motion);
    block.remove();
  };
}
