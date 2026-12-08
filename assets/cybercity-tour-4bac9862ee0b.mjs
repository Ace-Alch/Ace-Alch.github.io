const track=document.querySelector('[data-city-track]');
if(track) {
  track.dataset.enhanced='';
  const scene=track.querySelector('.city-scene');
  const video=scene.querySelector('video');
  const steps=[...scene.querySelectorAll('.city-steps li')];
  const loader=scene.querySelector('.city-loading');
  const root=document.documentElement;
  const narrow=matchMedia('(max-width:900px)');
  const clamp=value=>Math.min(1,Math.max(0,value));
  const ease=value=>value<.5?2*value*value:1-(-2*value+2)**2/2;
  let queued=0, progress=0, wanted=0, activeIndex=-1, loaded=false, manual=false;
  const connection=navigator.connection;
  const hideLoader=()=>{loader.hidden=true;};
  video.addEventListener('loadeddata',()=>{ if (video.dataset.poster) video.poster=video.dataset.poster; hideLoader(); },{once:true});
  video.addEventListener('error',()=>{ hideLoader(); video.removeAttribute('src'); video.load(); },{once:true});
  function startVideo(){
    if(loaded || root.dataset.studioMotion==='reduced' || connection?.saveData)return;
    loaded=true;
    if(new URLSearchParams(location.search).get('rec')!=='1'){
      loader.hidden=false;
      setTimeout(hideLoader,3500);
    }
    video.src=narrow.matches?video.dataset.mobile:video.dataset.desktop;
    video.load();
  }
  function update(p){
    progress=p;
    scene.style.setProperty('--tip',ease(clamp(p/.38)));
    scene.style.setProperty('--copy-opacity',1-clamp((p-.1)/.14));
    scene.style.setProperty('--list-opacity',clamp((p-.08)/.16));
    scene.style.setProperty('--cue-opacity',1-clamp((p-.04)/.08));
    const i=p<.43?0:p<.62?1:p<.79?2:3;
    if(i!==activeIndex){
      steps.forEach((step,n)=>{if(n===i)step.setAttribute('aria-current','step');else step.removeAttribute('aria-current');});
      activeIndex=i;
    }
  }
  function seek(){
    if(!Number.isFinite(video.duration)||video.duration<=0||video.seeking)return;
    wanted=progress*Math.max(0,video.duration-1/48);
    if(Math.abs(video.currentTime-wanted)>.016)video.currentTime=wanted;
  }
  function sync(){
    queued=0;
    if(manual)return;
    const bounds=track.getBoundingClientRect();
    const length=Math.max(1,bounds.height-scene.offsetHeight);
    const p=clamp((-bounds.top+parseFloat(getComputedStyle(scene).top||0))/length);
    if(p>0.005)startVideo();
    if(p>.12)scene.querySelector('.city-cue').setAttribute('tabindex','-1');
    else scene.querySelector('.city-cue').removeAttribute('tabindex');
    update(p);seek();
  }
  function queue(){if(!queued)queued=requestAnimationFrame(sync);}
  addEventListener('scroll',queue,{passive:true});
  addEventListener('resize',queue,{passive:true});
  video.addEventListener('seeked',seek);
  video.addEventListener('loadedmetadata',seek);
  const approach=new IntersectionObserver(([entry])=>{
    if(entry.isIntersecting && !connection?.saveData)startVideo();
  },{rootMargin:'220px'});
  approach.observe(track);
  const frame=document.querySelector('[data-city-demo]');
  if(frame) {
    const watch=new IntersectionObserver(([entry])=>{
      if(!entry.isIntersecting||connection?.saveData)return;
      watch.disconnect();
      frame.src=frame.dataset.cityDemo;
      frame.hidden=false;
    },{rootMargin:'120px'});
    watch.observe(frame.parentElement);
  }
  if(new URLSearchParams(location.search).get('rec')==='1'){
    const capture=(_,time)=>{
      manual=true;
      startVideo();
      const p=clamp((time-.55)/5.04);
      const bounds=track.getBoundingClientRect();
      scrollTo(0,scrollY+bounds.top+p*Math.max(1,bounds.height-scene.offsetHeight));
      update(p);seek();return p*5.04;
    };
    window.__recTime=(element,time)=>{animation.cancel();return capture(element,time);};
    const animation=scene.animate([{offset:0},{offset:1}],{duration:6500,fill:'forwards'});
    function record(){
      if(animation.playState==='idle')return;
      capture(video,(animation.currentTime??0)/1000);
      if(animation.playState==='running')requestAnimationFrame(record);
    }
    requestAnimationFrame(record);
  }
  queue();
}
