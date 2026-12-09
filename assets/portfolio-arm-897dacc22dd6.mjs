const clamp = (n) => Math.min(1, Math.max(0, n));
const ease = (n) => n * n * (3 - 2 * n);

function drawPart(ctx, photo, clip) {
  ctx.save();
  ctx.clip(clip);
  ctx.drawImage(photo, 0, 0, 500, 750);
  ctx.restore();
}

function rotateAround(ctx, x, y, angle) {
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.translate(-x, -y);
}

function makeRig(photo) {
  // The cut lines overlap at the bearing housings in the original photograph.
  const pedestal = new Path2D('M0 750V520L63 516 77 468 107 421 149 395 198 398 238 430 247 481 245 530 308 553V750Z');
  const upper = new Path2D('M70 213L84 111 108 41 156 20 191 33 205 72 192 142 175 168 212 225 271 341 323 356 327 436 278 484 245 511 194 510 139 496 96 455 88 415 126 377 136 340 115 294Z');
  const forearm = new Path2D('M110 101L111 49 151 25 207 21 239 34 301 88 367 145 380 175 358 221 321 228 284 197 221 173 182 158 137 145Z');
  const hand = new Path2D('M315 186L335 151 371 150 416 174 491 232 500 360H376L376 270 338 241 316 217Z');
  const shoulderCap = new Path2D();
  shoulderCap.ellipse(159, 445, 47, 51, .28, 0, Math.PI * 2);
  const elbowCap = new Path2D();
  elbowCap.ellipse(137, 92, 40, 52, .33, 0, Math.PI * 2);

  return (ctx, x, y, height, alpha, phase, compact) => {
    if (!photo.complete || !photo.naturalWidth || alpha <= 0) return;
    const size = height / 750;
    ctx.save();
    ctx.translate(x - 250 * size, y - 375 * size);
    ctx.scale(size, size);
    ctx.globalAlpha = alpha;
    if (phase < .001) ctx.drawImage(photo, 0, 0, 500, 750);
    else {
      const travel = Math.sin(Math.PI * clamp(phase / .98));
      const settle = ease(clamp((phase - .52) / .42));
      const range = compact ? .82 : 1;
      drawPart(ctx, photo, pedestal);
      ctx.save();
      rotateAround(ctx, 163, 447, range * (.19 * travel - .055 * settle));
      drawPart(ctx, photo, upper);
      ctx.save();
      rotateAround(ctx, 141, 94, range * (-.34 * travel + .11 * settle));
      drawPart(ctx, photo, forearm);
      rotateAround(ctx, 354, 188, range * (.31 * travel - .18 * settle));
      drawPart(ctx, photo, hand);
      ctx.restore();
      drawPart(ctx, photo, elbowCap);
      ctx.restore();
      drawPart(ctx, photo, shoulderCap);
    }
    ctx.restore();
  };
}

export function mountEngineeringBackdrop(canvas, makeDrone) {
  const ctx = canvas?.getContext('2d');
  if (!ctx) return;
  const root = document.documentElement;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const hero = document.getElementById('home');
  const photo = new Image();
  const dronePhoto = new Image();
  const arm = makeRig(photo);
  let drone, frame = 0, width = 0, height = 0, travel = 1;
  let previousPhase = NaN;
  let destroyed = false;

  function queue() {
    if (!frame && !document.hidden && !destroyed) frame = requestAnimationFrame(paint);
  }
  function invalidate() {
    previousPhase = NaN;
    queue();
  }
  function measureTravel() {
    const next = Math.max(height * .76, (hero?.offsetHeight || height) * .82);
    if (next !== travel) {
      travel = next;
      invalidate();
    }
  }
  function resize() {
    width = innerWidth;
    height = innerHeight;
    const ratio = Math.min(devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    measureTravel();
    invalidate();
  }
  function paint() {
    frame = 0;
    const progress = clamp(scrollY / travel);
    if (progress === previousPhase) return;
    previousPhase = progress;
    const quiet = motion.matches || root.dataset.motion === 'reduced';
    const compact = width <= 760;
    const droneAmount = ease(clamp((progress - .55) / .45));
    const armHeight = compact ? Math.min(height * .54, width * 1.08) : Math.min(width * .69, height * .88);
    const armX = Math.min(width * (compact ? .61 : .72), width - armHeight * .42);
    const armY = height * (compact ? .69 : .53);
    ctx.clearRect(0, 0, width, height);
    arm(ctx, armX, armY, armHeight, .87 * (1 - droneAmount), quiet ? 0 : progress, compact);
    if (drone && droneAmount) {
      drone.draw(ctx, width * (compact ? .63 : .70), height * .49, Math.min(width * .58, height * .73), droneAmount * .61, progress * 2.4, quiet);
    }
    canvas.dataset.armPose = (quiet ? 0 : progress).toFixed(3);
  }

  photo.addEventListener('load', invalidate, {once:true});
  dronePhoto.addEventListener('load', () => {
    if (destroyed) return;
    drone = makeDrone(dronePhoto);
    invalidate();
  }, {once:true});
  photo.src = '/hardware/robot.webp';
  dronePhoto.src = '/hardware/drone.webp';
  const options = {passive:true};
  addEventListener('scroll', queue, options);
  addEventListener('resize', resize, options);
  document.addEventListener('visibilitychange', invalidate);
  motion.addEventListener('change', invalidate);
  const preferences = new MutationObserver(invalidate);
  preferences.observe(root, {attributes:true, attributeFilter:['data-motion','data-theme']});
  const geometry = new ResizeObserver(measureTravel);
  if (hero) geometry.observe(hero);
  resize();
  return () => {
    destroyed = true;
    cancelAnimationFrame(frame);
    geometry.disconnect();
    preferences.disconnect();
    removeEventListener('scroll', queue);
    removeEventListener('resize', resize);
    document.removeEventListener('visibilitychange', invalidate);
    motion.removeEventListener('change', invalidate);
  };
}
