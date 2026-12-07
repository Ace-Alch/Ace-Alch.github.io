
export const stations = [
  { x: -0.75, color: '#e58547', name: '01 / Amber', size: 'Small', length: 0.39 },
  { x: 1.30, color: '#56c8cd', name: '02 / Cyan', size: 'Medium', length: 0.54 },
  { x: 3.35, color: '#a892ea', name: '03 / Violet', size: 'Large', length: 0.69 },
];
export const sensorX = -3.60;
export const entryX = -5.05;
export const exitX = 5.55;
export const beltY = 1.22;
export const diverterTime = 0.72;
export const batch = [0, 1, 2, 0, 2, 1, 3];
export const itemSpecs = [...stations, { color: '#a1aeb5', name: 'Reject', size: 'Unmatched', length: 0.48 }];
export const cameraView = [9.4, 8.6, 12.8];

export function route(color, length) {
  return stations.findIndex(station => station.color === color && Math.abs(station.length - length) <= 0.035);
}

export class Simulation {
  constructor() { this.reset(); }
  reset() {
    this.time = 0;
    this.distance = 0;
    this.items = [];
    this.counts = [0, 0, 0, 0];
    this.sequence = 0;
    this.last = null;
    this.events = [];
  }
  spawn(type) {
    if (this.items.some(item => item.phase === 'belt' && item.x < entryX + 1.35)) return false;
    const spec = itemSpecs[type];
    if (!spec) return false;
    this.items.push({ id: ++this.sequence, type, x: entryX, z: 0, phase: 'belt', scanned: false, target: -1, age: 0 });
    return true;
  }
  step(dt, speed) {
    this.time += dt;
    this.distance += dt * speed;
    for (const item of this.items) {
      if (item.phase === 'belt') {
        item.x += dt * speed;
        if (!item.scanned && item.x >= sensorX) {
          item.scanned = true;
          const spec = itemSpecs[item.type];
          item.target = route(spec.color, spec.length);
          this.last = { id: item.id, type: item.type, target: item.target };
          this.events.push({ action: 'Scan', id: item.id, lane: item.target });
        }
        if (item.target >= 0 && item.x >= stations[item.target].x) {
          item.x = stations[item.target].x;
          item.phase = 'push';
          item.age = 0;
          this.events.push({ action: 'Push', id: item.id, lane: item.target });
        } else if (item.x >= exitX) {
          item.phase = 'done';
          this.counts[3]++;
          this.events.push({ action: 'Reject', id: item.id, lane: -1 });
        }
      } else if (item.phase === 'push') {
        item.age += dt;
        item.z = Math.min(1.37, item.age / diverterTime * 1.37);
        if (item.age >= diverterTime) item.phase = 'chute';
      } else if (item.phase === 'chute') {
        item.z += dt * 1.95;
        if (item.z >= 3.75) {
          item.phase = 'done';
          this.counts[item.target]++;
          this.events.push({ action: 'Bin', id: item.id, lane: item.target });
        }
      }
    }
    this.items = this.items.filter(item => item.phase !== 'done');
    this.events = this.events.slice(-8);
  }
  extension(lane) {
    const item = this.items.find(part => part.target === lane && (part.phase === 'push' || part.phase === 'chute'));
    if (!item) return 0;
    return item.phase === 'push' ? item.z : Math.max(0, 1.37 - (item.z - 1.37) * 2.8);
  }
}

// The dimensions and finishes describe the demonstration. They are authored independently of the lab CAD.
export function buildMachine() {
  const parts = [];
  const add = (kind, position, size, color, axis = 'y', motion = '') => parts.push({ kind, position, size, color, axis, motion });
  const box = (x,y,z,w,h,d,c,m='') => add('box',[x,y,z],[w,h,d],c,'y',m);
  const rod = (x,y,z,r,h,c,axis='y',m='') => add('cylinder',[x,y,z],[r,h,0],c,axis,m);
  const bolt = (x,y,z,axis='y',motion='') => add('bolt',[x,y,z],[0.033,0.024,0], '#b9c9cf',axis,motion);
  const rail='#879ca6', slot='#364854', bracket='#485e6b', rubber='#222d34', tread='#35454f';
  function beamX(x,y,z,length){
    box(x,y,z,length,.16,.13,rail);
    for(const dy of [-.044,0,.044])box(x,y+dy,z+.067,length,.012,.008,slot);
    for(const dy of [-.044,0,.044])box(x,y+dy,z-.067,length,.012,.008,slot);
  }
  function beamZ(x,y,z,length){
    box(x,y,z,.13,.16,length,rail);
    for(const dy of [-.044,0,.044])for(const side of [-1,1])box(x+side*.067,y+dy,z,.008,.012,length,slot);
  }
  function leg(x,z){
    box(x,.57,z,.135,1.10,.135,rail);
    for(const d of [-.037,.037]){
      box(x+d,.56,z+.069,.011,1.02,.009,slot);
      box(x+.069,.56,z+d,.009,1.02,.011,slot);
    }
    box(x,.095,z,.24,.055,.24,bracket);
    rod(x,.045,z,.10,.055,rubber);
    for(const side of [-1,1]) bolt(x+side*.075,.132,z+.079);
    box(x,.99,z+.071,.24,.15,.035,bracket);
    bolt(x-.072,.99,z+.098,'z');bolt(x+.072,.99,z+.098,'z');
  }
  function motor(x,y,z,axis){
    const shift=(d)=>axis==='z'?[x,y,z+d]:[x+d,y,z];
    const cylinder=(offset,r,h,c)=>rod(...shift(offset),r,h,c,axis);
    cylinder(0,.199,.35,'#253943');
    for(let i=0;i<8;i++)cylinder(-.145+i*.037,.211,.016,'#415b67');
    cylinder(.204,.167,.062,'#678490');
    cylinder(-.215,.145,.066,'#172a35');
    cylinder(.252,.053,.08,rail);
    for(let i=0;i<6;i++){
      const angle=i*Math.PI/3;
      const p=shift(.24);
      p[1]+=Math.sin(angle)*.121;
      p[axis==='z'?0:2]+=Math.cos(angle)*.121;
      bolt(...p,axis);
    }
    box(x,y+.21,z,.17,.095,.15,'#15262e');
  }
  function bin(x,z,color){
    box(x,.15,z,1.38,.13,1.10,'#314a56');
    for(const s of [-1,1]){
      box(x+s*.66,.45,z,.073,.60,1.10,'#3b5866');
      box(x,.45,z+s*.51,1.35,.60,.075,'#3b5866');
      box(x+s*.66,.75,z,.104,.05,1.14,'#5e7882');
      box(x,.75,z+s*.51,1.39,.05,.106,'#5e7882');
      for(const r of [-.34,0,.34])box(x+s*.703,.45,z+r,.038,.49,.041,'#567483');
    }
    box(x,.56,z+.555,.46,.115,.023,color);
    for(const s of [-1,1])bolt(x+s*.24,.58,z+.567,'z');
  }
  box(0,1.15,0,10.65,.112,1.41,rubber);
  for(const z of [-.77,.77])beamX(0,1.00,z,10.85);
  for(let i=0;i<54;i++)box(-5.22+i*.196,1.212,0,.032,.008,1.40,tread,'belt');
  for(const x of [-5.28,5.28]){
    rod(x,1.146,0,.133,1.62,'#6f8b96','z');
    for(const z of [-.83,.83]){
      rod(x,1.14,z,.17,.08,bracket,'z');rod(x,1.14,z*1.07,.106,.08,rail,'z');bolt(x,1.14,z*1.15,'z');
    }
  }
  for(const x of [-4.94,-2.16,.22,2.31,4.78]){
    for(const z of [-.77,.77])leg(x,z);
    beamZ(x,.34,0,1.53);
  }
  motor(-4.99,.91,-1.03,'z');
  beamX(.83,1.48,-.77,8.85);
  for(const x of [-2.7,-1.7,.32,2.4,4.35,5.02])box(x,1.31,-.77,.085,.38,.085,bracket);
  for(const z of [-.91,.91]){
    box(sensorX,1.90,z,.14,1.63,.14,'#3b5361');
    box(sensorX,1.01,z,.29,.12,.27,rail);
    for(const x of [-.088,.088])for(const dz of [-.083,.083])bolt(sensorX+x,1.083,z+dz);
    box(sensorX,2.65,z+.076,.20,.17,.025,rail);
    bolt(sensorX-.066,2.66,z+.098,'z');bolt(sensorX+.066,2.66,z+.098,'z');
  }
  beamZ(sensorX,2.65,0,1.94);
  box(sensorX,2.48,0,.31,.21,.33,'#465966');
  rod(sensorX,2.357,0,.096,.065,'#142933');
  rod(sensorX,2.315,0,.062,.025,'#81dded');
  box(sensorX+.20,2.52,.1,.058,.075,.10,'#70e1e1');
  box(-4.52,1.46,-1.09,.55,.70,.27,'#91a7ad');
  box(-4.52,1.46,-1.24,.50,.65,.031,'#c4d2d3');
  box(-4.52,1.62,-1.26,.34,.125,.013,'#263b46');
  box(-4.52,1.62,-1.27,.28,.051,.013,'#59c9d4');
  rod(-4.39,1.32,-1.28,.042,.034,'#e58547','z');
  rod(-4.56,1.32,-1.28,.038,.034,'#69ccac','z');
  for (const x of [-4.72,-4.32]) for(const y of [1.71,1.21]) bolt(x,y,-1.27,'z');
  rod(-4.54,1.90,-1.10,.038,.29,'#253842');
  for(const [dy,c] of [[0,'#52d3a2'],[.075,'#f3bf5e'],[.15,'#dc644e']])rod(-4.54,2.02+dy,-1.10,.069,.061,c);
  for(const [i,s] of stations.entries()){
    const x=s.x, m='pusher'+i;
    box(x,1.19,2.16,1.04,.09,2.75,rubber);
    for(let j=0;j<20;j++)box(x,1.24,.89+j*.132,1.01,.008,.023,tread,'branch'+i);
    for(const p of [-.56,.56]){
      beamZ(x+p,1.05,2.17,2.74);
      box(x+p,1.31,2.24,.052,.11,2.50,rail);
      leg(x+p,1.33);leg(x+p,3.10);
    }
    for(const z of [.86,3.41])rod(x,1.17,z,.105,1.13,bracket,'x');
    motor(x+.79,.85,3.05,'x');
    box(x,1.34,-1.18,1.19,.15,.71,bracket);
    for(const side of [-1,1]){
      rod(x+side*.25,1.53,-1.14,.043,.66,rail,'z',m);
      rod(x+side*.25,1.53,-1.4,.073,.47,'#526976','z');
      bolt(x+side*.41,1.43,-1.42);bolt(x+side*.41,1.43,-.92);
    }
    rod(x,1.53,-1.35,.103,.58,'#567682','z');
    rod(x,1.53,-1.03,.047,.55,'#c5d5db','z',m);
    box(x,1.43,-.55,.91,.26,.115,'#b5c7cc',m);
    box(x,1.42,-.483,.81,.15,.03,s.color,m);
    for(const side of [-1,1]) bolt(x+side*.322,1.43,-.463,'z',m);
    bin(x,3.93,s.color);
  }
  bin(6.00,0,'#a1aeb5');
  return parts;
}
