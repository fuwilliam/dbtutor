// The project graph in 3D. Each dbt layer has its own colour, cables are never the colour of a model, and beads run along the selected cables.
import * as THREE from 'three'; import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'; import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { dag } from '../lib/dag';
const W = 3.3, D = 1.02, H = 0.5, GAP_X = 4.35, GAP_Z = 1.62, UP = 0.62, DOWN = 0.02;
const LAYERS = ['#7cc8f2', '#ffb92e', '#ff9dbb', '#ff5c3e', '#ff5c3e'], INK = '#14211d';
const NAMES: [string, number][] = [['Sources', 0], ['Staging', 1], ['Intermediate', 2], ['Marts', 3]];
const themes = { dark: { off: '#1d4a40', offInk: '#9dbdb0', cable: '#fff0d8', cableOff: '#2f6255', label: '#a9c4b8', shadow: 0.42 }, light: { off: '#f7cfc4', offInk: '#80584d', cable: '#17443a', cableOff: '#e3aea0', label: '#7a5147', shadow: 0.2 } };
const place = (n: { layer: number; row: number }) => new THREE.Vector3((n.layer - 2) * GAP_X, 0, (n.row - 1.5) * GAP_Z);

function words(text: string, color: string, px: number, font: string) {
  const c = document.createElement('canvas'), g = c.getContext('2d')!; c.width = 1024; c.height = 256; g.font = `600 ${px}px ${font}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = color; g.setTransform(1, 0, 0, 1.22, 0, 128); g.fillText(text, 512, 3); // taller, because the camera looks at it from an angle
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return t;
}
export async function makeScene(canvas: HTMLCanvasElement, onPick: (name: string) => void) {
  const mono = getComputedStyle(document.documentElement).getPropertyValue('--mono'), sans = getComputedStyle(document.documentElement).getPropertyValue('--sans');
  await Promise.all([document.fonts.load(`600 90px ${mono}`), document.fonts.load(`600 90px ${sans}`)]).catch(() => {});
  const gl = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap; gl.toneMapping = THREE.NoToneMapping;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(20, 2, 1, 200), pmrem = new THREE.PMREMGenerator(gl); scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.55;
  const sun = new THREE.DirectionalLight('#fff3df', 2.1); sun.position.set(-9, 16, -7); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 7; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 9, bottom: -9, near: 1, far: 50 }); scene.add(sun);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(80, 50), new THREE.ShadowMaterial()); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

  const dark = matchMedia('(prefers-color-scheme: dark)'), calm = matchMedia('(prefers-reduced-motion: reduce)'); let theme = themes[dark.matches ? 'dark' : 'light'];
  const box = new RoundedBoxGeometry(W, H, D, 6, 0.2), face = new THREE.PlaneGeometry(W * 0.98, W * 0.98 / 4);
  const plane = (map: THREE.Texture | null) => { const m = new THREE.Mesh(face, new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; return m; };
  const tiles = dag.nodes.map((n) => {
    const body = new THREE.Mesh(box, new THREE.MeshPhysicalMaterial({ roughness: 0.38, clearcoat: 0.7, clearcoatRoughness: 0.22 })); body.castShadow = body.receiveShadow = true; body.position.copy(place(n)); body.userData.name = n.name;
    const on = plane(words(n.name, INK, 88, mono)), off = plane(null); on.position.y = off.position.y = H / 2 + 0.006; body.add(on, off); scene.add(body);
    return { n, body, on, off, lift: 0, want: 0, hover: 0, color: new THREE.Color(LAYERS[n.layer]) };
  });
  const byName = new Map(tiles.map((t) => [t.n.name, t]));
  const socket = new THREE.SphereGeometry(0.13, 20, 14), beadShape = new THREE.SphereGeometry(0.135, 20, 14);
  const cables = dag.edges.map(([a, b], i) => {
    const from = byName.get(a)!, to = byName.get(b)!, mat = new THREE.MeshPhysicalMaterial({ roughness: 0.45, clearcoat: 0.4 }), tube = new THREE.Mesh(new THREE.BufferGeometry(), mat), ends = [0, 1].map(() => new THREE.Mesh(socket, mat));
    const beads = [0, 1].map((k) => { const m = new THREE.Mesh(beadShape, new THREE.MeshPhysicalMaterial({ color: LAYERS[from.n.layer], roughness: 0.25, clearcoat: 1 })); m.castShadow = true; m.userData.at = (k / 2 + i * 0.137) % 1; return m; });
    tube.castShadow = true; scene.add(tube, ...ends, ...beads); return { from, to, mat, tube, ends, beads, on: 0, curve: new THREE.CubicBezierCurve3() };
  });
  const titles = NAMES.map(([, layer]) => { const m = plane(null); m.position.set((layer - 2 + (layer === 3 ? 0.5 : 0)) * GAP_X, 0.01, 2.18 * GAP_Z); scene.add(m); return m; });
  const paint = () => {
    theme = themes[dark.matches ? 'dark' : 'light']; (ground.material as THREE.ShadowMaterial).opacity = theme.shadow;
    for (const t of tiles) { t.off.material.map?.dispose(); t.off.material.map = words(t.n.name, theme.offInk, 88, mono); t.off.material.needsUpdate = true; }
    titles.forEach((m, i) => { m.material.map?.dispose(); m.material.map = words(NAMES[i][0], theme.label, 92, sans); m.material.needsUpdate = true; }); moved = true;
  };
  const tmp = new THREE.Color(), pointer = new THREE.Vector2(9, 9), look = new THREE.Vector2(), ray = new THREE.Raycaster(); let moved = true, last = 0, frame = 0, seen = true;
  const shape = () => { for (const c of cables) {
    const p = c.from.body.position, q = c.to.body.position, x1 = p.x + W / 2 - 0.02, x2 = q.x - W / 2 + 0.02, m = Math.max(0.5, (x2 - x1) * 0.5);
    c.curve.v0.set(x1, p.y, p.z); c.curve.v1.set(x1 + m, p.y, p.z); c.curve.v2.set(x2 - m, q.y, q.z); c.curve.v3.set(x2, q.y, q.z);
    c.tube.geometry.dispose(); c.tube.geometry = new THREE.TubeGeometry(c.curve, 36, 0.062, 10); c.ends[0].position.copy(c.curve.v0); c.ends[1].position.copy(c.curve.v3);
  } };
  const size = () => { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; gl.setPixelRatio(Math.min(devicePixelRatio, 2)); gl.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); };
  function draw(now: number) {
    frame = 0; const dt = Math.min(0.05, (now - last) / 1000 || 0.016), still = calm.matches; last = now;
    const ease = still ? 1 : 1 - Math.exp(-dt * 9);
    for (const t of tiles) {
      const d = t.want - t.lift; if (Math.abs(d) > 0.001) { t.lift += d * ease; moved = true; } else t.lift = t.want;
      t.hover += (+(hovered === t.n.name) - t.hover) * ease; const y = H / 2 + DOWN + (UP - DOWN) * t.lift + 0.12 * t.hover; if (Math.abs(t.body.position.y - y) > 0.0005) { t.body.position.y = y; moved = true; }
      t.body.material.color.set(theme.off).lerp(t.color, t.lift); t.body.material.clearcoat = 0.7 * t.lift; t.body.material.roughness = 0.85 - 0.47 * t.lift; t.body.material.envMapIntensity = 0.35 + 0.65 * t.lift; t.on.material.opacity = t.lift; t.off.material.opacity = 1 - t.lift;
    }
    if (moved) { shape(); moved = false; }
    for (const c of cables) {
      const both = Math.min(c.from.lift, c.to.lift); c.mat.color.set(theme.cableOff).lerp(tmp.set(theme.cable), both);
      for (const b of c.beads) { if (!still) b.userData.at = (b.userData.at + dt * 1.5 / Math.max(1, c.curve.getLength())) % 1; const s = both > 0.6 && !still ? Math.min(1, Math.sin(b.userData.at * Math.PI) * 6) : 0; b.visible = s > 0.01; b.scale.setScalar(s || 0.01); c.curve.getPoint(b.userData.at, b.position); }
    }
    look.lerp(pointer.x > 5 ? new THREE.Vector2() : pointer, still ? 0 : dt * 3);
    const far = Math.max(15.2 / (Math.tan(Math.PI / 18) * camera.aspect), 3.6 / Math.tan(Math.PI / 18)) * 0.8, a = 0.93 - look.y * 0.04, yaw = -0.1 + look.x * 0.07;
    camera.position.set(Math.sin(yaw) * Math.cos(a) * far, Math.sin(a) * far, Math.cos(yaw) * Math.cos(a) * far + 0.62); camera.lookAt(0, 0, 0.62);
    gl.render(scene, camera); if (seen && !document.hidden) next();
  }
  const next = () => { frame ||= requestAnimationFrame(draw); }; let hovered = '';
  const hit = (e: PointerEvent) => { const r = canvas.getBoundingClientRect(); pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2); ray.setFromCamera(pointer, camera); return (ray.intersectObjects(tiles.map((t) => t.body), false)[0]?.object.userData.name as string) ?? ''; };
  const move = (e: PointerEvent) => { hovered = e.pointerType === 'mouse' ? hit(e) : ''; canvas.style.cursor = hovered ? 'pointer' : ''; }, leave = () => { hovered = ''; pointer.set(9, 9); }, click = (e: MouseEvent) => { const n = hit(e as PointerEvent); if (n) onPick(n); };
  canvas.addEventListener('pointermove', move); canvas.addEventListener('pointerleave', leave); canvas.addEventListener('click', click); document.addEventListener('visibilitychange', next); dark.addEventListener('change', paint);
  const ro = new ResizeObserver(() => { size(); next(); }), io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) next(); }); ro.observe(canvas); io.observe(canvas); paint(); size(); next();
  return {
    select(names: Set<string>) { for (const t of tiles) t.want = +names.has(t.n.name); next(); },
    stop() { seen = false; cancelAnimationFrame(frame); ro.disconnect(); io.disconnect(); document.removeEventListener('visibilitychange', next); dark.removeEventListener('change', paint); scene.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); const m = o.material as THREE.MeshBasicMaterial; m.map?.dispose(); m.dispose(); } }); pmrem.dispose(); gl.dispose(); },
  };
}
