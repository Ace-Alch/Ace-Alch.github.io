
import * as T from '/assets/three.module-Dpzzd9gH.js';
import { buildMachine, Simulation, stations, itemSpecs, sensorX, beltY, batch, cameraView } from './machine.mjs';

const $ = id => document.getElementById(id);
const view = $('viewport');
const sim = new Simulation();
const speed = () => Number($('speed').value);
const laneLabel = lane => lane < 0 ? 'Reject' : stations[lane].name;
const colors = ['amber','cyan','violet','reject'];
let renderer;
try {
  renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
} catch {
  $('view-note').textContent = '3D rendering is unavailable. The image shows the conveyor layout.';
  for (const button of document.querySelectorAll('button')) button.disabled = true;
  $('auto').disabled = $('speed').disabled = true;
}
if (renderer) initialize();

function initialize() {
  const scene = new T.Scene();
  scene.background = new T.Color('#1a2934');
  scene.add(new T.HemisphereLight('#d5eef8','#334457',2.45));
  const key = new T.DirectionalLight('#fff0dd', 3.15);
  key.position.set(-5,12,7);
  key.castShadow = true;
  key.shadow.mapSize.set(2048,2048);
  Object.assign(key.shadow.camera,{left:-9,right:9,bottom:-8,top:8,near:1,far:28});
  key.shadow.normalBias = .018;
  scene.add(key);
  const fill = new T.DirectionalLight('#a3e1ff',1.25);
  fill.position.set(1,5,-8);
  scene.add(fill);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  view.append(renderer.domElement);
  view.tabIndex = 0;
  $('fallback').hidden = true;

  const floor = new T.Mesh(new T.PlaneGeometry(200,200),new T.MeshStandardMaterial({color:'#33444f',roughness:1}));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  floor.position.y = -.016;
  scene.add(floor);
  const grid = new T.GridHelper(40,40,0x59707d,0x425560);
  grid.position.y = -.010;
  scene.add(grid);

  const camera = new T.OrthographicCamera(-8,8,6,-6,.05,110);
  const focus = new T.Vector3(0,.6,1.0);
  const target = focus.clone();
  const orbit = new T.Spherical().setFromVector3(new T.Vector3(...cameraView));
  const destination = orbit.clone();
  const materials = new Map();
  const geometries = new Map();
  const moving = [];
  const packages = new Map();

  function mesh(part){
    const geometryKey = [part.kind,...part.size].join('/');
    if (!geometries.has(geometryKey)) {
      const [a,b,c] = part.size;
      const geometry = part.kind === 'box' ? new T.BoxGeometry(a,b,c) :
        new T.CylinderGeometry(a,a,b,part.kind === 'bolt' ? 6 : 24);
      geometries.set(geometryKey,geometry);
    }
    if (!materials.has(part.color)){
      materials.set(part.color,new T.MeshStandardMaterial({color:part.color,roughness:.65,metalness:.22}));
    }
    const result = new T.Mesh(geometries.get(geometryKey),materials.get(part.color));
    if (part.axis === 'z') result.rotation.x = Math.PI / 2;
    if (part.axis === 'x') result.rotation.z = Math.PI / 2;
    result.position.set(...part.position);
    result.castShadow = true;
    result.receiveShadow = true;
    return result;
  }

  for (const part of buildMachine()){
    const item = mesh(part);
    scene.add(item);
    if (part.motion) moving.push([part,item]);
  }

  const beam = new T.Mesh(new T.ConeGeometry(.42,.82,32,1,true),
    new T.MeshBasicMaterial({color:'#54d5de',transparent:true,opacity:.18,side:T.DoubleSide,depthWrite:false}));
  beam.position.set(sensorX,1.81,0);
  scene.add(beam);
  const scanFloor = new T.Mesh(new T.CircleGeometry(.41,32),new T.MeshBasicMaterial({color:'#70dce3',transparent:true,opacity:.27,depthWrite:false}));
  scanFloor.rotation.x = -Math.PI/2;
  scanFloor.position.set(sensorX,beltY+.01,0);
  scene.add(scanFloor);

  function makePackage(item){
    const spec = itemSpecs[item.type];
    const h = .32 + .09 * (item.type % 3);
    const group = new T.Group();
    group.add(mesh({kind:'box',position:[0,h/2,0],size:[spec.length,h,.46],color:spec.color}));
    group.add(mesh({kind:'box',position:[0,h+.004,0],size:[spec.length*.91,.012,.075],color:'#dec8a1'}));
    group.add(mesh({kind:'box',position:[.006,h*.70,.233],size:[spec.length*.57,.087,.011],color:'#eef0dc'}));
    for (let i=0;i<7;i++) {
      group.add(mesh({kind:'box',position:[(i-3)*.022,h*.70,.24],size:[.007,.065,.006],color:'#263b44'}));
    }
    return group;
  }
  function resize(){
    const width = view.clientWidth || 1;
    const height = view.clientHeight || 1;
    const aspect = width/height;
    const vertical = Math.max(5.1,7.9/aspect);
    Object.assign(camera,{left:-vertical*aspect,right:vertical*aspect,top:vertical,bottom:-vertical});
    camera.updateProjectionMatrix();
    renderer.setSize(width,height,false);
  }
  new ResizeObserver(resize).observe(view);
  resize();

  const cameraPresets = {
    iso: { vector: cameraView, focus: [0,.6,1], zoom: 1 },
    top: { vector: [.01,14,.01], focus: [.20,.60,1.15], zoom: 1.10 },
    sensor: { vector: [-3,4,8], focus: [sensorX,1.35,0], zoom: 2.45 },
    pusher: { vector: [5,4,7], focus: [stations[1].x,1.08,.63], zoom: 2.45 },
  };
  let desiredZoom = 1;
  function zoom(scale){ desiredZoom = T.MathUtils.clamp(desiredZoom*scale,.70,4); }
  function markView(active){
    for (const button of document.querySelectorAll('[data-view]')) {
      button.setAttribute('aria-pressed',String(button.dataset.view===active));
    }
  }
  document.querySelectorAll('[data-view]').forEach(button=>button.addEventListener('click',()=>{
    const preset = cameraPresets[button.dataset.view];
    destination.setFromVector3(new T.Vector3(...preset.vector));
    target.set(...preset.focus);
    desiredZoom = preset.zoom;
    markView(button.dataset.view);
  }));
  function rotate(dx,dy){
    destination.theta -= dx*.008;
    destination.phi = T.MathUtils.clamp(destination.phi-dy*.008,.018,1.52);
    markView('');
  }
  let drag = null;
  view.addEventListener('pointerdown',event=>{
    if (drag || event.button!==0) return;
    drag = { x:event.clientX, y:event.clientY, id:event.pointerId };
    view.setPointerCapture(event.pointerId);
  });
  view.addEventListener('pointermove',event=>{
    if (drag?.id!==event.pointerId) return;
    rotate(event.clientX-drag.x,event.clientY-drag.y);
    drag.x=event.clientX;drag.y=event.clientY;
  });
  view.addEventListener('lostpointercapture',()=>{ drag=null; });
  view.addEventListener('wheel',event=>{event.preventDefault();zoom(Math.exp(-event.deltaY*.0012));},{passive:false});
  view.addEventListener('keydown',event=>{
    const moves = { ArrowLeft:[-16,0], ArrowRight:[16,0], ArrowUp:[0,-16], ArrowDown:[0,16] };
    if (moves[event.key]) rotate(...moves[event.key]);
    else if (event.key==='+') zoom(1.2);
    else if (event.key==='-') zoom(1/1.2);
    else return;
    event.preventDefault();
  });
  $('zoomIn').addEventListener('click',()=>zoom(1.24));
  $('zoomOut').addEventListener('click',()=>zoom(1/1.24));

  let running = false, autoIndex = 0, lastFeed = -10;
  const pending = [];
  const run = $('run');
  run.addEventListener('click',()=>{
    running = !running;
    run.textContent = running ? 'Pause' : 'Start';
    $('run-state').textContent = running ? 'Running' : 'Paused';
  });
  $('reset').addEventListener('click',()=>{
    sim.reset();
    running=false;autoIndex=0;lastFeed=-10;pending.length=0;
    run.textContent='Start';$('run-state').textContent='Ready';
    renderPanel();
  });
  document.querySelectorAll('[data-feed]').forEach(button=>button.addEventListener('click',()=>{
    if (pending.length<8) pending.push(Number(button.dataset.feed));
    $('run-state').textContent = 'Queued '+pending.length;
  }));
  $('speed').addEventListener('input',()=>{
    $('speed-readout').value = speed().toFixed(2)+' m/s';
    renderPanel();
  });

  const countFields = colors.map((name,i)=>{
    const cell=document.createElement('div'), label=document.createElement('dt'), value=document.createElement('dd');
    const dot=document.createElement('i');dot.className=name;dot.setAttribute('aria-hidden','true');
    label.append(dot,i===3?'Reject':'0'+(i+1));
    cell.append(label,value);$('counts').append(cell);
    return value;
  });
  let eventSignature = '';
  function renderPanel(){
    const last = sim.last;
    if (last){
      const spec=itemSpecs[last.type];
      const current=sim.items.find(item=>item.id===last.id);
      $('detection').textContent = 'Box '+last.id+' · '+spec.size+' · '+spec.length.toFixed(2)+' m · '+laneLabel(last.target);
      $('estimate').textContent = current?.phase==='belt' && last.target>=0 ?
        (Math.max(0,stations[last.target].x-current.x)/speed()).toFixed(1)+' s' : '—';
    } else {
      $('detection').textContent='Waiting for the first box.';
      $('estimate').textContent='—';
    }
    sim.counts.forEach((value,i)=>{ if (countFields[i].textContent!==String(value))countFields[i].textContent=value; });
    const signature=JSON.stringify(sim.events);
    if(signature===eventSignature)return;
    eventSignature=signature;
    $('events').replaceChildren(...sim.events.slice(-4).reverse().map(event=>{
      const li=document.createElement('li');
      li.textContent=event.action+' · Box '+event.id+' · '+laneLabel(event.lane);
      return li;
    }));
  }
  renderPanel();

  function handleFeed(){
    if (pending.length && sim.spawn(pending[0])) {
      pending.shift();
      lastFeed=sim.time;
      $('run-state').textContent=pending.length?'Queued '+pending.length:'Running';
    }
    if (!pending.length && $('auto').checked && sim.time-lastFeed>=1.84 && sim.spawn(batch[autoIndex%batch.length])){
      autoIndex++;
      lastFeed=sim.time;
    }
  }
  const motionQuery=matchMedia('(prefers-reduced-motion: reduce)');
  let lastTime = performance.now(), panelTime = 0;
  renderer.setAnimationLoop(time=>{
    const dt=Math.max(0,Math.min((time-lastTime)/1000,.04));
    lastTime=time;
    if (running) { handleFeed();sim.step(dt,speed()); }
    if (panelTime<=time){renderPanel();panelTime=time+130;}
    const ease = motionQuery.matches ? 1 : 1-Math.exp(-dt*12);
    orbit.theta += (destination.theta-orbit.theta)*ease;
    orbit.phi += (destination.phi-orbit.phi)*ease;
    orbit.radius += (destination.radius-orbit.radius)*ease;
    focus.lerp(target,ease);
    camera.zoom += (desiredZoom-camera.zoom)*ease;
    camera.position.setFromSpherical(orbit).add(focus);
    camera.lookAt(focus);
    camera.updateProjectionMatrix();
    const active=new Set(sim.items.map(item=>item.id));
    for(const [id,part] of packages)if(!active.has(id)){scene.remove(part);packages.delete(id);}
    for(const item of sim.items){
      if(!packages.has(item.id)){
        const part=makePackage(item);scene.add(part);packages.set(item.id,part);
      }
      const y=item.phase==='chute' && item.z>3.32 ? beltY-Math.min(.55,(item.z-3.32)*1.3) : beltY;
      packages.get(item.id).position.set(item.x,y,item.z);
    }
    const extensions=stations.map((_,i)=>sim.extension(i));
    for(const [part,item] of moving){
      const m = part.motion;
      const index = Number(m.at(-1));
      if (m==='belt') item.position.x=-5.22+(part.position[0]+5.22+sim.distance)%10.584;
      else if (m.startsWith('branch')) item.position.z=.89+(part.position[2]-.89+sim.time*1.95)%2.64;
      else item.position.z=part.position[2]+extensions[index];
    }
    beam.material.opacity=sim.items.some(item=>Math.abs(item.x-sensorX)<.36) ? .54 : .17;
    renderer.render(scene,camera);
  });
}
