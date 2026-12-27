import {
  BufferGeometry,
  Float32BufferAttribute,
  CanvasTexture,
  Mesh,
  PerspectiveCamera,
  Scene,
  Group,
  ShaderMaterial,
  WebGLRenderer,
  DoubleSide,
  BoxGeometry,
} from 'three';
import { gsap } from 'gsap';
import { face, bearing, type Setting } from './meridian-face';
import {
  casework,
  scale,
  bolt,
  disc,
  ring,
  handCap,
  type Profile,
  vertex,
  fragment,
} from './meridian-metal';

function lathe(profile: Profile, segments: number) {
  const g = new BufferGeometry();
  const vertices: number[] = [],
    normals: number[] = [],
    finishes: number[] = [],
    indices: number[] = [];
  for (let j = 1; j < profile.length; j++) {
    const [r1, z1, coat] = profile[j - 1],
      [r2, z2] = profile[j];
    const nz = r1 - r2,
      nr = z2 - z1,
      len = Math.hypot(nr, nz),
      base = finishes.length;
    for (let i = 0; i <= segments; i++) {
      const phi = (2 * Math.PI * i) / segments,
        x = Math.cos(phi),
        y = Math.sin(phi);
      vertices.push(r1 * x, r1 * y, z1, r2 * x, r2 * y, z2);
      for (let k = 0; k < 2; k++) {
        normals.push((nr * x) / len, (nr * y) / len, nz / len);
        finishes.push(coat);
      }
      if (i === segments) continue;
      const a = base + i * 2;
      indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
  g.setIndex(indices);
  g.setAttribute('position', new Float32BufferAttribute(vertices, 3));
  g.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  g.setAttribute('finish', new Float32BufferAttribute(finishes, 1));
  return g;
}

const rad = Math.PI / 180;
export function buildInstrument(canvas: HTMLCanvasElement, initial: Setting, onError: () => void) {
  const ctx = canvas.getContext('webgl2', {
    alpha: true,
    antialias: true,
    powerPreference: 'low-power',
    premultipliedAlpha: true,
  });
  if (!ctx) throw Error('Use the graduated plan view.');
  const renderer = new WebGLRenderer({ canvas, context: ctx, alpha: true, antialias: true });
  renderer.debug.onShaderError = onError;
  const plate = document.createElement('canvas');
  const lean = matchMedia('(max-width: 700px)').matches;
  plate.width = plate.height = lean ? 1280 : 2048;
  const drawing = plate.getContext('2d')!;
  const texture = new CanvasTexture(plate);
  texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  const scene = new Scene(),
    camera = new PerspectiveCamera(19, 1, 0.2, 30);
  const material = new ShaderMaterial({
    uniforms: {
      engraving: { value: texture },
      angle: { value: 0 },
      drift: { value: 0 },
      spread: { value: 0 },
    },
    vertexShader: vertex,
    fragmentShader: fragment,
    side: DoubleSide,
  });
  const root = new Group(),
    caseGroup = new Group(),
    hand = new Group();
  const part = (profile: Profile, n = 256) => new Mesh(lathe(profile, n), material);
  const body = part(casework),
    crown = part(scale),
    dial = part(disc),
    pivot = part(handCap, 64),
    eye = part(ring, 64);
  caseGroup.add(body);
  const screw = part(bolt, 32);
  for (let i = 0; i < 8; i++) {
    const a = (22.5 + 45 * i) * rad;
    const m = screw.clone();
    m.position.set(0.875 * Math.cos(a), 0.875 * Math.sin(a), 0.018);
    caseGroup.add(m);
  }
  const geom = new BoxGeometry(0.735, 0.012, 0.009);
  geom.setAttribute(
    'finish',
    new Float32BufferAttribute(new Array(geom.attributes.position.count).fill(5), 1),
  );
  const pin = new Mesh(geom, material);
  pin.position.set(0.375, 0, 0.033);
  eye.position.x = 0.773;
  hand.add(pin, eye, pivot);
  root.add(caseGroup, dial, crown, hand);
  scene.add(root);
  let current = initial,
    disposed = false,
    visible = true,
    frame = 0,
    scrolled = 0;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const pose = { roll: 0, turn: bearing(current) * rad, x: 0, y: 0, depth: 0, lift: 0 };
  const software =
    !!ctx.getExtension('WEBGL_debug_renderer_info') &&
    /SwiftShader|llvmpipe/i.test(ctx.getParameter(0x9246));
  function paint() {
    frame = 0;
    if (!visible || disposed || ctx?.isContextLost()) return;
    const slide = reduce.matches ? 0 : scrolled;
    const { depth: d, x, y, lift } = pose;
    const ax = -0.545 + -0.55 * d + (1 - d) * (y * 0.049 + 0.155 * slide + lift * 0.062),
      ay = -0.32 + x * 0.08 + 0.15 * d;
    root.rotation.set(ax, ay, pose.roll - 0.01, 'YXZ');
    root.position.set(0.012, 0.1 + 0.032 * lift + 0.064 * slide + 0.062 * d, 0);
    caseGroup.position.z = -0.56 * d;
    dial.position.z = -0.11 * d;
    crown.position.z = 0.252 * d;
    hand.position.z = 0.625 * d;
    hand.rotation.z = pose.turn;
    camera.position.z = 6.13 + d * 1.83 + slide * 0.36 + 1.15 * d * (1 - d);
    material.uniforms.angle.value = pose.turn;
    material.uniforms.drift.value = x * 0.24 + slide * 0.34;
    material.uniforms.spread.value = d;
    renderer.render(scene, camera);
    const phase = d === 1 ? 'expanded' : d === 0 ? 'assembled' : 'moving';
    if (canvas.dataset.phase !== phase) canvas.dataset.phase = phase;
  }
  function schedule() {
    if (!frame && visible && !disposed) frame = requestAnimationFrame(paint);
  }
  function resize() {
    if (!canvas.clientWidth || !canvas.clientHeight) return;
    const side = canvas.clientWidth;
    const dpr = Math.min(
      software ? 1.4 : 2,
      Math.max(1.28, window.devicePixelRatio || 1),
      (software ? 1000 : 1700) / side,
    );
    renderer.setSize(Math.ceil(side * dpr), Math.ceil(canvas.clientHeight * dpr), false);
    camera.aspect = side / canvas.clientHeight;
    camera.updateProjectionMatrix();
    schedule();
  }
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  const io = new IntersectionObserver((entries) => {
    visible = entries[0].isIntersecting;
    if (visible) schedule();
  });
  io.observe(canvas);
  const enter = (v: number) => {
    gsap.killTweensOf(pose);
    const rotation = bearing(current) * rad;
    if (reduce.matches || software) {
      Object.assign(pose, { turn: rotation, lift: 0, roll: 0, depth: v });
      schedule();
      return;
    }
    gsap
      .timeline({ onUpdate: schedule })
      .fromTo(
        pose,
        { roll: -0.11, lift: 1, turn: rotation - 1.15 },
        { roll: 0, lift: 0, depth: v, turn: rotation, duration: 0.96, ease: 'power3.out' },
      );
  };
  function update(s: Setting) {
    const replaced = current.tool !== s.tool;
    current = s;
    face(drawing, current);
    texture.needsUpdate = true;
    const a = bearing(s) * rad;
    const d = a - pose.turn;
    const turn = Math.abs(d) > Math.PI * 2 ? pose.turn + Math.atan2(Math.sin(d), Math.cos(d)) : a;
    if (reduce.matches || software || !visible) {
      gsap.killTweensOf(pose);
      Object.assign(pose, { turn: a, roll: 0, lift: 0, depth: opened ? 1 : 0 });
      schedule();
    } else if (replaced) {
      gsap.fromTo(
        pose,
        { roll: -0.09, lift: 0.65 },
        {
          roll: 0,
          lift: 0,
          turn,
          duration: 0.58,
          ease: 'power3.out',
          overwrite: 'auto',
          onUpdate: schedule,
        },
      );
    } else if (Math.abs(d) > 0.0001) {
      gsap.to(pose, { turn, duration: 0.44, ease: 'power3.out', overwrite: 'auto', onUpdate: schedule });
    }
    schedule();
  }
  const eventStop = new AbortController();
  const signal = eventStop.signal;
  const hover = (x: number, y: number) => {
    if (reduce.matches || software || !visible) return;
    gsap.to(pose, { x, y, ease: 'power2.out', duration: 0.44, overwrite: 'auto', onUpdate: schedule });
  };
  const target = canvas.parentElement!;
  target.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType !== 'mouse' || e.buttons !== 0) return;
      const rect = canvas.getBoundingClientRect();
      hover(
        ((e.clientX - rect.left) / rect.width - 0.5) * 2,
        ((e.clientY - rect.top) / rect.height - 0.5) * 2,
      );
    },
    { signal },
  );
  target.addEventListener('pointerleave', () => hover(0, 0), { signal });
  canvas.addEventListener(
    'webglcontextlost',
    (e) => {
      e.preventDefault();
      onError();
    },
    { signal },
  );
  let opened = false;
  reduce.addEventListener(
    'change',
    () => {
      pose.x = pose.y = 0;
      enter(opened ? 1 : 0);
    },
    { signal },
  );
  face(drawing, current);
  resize();
  paint();
  enter(0);
  return {
    update,
    scroll(t: number) {
      if (software || reduce.matches) return;
      if (Math.abs(t - scrolled) > 0.002) {
        scrolled = t;
        schedule();
      }
    },
    explode(open: boolean) {
      opened = open;
      gsap.to(pose, {
        depth: open ? 1 : 0,
        duration: reduce.matches ? 0 : software ? 0.56 : 0.95,
        overwrite: 'auto',
        ease: 'power3.inOut',
        onUpdate: schedule,
      });
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(frame);
      gsap.killTweensOf(pose);
      eventStop.abort();
      io.disconnect();
      ro.disconnect();
      texture.dispose();
      root.traverse((obj) => {
        if (obj instanceof Mesh) obj.geometry.dispose();
      });
      material.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
