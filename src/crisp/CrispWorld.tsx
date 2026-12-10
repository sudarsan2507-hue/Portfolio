import { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { EffectComposer, Bloom } from '@react-three/postprocessing';
import * as THREE from 'three';

/*
 * The crisp view's 3D: one cloud of particles that changes shape as you scroll.
 * Each section of the page has a shape, in order:
 *   globe (highlights) → shield with a keyhole (internship areas: safety and security)
 *   → failure loop (GradeRAG internship) → double helix (hackathons) → energy bands (IEEE paper)
 *   → 80/10/10 split (Kaggle datasets) → galaxy (projects).
 * Pointing at an internship area or a project tints the cloud with that area's colour.
 * It sits behind the profile column on wide screens, and dims behind the text on phones.
 */

const N = 11000;

const vert = /* glsl */ `
  attribute vec3 aFrom;
  attribute vec3 aTo;
  attribute vec3 aColor;
  attribute float aRand;
  uniform float uMix;
  uniform float uTime;
  uniform float uSize;
  uniform float uPixel;
  uniform float uFade;
  uniform vec3 uTint;
  uniform float uTintAmt;
  varying vec3 vColor;
  varying float vFade;
  void main() {
    vFade = uFade;
    float lag = aRand * 0.4;
    float m = clamp((uMix - lag) / (1.0 - lag), 0.0, 1.0);
    m = m * m * (3.0 - 2.0 * m);
    vec3 p = mix(aFrom, aTo, m);
    // particles in flight swirl outward a little
    float flight = sin(m * 3.14159);
    p += flight * 0.6 * vec3(sin(aRand * 50.0 + uTime), cos(aRand * 37.0 + uTime), sin(aRand * 23.0));
    p += 0.035 * vec3(sin(uTime * 1.3 + aRand * 60.0), cos(uTime * 1.1 + aRand * 40.0), 0.0);
    // when tinted, the cloud breathes out a little
    p *= 1.0 + uTintAmt * 0.05 * (0.6 + 0.4 * sin(uTime * 2.4 + aRand * 6.0));
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uSize * uPixel * (0.6 + aRand * 0.8) / max(0.1, -mv.z);
    float lum = dot(aColor, vec3(0.299, 0.587, 0.114));
    vColor = mix(aColor, uTint * (0.35 + lum * 1.4), uTintAmt);
  }
`;

const frag = /* glsl */ `
  varying vec3 vColor;
  varying float vFade;
  void main() {
    float r = length(gl_PointCoord - 0.5);
    if (r > 0.5) discard;
    float a = smoothstep(0.5, 0.0, r);
    gl_FragColor = vec4(vColor * (0.55 + a) * vFade, a * vFade);
  }
`;

function rng(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

function shapes() {
  const R = rng(5);
  const golden = Math.PI * (3 - Math.sqrt(5));
  const make = (f: (i: number) => [number, number, number]) => {
    const a = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) a.set(f(i), i * 3);
    return a;
  };
  const globe = make((i) => {
    const y = 1 - (i / (N - 1)) * 2;
    const r = Math.sqrt(1 - y * y);
    const th = golden * i;
    const rad = 2.2 + (R() - 0.5) * 0.06;
    return [Math.cos(th) * r * rad, y * rad, Math.sin(th) * r * rad];
  });
  // a heater shield with a keyhole: safety and security
  const half = (y: number) => (y >= -0.1 ? 1.55 : 1.55 * Math.sqrt(Math.max(0, 1 - Math.pow((y + 0.1) / 2.0, 2))));
  const shield = make((i) => {
    const k = i % 10;
    if (k < 5) {
      // the rim: two walls and the top edge
      const t = R();
      if (k === 0) { const x = (t - 0.5) * 3.1; return [x, 1.65 + 0.12 * Math.cos(x * 1.1) + (R() - 0.5) * 0.05, (R() - 0.5) * 0.3]; }
      const y = 1.65 - t * 3.75;
      const side = k % 2 ? 1 : -1;
      return [side * half(y) + (R() - 0.5) * 0.06, y, (R() - 0.5) * 0.3];
    }
    if (k < 8) {
      // a domed face, sparser than the rim
      let x = 0, y = 0;
      for (let n = 0; n < 8; n++) { y = 1.6 - R() * 3.6; x = (R() * 2 - 1) * half(y); if (Math.abs(x) < half(y)) break; }
      const r2 = (x * x) / 2.4 + ((y - 0.1) * (y - 0.1)) / 4;
      return [x, y, 0.45 * (1 - Math.min(1, r2)) + (R() - 0.5) * 0.04];
    }
    // the keyhole, standing proud of the face
    if (R() < 0.55) { const a = R() * Math.PI * 2; const r = 0.34 + (R() - 0.5) * 0.05; return [Math.cos(a) * r, 0.45 + Math.sin(a) * r, 0.55]; }
    const y = 0.15 - R() * 0.85;
    const w = 0.12 + (0.15 - y) * 0.12;
    return [(R() < 0.5 ? -1 : 1) * w + (R() - 0.5) * 0.03, y, 0.55];
  });
  const knot = make(() => {
    const t = R() * Math.PI * 2;
    const r = 1.5 + 0.65 * Math.cos(3 * t);
    const j = 0.16;
    return [r * Math.cos(2 * t) + (R() - 0.5) * j, r * Math.sin(2 * t) + (R() - 0.5) * j, 0.65 * Math.sin(3 * t) + (R() - 0.5) * j];
  });
  const helix = make((i) => {
    const t = R();
    const y = (t - 0.5) * 5.4;
    const ang = t * Math.PI * 7;
    if (i % 5 === 0) {
      // rungs between the strands
      const k = R() * 2 - 1;
      return [Math.cos(ang) * 1.1 * k, y, Math.sin(ang) * 1.1 * k];
    }
    const strand = i % 2 ? 0 : Math.PI;
    return [Math.cos(ang + strand) * 1.1 + (R() - 0.5) * 0.08, y + (R() - 0.5) * 0.08, Math.sin(ang + strand) * 1.1];
  });
  const bands = make((i) => {
    const x = (R() - 0.5) * 5;
    const z = (R() - 0.5) * 1.8;
    const ec = x < -1 ? 0.5 : -0.4 + 1.6 * Math.exp(-(x + 1) / 0.5);
    if (x < -1.1 && i % 3 === 0) return [x, -0.4 - R() * 1.6, z]; // metal source sea
    return [x, (i % 2 ? ec : ec - 1.4) + (R() - 0.5) * 0.06, z];
  });
  const split = make((i) => {
    const u = (i % 10) / 10;
    const g = u < 0.8 ? 0 : u < 0.9 ? 1 : 2;
    const box = [
      { x: -0.9, w: 2.2, h: 2.6 },
      { x: 1.05, w: 0.55, h: 1.2 },
      { x: 1.85, w: 0.55, h: 1.2 },
    ][g];
    return [box.x + (R() - 0.5) * box.w, (R() - 0.5) * box.h - (g ? 0.7 : 0), (R() - 0.5) * 1.2];
  });
  const galaxy = make((i) => {
    const arm = i % 5;
    const r = Math.pow(R(), 0.7) * 3.2;
    const ang = (arm / 5) * Math.PI * 2 + r * 1.1;
    const s = 0.15 + r * 0.08;
    return [Math.cos(ang) * r + (R() - 0.5) * s, (R() - 0.5) * 0.25, Math.sin(ang) * r + (R() - 0.5) * s];
  });
  return [globe, shield, knot, helix, bands, split, galaxy];
}

/** Reads how far the page has scrolled through the sections marked with data-shape. */
function readProgress(count: number) {
  const els = Array.from(document.querySelectorAll<HTMLElement>('[data-shape]'));
  if (!els.length) return 0;
  const mid = window.innerHeight * 0.5;
  let idx = 0;
  for (let i = 0; i < els.length; i++) if (els[i].getBoundingClientRect().top <= mid) idx = i;
  const r = els[idx].getBoundingClientRect();
  const local = Math.min(1, Math.max(0, (mid - r.top) / Math.max(1, r.height)));
  const t = Math.min(1, Math.max(0, (local - 0.55) / 0.45));
  return Math.min(count - 1, idx + (idx < count - 1 ? t : 0));
}

function Cloud() {
  const all = useMemo(shapes, []);
  const { geom, mat } = useMemo(() => {
    const R = rng(9);
    const color = new Float32Array(N * 3);
    const rand = new Float32Array(N);
    const c = new THREE.Color();
    const palette = ['#22d3ee', '#7dd3fc', '#e6e9f2', '#94a3b8'];
    for (let i = 0; i < N; i++) {
      rand[i] = R();
      c.set(palette[Math.floor(R() * palette.length)]).multiplyScalar(0.45 + R() * 0.4);
      color.set([c.r, c.g, c.b], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(all[0].slice(), 3));
    g.setAttribute('aFrom', new THREE.BufferAttribute(all[0].slice(), 3));
    g.setAttribute('aTo', new THREE.BufferAttribute(all[1].slice(), 3));
    g.setAttribute('aColor', new THREE.BufferAttribute(color, 3));
    g.setAttribute('aRand', new THREE.BufferAttribute(rand, 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 50);
    const m = new THREE.ShaderMaterial({
      vertexShader: vert,
      fragmentShader: frag,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uTint: { value: new THREE.Color('#22d3ee') }, uTintAmt: { value: 0 }, uFade: { value: 0 }, uMix: { value: 0 }, uTime: { value: 0 }, uSize: { value: 22 }, uPixel: { value: Math.min(window.devicePixelRatio, 1.75) } },
    });
    return { geom: g, mat: m };
  }, [all]);

  const want = useRef<{ color: THREE.Color; amt: number }>({ color: new THREE.Color('#22d3ee'), amt: 0 });
  useEffect(() => {
    const on = (e: Event) => {
      const c = (e as CustomEvent<string | null>).detail;
      if (c) want.current.color.set(c);
      want.current.amt = c ? 0.62 : 0;
    };
    window.addEventListener('cx-tint', on);
    return () => window.removeEventListener('cx-tint', on);
  }, []);
  const seg = useRef(-1);
  const smooth = useRef(0);
  const group = useRef<THREE.Group>(null);
  const { viewport, size } = useThree();

  useFrame((state, dt) => {
    const target = readProgress(all.length);
    smooth.current += (target - smooth.current) * (1 - Math.exp(-Math.min(dt, 0.05) * 4));
    const p = smooth.current;
    const i = Math.min(all.length - 2, Math.floor(p));
    if (i !== seg.current) {
      seg.current = i;
      (geom.getAttribute('aFrom') as THREE.BufferAttribute).array.set(all[i]);
      (geom.getAttribute('aTo') as THREE.BufferAttribute).array.set(all[i + 1]);
      geom.getAttribute('aFrom').needsUpdate = true;
      geom.getAttribute('aTo').needsUpdate = true;
    }
    mat.uniforms.uMix.value = p - i;
    // on wide screens my portrait owns the slot at the top of the page; the cloud fades in after
    const fadeTarget = 1;
    mat.uniforms.uFade.value += (fadeTarget - mat.uniforms.uFade.value) * 0.12;
    mat.uniforms.uTime.value = state.clock.getElapsedTime();
    const k = 1 - Math.exp(-Math.min(dt, 0.05) * 5);
    (mat.uniforms.uTint.value as THREE.Color).lerp(want.current.color, k);
    mat.uniforms.uTintAmt.value += (want.current.amt - mat.uniforms.uTintAmt.value) * k;
    if (group.current) {
      const t = state.clock.getElapsedTime();
      group.current.rotation.y = t * 0.12 + state.pointer.x * 0.3;
      group.current.rotation.x = 0.25 + state.pointer.y * -0.15;
      // fill the empty slot in the profile column on wide screens; centre behind the text on phones
      const wide = size.width >= 960;
      const slot = document.querySelector<HTMLElement>('.cloud-slot');
      const r = slot?.getBoundingClientRect();
      if (wide && r && r.height > 40) {
        const cx = ((r.left + r.width / 2) / size.width - 0.5) * viewport.width;
        const cy = -((r.top + r.height / 2) / size.height - 0.5) * viewport.height;
        const fit = Math.min(r.width / size.width * viewport.width, r.height / size.height * viewport.height) / 5.2;
        group.current.position.x += (cx - group.current.position.x) * 0.15;
        group.current.position.y += (cy - group.current.position.y) * 0.15;
        const sc = group.current.scale.x + (Math.max(0.35, Math.min(1, fit)) - group.current.scale.x) * 0.15;
        group.current.scale.setScalar(sc);
      } else {
        group.current.position.set(0, 0, 0);
        group.current.scale.setScalar(0.95);
      }
    }
  });

  return (
    <group ref={group}>
      <points geometry={geom} material={mat} frustumCulled={false} />
      <Orbit />
    </group>
  );
}

/** A wire shell and two tilted rings, each carrying a satellite, turning around the cloud. */
function Orbit() {
  const shell = useRef<THREE.LineSegments>(null);
  const a = useRef<THREE.Group>(null);
  const b = useRef<THREE.Group>(null);
  const edges = useMemo(() => new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(3.35, 1)), []);
  useFrame((state) => {
    const t = state.clock.getElapsedTime();
    if (shell.current) shell.current.rotation.set(t * 0.05, -t * 0.22, 0);
    if (a.current) a.current.rotation.z = t * 0.5;
    if (b.current) b.current.rotation.z = -t * 0.36;
  });
  return (
    <>
      <lineSegments ref={shell} geometry={edges}>
        <lineBasicMaterial color="#22d3ee" transparent opacity={0.1} blending={THREE.AdditiveBlending} depthWrite={false} />
      </lineSegments>
      <group rotation={[1.25, 0.2, 0]}>
        <group ref={a}>
          <mesh><torusGeometry args={[3.7, 0.008, 6, 120]} /><meshBasicMaterial color="#94a3b8" transparent opacity={0.35} /></mesh>
          <mesh position={[3.7, 0, 0]}><sphereGeometry args={[0.09, 12, 12]} /><meshBasicMaterial color="#e6e9f2" /></mesh>
        </group>
      </group>
      <group rotation={[1.9, -0.5, 0]}>
        <group ref={b}>
          <mesh><torusGeometry args={[4.05, 0.008, 6, 120]} /><meshBasicMaterial color="#22d3ee" transparent opacity={0.35} /></mesh>
          <mesh position={[-4.05, 0, 0]}><sphereGeometry args={[0.07, 12, 12]} /><meshBasicMaterial color="#22d3ee" /></mesh>
        </group>
      </group>
    </>
  );
}

/** Faint dust at different depths across the whole page; it drifts past as you scroll. */
function Dust() {
  const ref = useRef<THREE.Points>(null);
  const geom = useMemo(() => {
    const R = rng(21);
    const n = 700;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) pos.set([(R() - 0.5) * 30, (R() - 0.5) * 60, -10 + R() * 14], i * 3);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return g;
  }, []);
  useFrame((state) => {
    if (!ref.current) return;
    const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const target = (window.scrollY / max) * 34 - 17;
    ref.current.position.y += (target - ref.current.position.y) * 0.08;
    ref.current.rotation.y = state.pointer.x * 0.04;
  });
  return (
    <points ref={ref} geometry={geom} frustumCulled={false}>
      <pointsMaterial color="#9fb4ff" size={0.05} sizeAttenuation transparent opacity={0.55} depthWrite={false} blending={THREE.AdditiveBlending} />
    </points>
  );
}

export default function CrispWorld() {
  // re-render once fonts and layout settle so the first frame reads the right section
  useEffect(() => {
    window.dispatchEvent(new Event('scroll'));
  }, []);
  return (
    <div className="crisp-world" aria-hidden>
      <Canvas camera={{ position: [0, 0, 9], fov: 50 }} dpr={[1, 1.75]} gl={{ antialias: false, alpha: true }}>
        <Dust />
        <Cloud />
        <EffectComposer>
          <Bloom intensity={0.45} luminanceThreshold={0.3} mipmapBlur />
        </EffectComposer>
      </Canvas>
    </div>
  );
}
