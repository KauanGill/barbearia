import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

/**
 * Hero 3D scene: a chrome barber pole with an animated stripe shader,
 * glass capsule, orbiting rings and a particle field. Reacts to mouse + scroll.
 */
export function createHeroScene(canvas) {
  const host = canvas.parentElement;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
  camera.position.set(0, 0, 11);

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  // ---------- Barber pole ----------
  const rig = new THREE.Group();     // follows scroll / layout
  const pole = new THREE.Group();    // spins + mouse tilt
  rig.add(pole);
  scene.add(rig);

  const stripeUniforms = { uTime: { value: 0 }, uSpeed: { value: 1 } };
  const stripeMat = new THREE.ShaderMaterial({
    uniforms: stripeUniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vN;
      varying vec3 vView;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal);
        vView = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vN;
      varying vec3 vView;
      void main() {
        float s = fract(vUv.x * 3.0 + vUv.y * 2.6 - uTime * 0.35);
        float aa = fwidth(s) * 1.5;
        vec3 red   = vec3(1.0, 0.09, 0.1);
        vec3 white = vec3(0.96, 0.94, 0.9);
        vec3 navy  = vec3(0.05, 0.08, 0.35);
        vec3 c = red;
        c = mix(c, white, smoothstep(0.34 - aa, 0.34 + aa, s));
        c = mix(c, navy,  smoothstep(0.50 - aa, 0.50 + aa, s));
        c = mix(c, white, smoothstep(0.84 - aa, 0.84 + aa, s));
        float ndl = max(dot(vN, normalize(vec3(0.6, 0.5, 0.8))), 0.0);
        float fres = pow(1.0 - max(dot(vN, vView), 0.0), 2.5);
        c *= 0.45 + 0.75 * ndl;
        c += vec3(1.0, 0.3, 0.3) * fres * 0.35;
        gl_FragColor = vec4(c, 1.0);
      }
    `,
  });

  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 3.2, 96, 1, true), stripeMat);
  pole.add(core);

  const glass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.72, 0.72, 3.3, 96, 1, true),
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff, metalness: 0, roughness: 0.02, transparent: true, opacity: 0.16,
      clearcoat: 1, envMapIntensity: 2.5, side: THREE.DoubleSide, depthWrite: false,
    })
  );
  pole.add(glass);

  const chrome = new THREE.MeshStandardMaterial({ color: 0xd8d8de, metalness: 1, roughness: 0.12 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xd4b15a, metalness: 1, roughness: 0.2 });

  [1, -1].forEach((dir) => {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.82, 0.32, 96), chrome);
    cap.position.y = dir * 1.81;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.83, 0.05, 16, 96), gold);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = dir * 1.64;
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.5, 0.28, 64), chrome);
    neck.position.y = dir * 2.1;
    if (dir < 0) neck.rotation.z = Math.PI;
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.34, 64, 32), gold);
    knob.position.y = dir * 2.42;
    pole.add(cap, ring, neck, knob);
  });

  // ---------- Orbit rings ----------
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xff2b2b, transparent: true, opacity: 0.85 });
  const rings = [2.1, 2.7, 3.4].map((r, i) => {
    const m = new THREE.Mesh(new THREE.TorusGeometry(r, 0.006 + i * 0.002, 8, 256), i === 1 ? new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.25 }) : ringMat);
    m.rotation.set(Math.PI / 2 + 0.35 * (i - 1), 0.25 * i, 0);
    rig.add(m);
    return m;
  });

  // dots riding on the rings
  const riders = rings.map((ring, i) => {
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 16), new THREE.MeshBasicMaterial({ color: i === 1 ? 0xffffff : 0xff2b2b }));
    ring.add(dot);
    return { dot, r: ring.geometry.parameters.radius, speed: 0.4 + i * 0.25, off: i * 2 };
  });

  // ---------- Particles ----------
  const COUNT = 2200;
  const pos = new Float32Array(COUNT * 3);
  const col = new Float32Array(COUNT * 3);
  const red = new THREE.Color(0xff2b2b), white = new THREE.Color(0xf2efe9);
  for (let i = 0; i < COUNT; i++) {
    const r = 3 + Math.random() * 9;
    const th = Math.random() * Math.PI * 2;
    const ph = Math.acos(2 * Math.random() - 1);
    pos[i * 3] = r * Math.sin(ph) * Math.cos(th);
    pos[i * 3 + 1] = r * Math.sin(ph) * Math.sin(th) * 0.7;
    pos[i * 3 + 2] = r * Math.cos(ph) - 3;
    const c = Math.random() < 0.18 ? red : white;
    col.set([c.r, c.g, c.b], i * 3);
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  pGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const particles = new THREE.Points(pGeo, new THREE.PointsMaterial({
    size: 0.03, vertexColors: true, transparent: true, opacity: 0.8,
    blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  scene.add(particles);

  // ---------- Lights ----------
  const key = new THREE.PointLight(0xff2b2b, 30, 20);
  key.position.set(-3, 2, 4);
  scene.add(key);
  scene.add(new THREE.AmbientLight(0xffffff, 0.3));

  // ---------- State ----------
  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  let scroll = 0, intro = 0, baseX = 2.4, baseScale = 1, running = true;
  const clock = new THREE.Clock();

  window.addEventListener('pointermove', (e) => {
    mouse.tx = (e.clientX / window.innerWidth) * 2 - 1;
    mouse.ty = (e.clientY / window.innerHeight) * 2 - 1;
  });

  function resize() {
    const w = host.clientWidth, h = host.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const mobile = w < 860;
    baseX = mobile ? 0 : Math.min(2.8, camera.aspect * 1.3);
    baseScale = mobile ? 0.75 : 1;
  }
  resize();
  window.addEventListener('resize', resize);

  // Pause rendering when hero is off-screen
  new IntersectionObserver(([entry]) => { running = entry.isIntersecting; }).observe(host);

  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;
    if (!running) return;

    stripeUniforms.uTime.value += dt * (1 + scroll * 4);
    mouse.x += (mouse.tx - mouse.x) * 0.06;
    mouse.y += (mouse.ty - mouse.y) * 0.06;

    // intro: pole flies in from below and spins
    const e = 1 - Math.pow(1 - intro, 4);
    pole.rotation.y += dt * (0.4 + (1 - e) * 6);
    pole.rotation.x = mouse.y * 0.25;
    pole.rotation.z = -0.18 - mouse.x * 0.2;

    rig.position.x = baseX + mouse.x * 0.3 - scroll * 1.5;
    rig.position.y = -(1 - e) * 6 - scroll * 2.5 + Math.sin(t * 1.2) * 0.08;
    rig.rotation.z = scroll * 0.9;
    const s = baseScale * (0.6 + e * 0.4) * (1 + scroll * 0.4);
    rig.scale.setScalar(s);

    rings.forEach((r, i) => { r.rotation.z += dt * (0.2 + i * 0.15) * (i % 2 ? -1 : 1); });
    riders.forEach((d) => {
      const a = t * d.speed + d.off;
      d.dot.position.set(Math.cos(a) * d.r, Math.sin(a) * d.r, 0);
    });

    particles.rotation.y = t * 0.02 + mouse.x * 0.15;
    particles.rotation.x = mouse.y * 0.1;
    particles.position.y = scroll * 3;

    camera.position.x = mouse.x * 0.4;
    camera.position.y = -mouse.y * 0.3;
    camera.lookAt(0, 0, 0);

    renderer.render(scene, camera);
  });

  return {
    setScroll(p) { scroll = p; },
    setIntro(p) { intro = p; },
  };
}
