import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { EffectComposer, Bloom, ChromaticAberration, Noise, Vignette } from '@react-three/postprocessing';
import { BlendFunction } from 'postprocessing';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight } from 'lucide-react';
import * as THREE from 'three';

/*
 * The entrance. 18,000 particles form a living core. Hovering "Crisp" folds them into an ordered
 * lattice; hovering "Detailed" spreads them into a galaxy. Choosing one warps every particle past
 * the camera, and the chosen view fades in behind.
 * All motion runs in the vertex shader, so it stays smooth on ordinary laptops.
 */

export type ViewMode = 'crisp' | 'detailed';

const N = 18000;

/** Shared between the particles, the camera and the lens: how far the warp has gone. */
const gfx = { warp: 0 };
const REDUCED = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
/** The cold open plays once per visit, never when the gate is only the transition between views. */
function shouldPlayIntro() {
  if (REDUCED) return false;
  try { return !sessionStorage.getItem('gate-intro'); } catch { return true; }
}
const INTRO = 3.2; // seconds
/** The Blender film (public/intro): plays instead of the code cold open when the connection can carry it. */
function filmOK() {
  if (REDUCED) return false;
  const c = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  return !(c && (c.saveData || /(^|-)2g$/.test(c.effectiveType ?? '')));
}

const vert = /* glsl */ `
  attribute vec3 aIdle;
  attribute vec3 aCrisp;
  attribute vec3 aDetail;
  attribute vec3 aColor;
  attribute float aRand;
  uniform float uTime;
  uniform float uMorph;
  uniform float uWarp;
  uniform float uSize;
  uniform float uPixel;
  varying vec3 vColor;
  varying float vFade;
  mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
  void main() {
    vec3 p = aIdle;
    // the core breathes
    p += 0.14 * vec3(sin(uTime * 0.7 + aRand * 40.0), cos(uTime * 0.9 + aRand * 31.0), sin(uTime * 0.6 + aRand * 17.0));
    float c = smoothstep(0.0, 1.0, max(-uMorph, 0.0));
    float d = smoothstep(0.0, 1.0, max(uMorph, 0.0));
    // each particle leaves on its own schedule, so the morph ripples instead of snapping
    float lag = aRand * 0.35;
    c = clamp((c - lag) / (1.0 - lag), 0.0, 1.0);
    d = clamp((d - lag) / (1.0 - lag), 0.0, 1.0);
    p = mix(p, aCrisp, c);
    p = mix(p, aDetail, d);
    p.xz = rot(uTime * 0.09 + d * 0.6) * p.xz;
    p.yz = rot(0.35 - c * 0.15) * p.yz;
    // warp: everything streams toward and past the camera
    float w = uWarp * uWarp;
    p.xy *= 1.0 + w * (1.2 + aRand * 2.0);
    p.z += w * (6.0 + aRand * 70.0);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uSize * uPixel * (0.55 + aRand * 0.9) * (1.0 + w * 4.0) / max(0.1, -mv.z);
    vColor = aColor;
    vFade = 1.0 - smoothstep(0.75, 1.0, uWarp);
  }
`;

const frag = /* glsl */ `
  varying vec3 vColor;
  varying float vFade;
  void main() {
    float r = length(gl_PointCoord - 0.5);
    if (r > 0.5) discard;
    float a = smoothstep(0.5, 0.0, r);
    gl_FragColor = vec4(vColor * (0.6 + a), a * vFade);
  }
`;

function rng(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

function buildShapes() {
  const R = rng(11);
  const idle = new Float32Array(N * 3);
  const crisp = new Float32Array(N * 3);
  const detail = new Float32Array(N * 3);
  const color = new Float32Array(N * 3);
  const rand = new Float32Array(N);
  const c = new THREE.Color();
  const palette = ['#22d3ee', '#a78bfa', '#f472b6', '#fbbf24', '#34d399'];
  const golden = Math.PI * (3 - Math.sqrt(5));

  for (let i = 0; i < N; i++) {
    rand[i] = R();
    const u = R();
    // ---- idle: a folded shell, three orbit rings and a bright core
    let x: number, y: number, z: number;
    if (u < 0.55) {
      const k = i / (N * 0.55);
      const yy = 1 - k * 2;
      const rr = Math.sqrt(Math.max(0, 1 - yy * yy));
      const th = golden * i;
      const fold = 2.25 + 0.35 * Math.sin(th * 3 + yy * 6) * Math.cos(yy * 5);
      x = Math.cos(th) * rr * fold;
      y = yy * fold;
      z = Math.sin(th) * rr * fold;
      c.set('#22d3ee').lerp(new THREE.Color('#a78bfa'), (yy + 1) / 2);
    } else if (u < 0.85) {
      const ring = Math.floor(R() * 3);
      const a = R() * Math.PI * 2;
      const rad = 3.3 + ring * 0.45 + (R() - 0.5) * 0.12;
      const tilt = [0.4, -0.9, 1.4][ring];
      const px = Math.cos(a) * rad;
      const pz = Math.sin(a) * rad;
      x = px;
      y = pz * Math.sin(tilt);
      z = pz * Math.cos(tilt);
      c.set(['#f472b6', '#fbbf24', '#34d399'][ring]);
    } else {
      const v = new THREE.Vector3().randomDirection().multiplyScalar(Math.pow(R(), 2.2) * 1.1);
      x = v.x; y = v.y; z = v.z;
      c.set('#ffffff').lerp(new THREE.Color('#a5f3fc'), R());
    }
    idle.set([x, y, z], i * 3);
    c.multiplyScalar(0.75 + R() * 0.45);
    color.set([c.r, c.g, c.b], i * 3);

    // ---- crisp: an ordered lattice cube, points on its edges and a grid on its faces
    const s = 2.1;
    const face = Math.floor(R() * 6);
    const onEdge = R() < 0.45;
    let a1 = Math.round((R() * 2 - 1) * 8) / 8;
    let a2 = Math.round((R() * 2 - 1) * 8) / 8;
    if (onEdge) {
      a2 = R() < 0.5 ? -1 : 1;
      a1 = R() * 2 - 1;
    }
    const f = [
      [1, a1, a2], [-1, a1, a2], [a1, 1, a2], [a1, -1, a2], [a1, a2, 1], [a1, a2, -1],
    ][face];
    crisp.set([f[0] * s, f[1] * s, f[2] * s], i * 3);

    // ---- detailed: a five-arm spiral galaxy
    const arm = i % 5;
    const r = Math.pow(R(), 0.65) * 7;
    const ang = (arm / 5) * Math.PI * 2 + r * 0.75;
    const spread = 0.3 + r * 0.09;
    detail.set([Math.cos(ang) * r + (R() - 0.5) * spread, (R() - 0.5) * (0.5 - r * 0.04), Math.sin(ang) * r + (R() - 0.5) * spread], i * 3);
    if (u > 0.85) {
      // keep the core particles white in every shape
    } else if (R() < 0.4) {
      c.set(palette[arm]).multiplyScalar(0.8 + R() * 0.4);
      color.set([c.r, c.g, c.b], i * 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(idle.slice(), 3));
  g.setAttribute('aIdle', new THREE.BufferAttribute(idle, 3));
  g.setAttribute('aCrisp', new THREE.BufferAttribute(crisp, 3));
  g.setAttribute('aDetail', new THREE.BufferAttribute(detail, 3));
  g.setAttribute('aColor', new THREE.BufferAttribute(color, 3));
  g.setAttribute('aRand', new THREE.BufferAttribute(rand, 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 100);
  return g;
}

function Particles({ hover, warpTo, onWarpDone }: { hover: ViewMode | null; warpTo: ViewMode | null; onWarpDone: () => void }) {
  const geom = useMemo(buildShapes, []);
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: vert,
        fragmentShader: frag,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uTime: { value: 0 },
          uMorph: { value: 0 },
          uWarp: { value: 0 },
          uSize: { value: 26 },
          uPixel: { value: Math.min(window.devicePixelRatio, 1.75) },
        },
      }),
    [],
  );
  const done = useRef(false);
  const warpStart = useRef<number | null>(null);
  const group = useRef<THREE.Group>(null);

  useFrame((state, dt) => {
    const u = mat.uniforms;
    const t = state.clock.getElapsedTime();
    u.uTime.value = t;
    const target = warpTo ?? hover;
    const goal = target === 'crisp' ? -1 : target === 'detailed' ? 1 : 0;
    u.uMorph.value += (goal - u.uMorph.value) * (1 - Math.exp(-Math.min(dt, 0.05) * (warpTo ? 5 : 2.6)));
    if (warpTo) {
      if (warpStart.current === null) warpStart.current = t;
      // let the shape settle for a moment, then warp
      const k = Math.min(1, Math.max(0, (t - warpStart.current - 0.35) / 1.0));
      u.uWarp.value = k;
      gfx.warp = k;
      if (k >= 1 && !done.current) {
        done.current = true;
        onWarpDone();
      }
    }
    if (group.current) {
      group.current.rotation.y += (state.pointer.x * 0.35 - group.current.rotation.y) * 0.04;
      group.current.rotation.x += (-state.pointer.y * 0.2 - group.current.rotation.x) * 0.04;
    }
  });

  return (
    <group ref={group}>
      <points geometry={geom} material={mat} frustumCulled={false} />
    </group>
  );
}

function Stars() {
  const geom = useMemo(() => {
    const n = 2500;
    const a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) a.set([(Math.random() - 0.5) * 80, (Math.random() - 0.5) * 50, -10 - Math.random() * 40], i * 3);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(a, 3));
    return g;
  }, []);
  return (
    <points geometry={geom}>
      <pointsMaterial size={0.06} color="#8ea2d6" transparent opacity={0.55} sizeAttenuation />
    </points>
  );
}

/** The camera: a long push-in for the opening, a slow breath, a lean toward the view you hover, a wide lens on warp. */
function CameraRig({ intro, hover }: { intro: boolean; hover: ViewMode | null }) {
  const { camera } = useThree();
  const lean = useRef(0);
  useFrame((state) => {
    const t = state.clock.getElapsedTime();
    const k = intro ? Math.min(1, t / (INTRO - 0.4)) : 1;
    const e = 1 - Math.pow(1 - k, 3);
    lean.current += ((hover === 'crisp' ? -0.7 : hover === 'detailed' ? 0.7 : 0) - lean.current) * 0.03;
    const breath = REDUCED ? 0 : 1;
    camera.position.set(lean.current + Math.sin(t * 0.5) * 0.08 * breath, 0.4 + Math.sin(t * 0.8) * 0.06 * breath, 9.5 + (1 - e) * 16);
    camera.lookAt(lean.current * 0.4, 0, 0);
    const cam = camera as THREE.PerspectiveCamera;
    // a dolly zoom on the way in, then a wide lens as the warp starts
    cam.fov = 50 - (1 - e) * 22 + gfx.warp * 30;
    cam.updateProjectionMatrix();
  });
  return null;
}

/** A thin anamorphic flare across the core, the way a film lens catches a bright light. */
function Flare() {
  const a = useRef<THREE.Mesh>(null);
  const b = useRef<THREE.Mesh>(null);
  useFrame((state) => {
    const t = state.clock.getElapsedTime();
    const o = (0.32 + Math.sin(t * 0.9) * 0.1) * (1 - gfx.warp);
    if (a.current) { (a.current.material as THREE.MeshBasicMaterial).opacity = o; a.current.scale.x = 1 + Math.sin(t * 0.6) * 0.08 + gfx.warp * 2; }
    if (b.current) (b.current.material as THREE.MeshBasicMaterial).opacity = o * 0.5;
  });
  return (
    <group>
      <mesh ref={a}><planeGeometry args={[10, 0.03]} /><meshBasicMaterial color="#7dd3fc" transparent blending={THREE.AdditiveBlending} depthWrite={false} /></mesh>
      <mesh ref={b}><planeGeometry args={[7, 0.12]} /><meshBasicMaterial color="#a5f3fc" transparent blending={THREE.AdditiveBlending} depthWrite={false} /></mesh>
    </group>
  );
}

/** Grain, vignette and colour fringing; the fringing spikes during the warp. */
function Lens() {
  const ca = useMemo(() => new THREE.Vector2(), []);
  useFrame(() => {
    const o = 0.0007 + gfx.warp * 0.006;
    ca.set(o, o * 0.6);
  });
  return (
    <>
      <ChromaticAberration offset={ca} radialModulation={false} modulationOffset={0} />
      <Noise blendFunction={BlendFunction.MULTIPLY} opacity={0.22} />
      <Vignette offset={0.25} darkness={0.8} />
    </>
  );
}

/** Viewfinder marks, REC and a running timecode. */
function Viewfinder({ on }: { on: boolean }) {
  const tc = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    let raf = 0;
    const t0 = performance.now();
    const loop = (now: number) => {
      const fr = Math.floor(((now - t0) / 1000) * 24);
      if (tc.current) tc.current.textContent = [Math.floor(fr / 86400), Math.floor(fr / 1440) % 60, Math.floor(fr / 24) % 60, fr % 24].map((x) => String(x).padStart(2, '0')).join(':');
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);
  return (
    <div className={`cine-vf gate-vf ${on ? 'on' : ''}`} aria-hidden>
      <i className="tl" /><i className="tr" /><i className="bl" /><i className="br" />
      <span className="rec">REC</span>
      <span className="ch"><b>SCENE 00</b><br />ENTRANCE · TAKE 01</span>
      <span ref={tc} className="tc" />
      <span className="lens">ANAMORPHIC · 2.39 : 1</span>
    </div>
  );
}

/** Small live previews of each view, drawn in CSS so they stay crisp at any size. */
function CrispPreview() {
  return (
    <span className="pv pv-crisp" aria-hidden>
      <i className="pv-col"><b /><b /><b /></i>
      <i className="pv-main"><b /><b /><b /><b className="pv-grid" /></i>
    </span>
  );
}
function DetailedPreview() {
  return (
    <span className="pv pv-detailed" aria-hidden>
      {['Research', 'IEEE paper', 'Agent safety', 'Sensing', 'Dataset', 'Universe'].map((c, i) => (
        <i key={c} style={{ ['--i' as string]: i }}>{c}</i>
      ))}
    </span>
  );
}

/**
 * interactive: show the chooser. When false the gate is only used as the 3D transition
 * between views. warpTo starts the warp; onWarpDone fires once particles have streamed past.
 */
export default function Gate({
  interactive,
  warpTo,
  fading,
  onChoose,
  onWarpDone,
}: {
  interactive: boolean;
  warpTo: ViewMode | null;
  fading: boolean;
  onChoose: (m: ViewMode) => void;
  onWarpDone: () => void;
}) {
  const [hover, setHover] = useState<ViewMode | null>(null);
  const [shown, setShown] = useState(false);
  // the cold open: black slit, a credit line, the camera pushing in from far away
  // first visit: the Blender film if it can play, else the code cold open
  const [film, setFilm] = useState(() => interactive && shouldPlayIntro() && filmOK());
  const [intro, setIntro] = useState(() => interactive && !film && shouldPlayIntro());
  const [introOn] = useState(intro);
  useEffect(() => {
    if (film) try { sessionStorage.setItem('gate-intro', '1'); } catch { /* private mode */ }
  }, [film]);
  useEffect(() => {
    if (!intro) return;
    try { sessionStorage.setItem('gate-intro', '1'); } catch { /* private mode */ }
    const t = window.setTimeout(() => setIntro(false), INTRO * 1000);
    const skip = () => setIntro(false);
    window.addEventListener('keydown', skip);
    return () => { window.clearTimeout(t); window.removeEventListener('keydown', skip); };
  }, [intro]);
  const delay = introOn ? INTRO - 0.5 : 0;
  useEffect(() => {
    const id = requestAnimationFrame(() => setShown(true));
    return () => cancelAnimationFrame(id);
  }, []);

  const choices: { id: ViewMode; kicker: string; title: string; body: string }[] = [
    { id: 'crisp', kicker: '2-minute read', title: 'Crisp', body: 'My top six projects, achievements, internship, paper and dataset on one page.' },
    { id: 'detailed', kicker: 'The full 3D journey', title: 'Detailed', body: 'Fly through all 34 projects, chapter by chapter, with a 3D scene for each.' },
  ];

  return (
    <div className={`gate ${shown && !fading ? 'in' : ''} ${warpTo ? 'warping' : ''} ${intro ? 'intro' : ''}`} aria-hidden={!interactive}>
      <Canvas camera={{ position: [0, 0.4, 9.5], fov: 50 }} dpr={[1, 1.75]} gl={{ antialias: false, powerPreference: 'high-performance' }}>
        <color attach="background" args={['#05060c']} />
        <CameraRig intro={introOn} hover={hover} />
        <Stars />
        <Flare />
        <Particles hover={hover} warpTo={warpTo} onWarpDone={onWarpDone} />
        <EffectComposer>
          <Bloom intensity={1.25} luminanceThreshold={0.12} luminanceSmoothing={0.35} mipmapBlur />
          <Lens />
        </EffectComposer>
      </Canvas>

      {/* letterbox: closed to a slit for the opening, closing again on warp */}
      <div className="gate-bar top" aria-hidden />
      <div className="gate-bar bottom" aria-hidden />
      {introOn && (
        <div className="gate-credit" aria-hidden>
          <span>VIT Chennai · 2026</span>
          <b>A portfolio in two cuts</b>
        </div>
      )}
      {intro && <button className="gate-skip" onClick={() => setIntro(false)}>Skip intro</button>}
      {interactive && <Viewfinder on={!intro && !film && !warpTo} />}
      <AnimatePresence>{film && <Film key="film" onEnd={() => setFilm(false)} />}</AnimatePresence>
      {warpTo && (
        <div className="cine-card gate-card" aria-hidden>
          <div><b>{warpTo === 'crisp' ? 'Crisp' : 'Detailed'}</b><span>{warpTo === 'crisp' ? 'The two-minute cut' : 'The full journey'}</span></div>
        </div>
      )}

      {interactive && !film && (
        <div className="gate-ui">
          <motion.header initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: delay + 0.2, duration: 0.8 }} className="gate-head">
            <p className="gate-eyebrow">CSE (AI &amp; ML) · VIT Chennai</p>
            <h1 className="gate-name">Sudarsan <span>Ravichandran</span></h1>
            <p className="gate-tag">I build AI that learns from <em>its mistakes.</em></p>
          </motion.header>

          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: delay + 0.55, duration: 1 }} className={`gate-choices ${hover ? 'has-' + hover : ''}`} role="group" aria-label="Choose a view">
            {choices.map((c, i) => (
              <motion.button
                key={c.id}
                initial={{ opacity: 0, x: i === 0 ? -40 : 40 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: delay + 0.6 + i * 0.1, duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
                className={`gate-choice ${c.id} ${hover === c.id ? 'on' : ''}`}
                onPointerEnter={() => setHover(c.id)}
                onPointerLeave={() => setHover(null)}
                onFocus={() => setHover(c.id)}
                onBlur={() => setHover(null)}
                onClick={() => onChoose(c.id)}
                disabled={!!warpTo}
              >
                <span className="gc-kicker"><span className="gc-num">0{i + 1}</span>{c.kicker}</span>
                <span className="gc-title" data-text={c.title}>{c.title}</span>
                <span className="gc-body">{c.body}</span>
                {c.id === 'crisp' ? <CrispPreview /> : <DetailedPreview />}
                <span className="gc-go">Enter <ArrowRight className="h-4 w-4" /></span>
              </motion.button>
            ))}
            <span className="gate-or" aria-hidden>or</span>
          </motion.div>
          <p className="gate-hint">Hover or tap a view to preview it. You can switch at any time.</p>
        </div>
      )}
    </div>
  );
}

/**
 * "Forged": an 8-second film rendered in Blender. Chrome shards slam into the name behind a molten
 * sweep, then a cyan dissolve shatters it into the particles of this gate's core, landing on the live
 * camera so the film fades into the real scene.
 * Ends on its own, on a key, on Skip, or if it cannot start in time.
 */
function Film({ onEnd }: { onEnd: () => void }) {
  const v = useRef<HTMLVideoElement>(null);
  const done = useRef(false);
  const end = useRef(onEnd);
  end.current = onEnd;
    useEffect(() => {
    const finish = () => { if (!done.current) { done.current = true; end.current(); } };
    const stall = window.setTimeout(() => { if (!v.current || v.current.currentTime < 0.05) finish(); }, 2500);
    const cap = window.setTimeout(finish, 12000);
    const key = () => finish();
    window.addEventListener('keydown', key);
    v.current?.play().catch(finish);
    return () => { window.clearTimeout(stall); window.clearTimeout(cap); window.removeEventListener('keydown', key); };
  }, []);
  const base = `${import.meta.env.BASE_URL}intro/forge`;
  const finish = () => { if (!done.current) { done.current = true; onEnd(); } };
  return (
    <motion.div className="gate-film" initial={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 1.1, ease: [0.4, 0, 0.2, 1] }}>
      <video ref={v} muted playsInline autoPlay preload="auto" onEnded={finish} onError={finish} aria-hidden>
        <source src={`${base}.webm`} type="video/webm" />
        <source src={`${base}.mp4`} type="video/mp4" />
      </video>
      <button className="gate-skip" onClick={finish}>Skip intro</button>
    </motion.div>
  );
}

