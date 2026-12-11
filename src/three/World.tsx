import { useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { EffectComposer, Bloom, ChromaticAberration, Noise, Vignette } from '@react-three/postprocessing';
import { BlendFunction } from 'postprocessing';
import { cine } from './cine';
import * as THREE from 'three';
import { scroll, STATIONS, stationPos, stationSide, UNIVERSE_INDEX } from './store';
import SearchGraph, { type SearchStats } from './stations/SearchGraph';
import { BandDiagram, CSIField, FailureLoop, Galaxy, InjectionVortex, DatasetFlow, StackAtom, StationIndex } from './stations/Stations';

const idx = (id: (typeof STATIONS)[number]) => STATIONS.indexOf(id);

function cameraPose(i: number, wide: boolean) {
  const p = stationPos(i);
  const side = stationSide(i);
  const off = wide ? 4.4 : 0;
  const dist = wide ? 11 : 15;
  if (STATIONS[i] === 'contact') {
    return { pos: p.clone().add(new THREE.Vector3(0, 3.5, 11)), look: p.clone().add(new THREE.Vector3(0, -0.5, 0)) };
  }
  return {
    pos: p.clone().add(new THREE.Vector3(-side * off, 0.6, dist)),
    look: p.clone().add(new THREE.Vector3(-side * off, 0, 0)),
  };
}

function CameraRig({ reduced }: { reduced: boolean }) {
  const { camera, size } = useThree();
  const look = useRef(new THREE.Vector3());
  const smoothP = useRef(scroll.progress);
  const roll = useRef(0);
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const la = new THREE.Vector3();
  const lb = new THREE.Vector3();
  useFrame((state, dt) => {
    const wide = size.width >= 900;
    // Ease toward the scroll position so fast scrolls still glide.
    const k = reduced ? 1 : 1 - Math.exp(-Math.min(dt, 0.05) * 4);
    const before = smoothP.current;
    smoothP.current += (scroll.progress - smoothP.current) * k;
    cine.vel += (Math.abs(smoothP.current - before) / Math.max(dt, 1e-3) - cine.vel) * 0.12;
    const p = smoothP.current;
    const i = Math.min(STATIONS.length - 2, Math.floor(p));
    const t = Math.min(1, Math.max(0, p - i));
    const e = t * t * (3 - 2 * t);
    const A = cameraPose(i, wide);
    const B = cameraPose(i + 1, wide);
    a.copy(A.pos).lerp(B.pos, e);
    // Swoop: rise and pull back mid-flight for a sense of travel.
    const swoop = Math.sin(e * Math.PI);
    a.y += swoop * 2.2;
    a.z += swoop * 4;
    la.copy(A.look);
    lb.copy(B.look);
    la.lerp(lb, e);
    // Subtle parallax from the pointer.
    if (!reduced) {
      a.x += state.pointer.x * 0.5;
      a.y += state.pointer.y * 0.3;
    }
    // the film layer: a hand-held breath, a bank into each turn, a lens that widens in flight.
    // It fades in once you leave the hero, so the opening screen is unchanged.
    const away = reduced ? 0 : Math.min(1, p * 2.5);
    cine.swoop = swoop;
    cine.away = away;
    if (away > 0) {
      a.x += Math.sin(state.clock.elapsedTime * 0.7) * 0.06 * away;
      a.y += Math.sin(state.clock.elapsedTime * 1.1) * 0.05 * away;
    }
    camera.position.copy(a);
    look.current.lerp(la, 0.25);
    if (look.current.lengthSq() === 0) look.current.copy(la);
    camera.lookAt(look.current);
    const dir = B.pos.x - A.pos.x;
    roll.current += (-Math.sign(dir) * swoop * 0.13 * away - roll.current) * 0.08;
    camera.rotateZ(roll.current);
    const cam = camera as THREE.PerspectiveCamera;
    const fov = 50 + (Math.min(14, cine.vel * 9) + swoop * 4 - (1 - swoop) * 2) * away;
    cam.fov += (fov - cam.fov) * 0.08;
    cam.updateProjectionMatrix();
    cine.fov = cam.fov;
  });
  return null;
}

/** Star dust along the whole flight path, so travel between stations reads as motion. */
function Corridor() {
  const geom = useMemo(() => {
    const n = 6000;
    const arr = new Float32Array(n * 3);
    const c = new Float32Array(n * 3);
    const end = -STATIONS.length * 24;
    const tint = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const z = 20 + Math.random() * (end - 40);
      arr.set([(Math.random() - 0.5) * 60, (Math.random() - 0.5) * 36, z], i * 3);
      tint.set(['#8ea2d6', '#a78bfa', '#22d3ee', '#ffffff'][i % 4]).multiplyScalar(0.4 + Math.random() * 0.5);
      c.set([tint.r, tint.g, tint.b], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    return g;
  }, []);
  // the same stars as lines that stretch with the camera's speed
  const streak = useMemo(() => {
    const pos = geom.getAttribute('position').array as Float32Array;
    const col = geom.getAttribute('color').array as Float32Array;
    const n = pos.length / 3;
    const lp = new Float32Array(n * 6), lc = new Float32Array(n * 6), le = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      lp.set([pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2], pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]], i * 6);
      lc.set([col[i * 3], col[i * 3 + 1], col[i * 3 + 2], col[i * 3], col[i * 3 + 1], col[i * 3 + 2]], i * 6);
      le.set([0, 1], i * 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(lp, 3));
    g.setAttribute('color', new THREE.BufferAttribute(lc, 3));
    g.setAttribute('aEnd', new THREE.BufferAttribute(le, 1));
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uS: { value: 0 } },
      vertexShader: 'attribute float aEnd;attribute vec3 color;uniform float uS;varying vec3 vC;varying float vE;void main(){vec3 p=position;p.z+=aEnd*uS;vC=color;vE=aEnd;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',
      fragmentShader: 'varying vec3 vC;varying float vE;void main(){gl_FragColor=vec4(vC,(1.-vE)*.8);}',
    });
    return { g, m };
  }, [geom]);
  const lines = useRef<THREE.LineSegments>(null);
  useFrame(() => {
    const s = Math.min(6, cine.vel * 5) * cine.away;
    streak.m.uniforms.uS.value = s;
    if (lines.current) lines.current.visible = s > 0.05;
  });
  return (
    <>
      <points geometry={geom}>
        <pointsMaterial size={0.06} vertexColors sizeAttenuation transparent opacity={0.8} />
      </points>
      <lineSegments ref={lines} geometry={streak.g} material={streak.m} visible={false} />
    </>
  );
}

/** Grain, vignette and colour fringing that grow with speed, faded in after the hero. */
function FilmLayer({ reduced }: { reduced: boolean }) {
  const ca = useMemo(() => new THREE.Vector2(0, 0), []);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const noise = useRef<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const vig = useRef<any>(null);
  useFrame(() => {
    const a = reduced ? 0 : cine.away;
    const o = (0.0006 + Math.min(0.003, cine.vel * 0.002)) * a;
    ca.set(o, o * 0.6);
    if (noise.current) noise.current.blendMode.opacity.value = 0.45 * a;
    if (vig.current) vig.current.darkness = 0.75 * a;
  });
  return (
    <>
      <ChromaticAberration offset={ca} radialModulation={false} modulationOffset={0} />
      <Noise ref={noise} premultiply blendFunction={BlendFunction.SOFT_LIGHT} opacity={0} />
      <Vignette ref={vig} offset={0.25} darkness={0} />
    </>
  );
}

function Station({ i, children, scale = 1 }: { i: number; children: React.ReactNode; scale?: number }) {
  const { size } = useThree();
  const s = size.width < 600 ? scale * 0.78 : scale;
  return (
    <StationIndex.Provider value={i}>
      <group position={stationPos(i)} scale={s}>
        {children}
      </group>
    </StationIndex.Provider>
  );
}

/** Hides the world while the separate, interactive universe canvas is on screen. */
function Visibility({ wrap }: { wrap: React.RefObject<HTMLDivElement | null> }) {
  useFrame(() => {
    if (!wrap.current) return;
    const d = Math.abs(scroll.progress - UNIVERSE_INDEX);
    wrap.current.style.opacity = String(Math.min(1, Math.max(0, (d - 0.15) / 0.5)));
  });
  return null;
}

export default function World({ onStats, reduced }: { onStats: (s: SearchStats) => void; reduced: boolean }) {
  const wrap = useRef<HTMLDivElement>(null);
  return (
    <div ref={wrap} className="world-bg pointer-events-none fixed inset-0 z-0" aria-hidden>
      <Canvas camera={{ position: [0, 0, 10], fov: 50, near: 0.1, far: 400 }} dpr={[1, 1.6]} gl={{ antialias: true, alpha: false, powerPreference: 'high-performance' }}>
        <color attach="background" args={['#06070d']} />
        <fog attach="fog" args={['#06070d', 15, 33]} />
        <ambientLight intensity={0.5} />
        <directionalLight position={[6, 10, 8]} intensity={1.4} />
        <pointLight position={[-6, 4, -40]} intensity={60} color="#a78bfa" />
        <CameraRig reduced={reduced} />
        <Visibility wrap={wrap} />
        <Corridor />
        <Station i={idx('top')} scale={0.86}><SearchGraph onStats={onStats} reduced={reduced} index={idx('top')} /></Station>
        <Station i={idx('research')} scale={1.15}><FailureLoop index={idx('research')} /></Station>
        <Station i={idx('paper')} scale={0.85}><BandDiagram index={idx('paper')} /></Station>
        <Station i={idx('safety')} scale={0.85}><InjectionVortex index={idx('safety')} /></Station>
        <Station i={idx('sensing')} scale={0.72}><CSIField index={idx('sensing')} /></Station>
        <Station i={idx('data')} scale={1}><DatasetFlow index={idx('data')} /></Station>
        <Station i={idx('products')} scale={0.85}><StackAtom index={idx('products')} /></Station>
        <Station i={idx('contact')}><Galaxy index={idx('contact')} /></Station>
        <EffectComposer>
          <Bloom intensity={1.1} luminanceThreshold={0.18} luminanceSmoothing={0.3} mipmapBlur />
          <FilmLayer reduced={reduced} />
        </EffectComposer>
      </Canvas>
    </div>
  );
}
