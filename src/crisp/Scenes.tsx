import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Edges } from '@react-three/drei';
import { EffectComposer, Bloom, Vignette, Noise, ChromaticAberration } from '@react-three/postprocessing';
import { BlendFunction } from 'postprocessing';
import * as THREE from 'three';
import { DOMAINS, PROJECTS } from '../data/projects';

/*
 * Live 3D versions of the crisp view's figures. Each scene shows how one piece of the work behaves:
 * the mistake loop, Choketap's gates, GradeRAG's mistake graph, the ISIC split and the project map.
 * One canvas per figure, rendered only while it is on screen.
 */

const CYAN = new THREE.Color('#22d3ee');
const RED = new THREE.Color('#ff4d5e');
const AMBER = new THREE.Color('#fbbf24');
const GREEN = new THREE.Color('#34d399');
const DIM = new THREE.Color('#334155');
const tmp = new THREE.Object3D();
const easeInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

/** Labels are plain DOM on a layer above the canvas, placed each frame where their 3D point lands. */
const Overlay = createContext<HTMLDivElement | null>(null);
const v3 = new THREE.Vector3();

function Label({ at, children, tone = '', refEl }: { at: [number, number, number]; children: ReactNode; tone?: string; refEl?: React.MutableRefObject<HTMLDivElement | null> }) {
  const host = useContext(Overlay);
  const g = useRef<THREE.Group>(null);
  const el = useMemo(() => document.createElement('div'), []);
  const root = useRef<Root | null>(null);
  const { camera, size } = useThree();
  useLayoutEffect(() => {
    if (!host) return;
    host.appendChild(el);
    root.current = createRoot(el);
    if (refEl) refEl.current = el;
    return () => {
      const r = root.current;
      root.current = null;
      el.remove();
      queueMicrotask(() => r?.unmount());
    };
  }, [host, el, refEl]);
  useEffect(() => { el.className = `s3-label ${tone}`; root.current?.render(children); });
  useFrame(() => {
    if (!g.current) return;
    // hide labels whose scene is not on stage
    let o: THREE.Object3D | null = g.current, shown = true;
    while (o) { if (!o.visible) { shown = false; break; } o = o.parent; }
    el.style.display = shown ? '' : 'none';
    if (!shown) return;
    g.current.getWorldPosition(v3).project(camera);
    el.style.transform = `translate(${((v3.x + 1) / 2) * size.width}px, ${((1 - v3.y) / 2) * size.height}px) translate(-50%, -50%)`;
  });
  return <group ref={g} position={at} />;
}

/** Camera that leans a little toward the pointer, so the scene reads as a real space. */
function Rig({ z = 9 }: { z?: number }) {
  const { camera, pointer, size } = useThree();
  useFrame((_, dt) => {
    const fit = z * Math.min(2.2, Math.max(0.84, 1.6 / (size.width / size.height))); // close in on wide panels, pull back on narrow ones
    camera.position.x += (pointer.x * 0.9 - camera.position.x) * Math.min(1, dt * 2);
    camera.position.y += (pointer.y * 0.6 + 0.4 - camera.position.y) * Math.min(1, dt * 2);
    camera.position.z = fit;
    camera.lookAt(0, 0, 0);
  });
  return null;
}

/* ---------------- Fig 1: the loop ---------------- */
function LoopScene() {
  const curve = useMemo(() => {
    const pts = Array.from({ length: 64 }, (_, i) => {
      const a = (i / 64) * Math.PI * 2 + Math.PI / 2;
      return new THREE.Vector3(Math.cos(a) * 3.1, Math.sin(a) * 1.9, Math.sin(a * 2) * 0.35);
    });
    return new THREE.CatmullRomCurve3(pts, true);
  }, []);
  const tube = useMemo(() => new THREE.TubeGeometry(curve, 200, 0.025, 8, true), [curve]);
  const stops = [0, 0.25, 0.5, 0.75].map((t) => curve.getPointAt(t));
  const colors = [CYAN, RED, new THREE.Color('#a78bfa'), AMBER];
  const names = ['answer', 'graded wrong', 'stored as a mistake', 'recalled as a warning'];
  const TRAIL = 40;
  const trail = useRef<THREE.InstancedMesh>(null);
  const nodes = useRef<(THREE.Mesh | null)[]>([]);
  const stack = useRef<THREE.Group>(null);
  const beam = useRef<THREE.Mesh>(null);
  const state = useRef({ t: 0, stored: 0, lastSeg: 0, recall: 0 });
  const col = useMemo(() => new THREE.Color(), []);
  const beamGeo = useMemo(() => {
    const c = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, -0.2, 0), new THREE.Vector3(-1.6, -0.4, 0.8), stops[3]);
    return new THREE.TubeGeometry(c, 40, 0.03, 6, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useFrame((_, dt) => {
    const s = state.current;
    s.t = (s.t + dt * 0.11) % 1;
    const seg = Math.floor(s.t * 4) % 4;
    if (seg !== s.lastSeg) {
      if (seg === 3) s.stored = (s.stored % 5) + 1; // passed "stored": one more slab in memory
      if (seg === 0) s.recall = 1; // passed "recalled": the warning goes out
      s.lastSeg = seg;
    }
    col.copy(colors[seg]);
    for (let i = 0; i < TRAIL; i++) {
      const p = curve.getPointAt((s.t - i * 0.0035 + 1) % 1);
      tmp.position.copy(p);
      tmp.scale.setScalar(Math.max(0.02, 0.16 * (1 - i / TRAIL)));
      tmp.updateMatrix();
      trail.current!.setMatrixAt(i, tmp.matrix);
      trail.current!.setColorAt(i, col);
    }
    trail.current!.instanceMatrix.needsUpdate = true;
    trail.current!.instanceColor!.needsUpdate = true;
    nodes.current.forEach((m, i) => {
      if (!m) return;
      const near = Math.abs(((s.t - i * 0.25 + 1.5) % 1) - 0.5);
      const k = 1 + Math.max(0, 0.06 - near) * 12;
      m.scale.setScalar(m.scale.x + (k - m.scale.x) * Math.min(1, dt * 8));
    });
    stack.current?.children.forEach((c, i) => {
      const on = i < s.stored;
      c.scale.y += ((on ? 1 : 0.001) - c.scale.y) * Math.min(1, dt * 6);
      c.rotation.y += dt * 0.4;
    });
    s.recall = Math.max(0, s.recall - dt * 0.7);
    (beam.current!.material as THREE.MeshBasicMaterial).opacity = s.recall;
  });

  return (
    <group rotation={[-0.35, 0, 0]}>
      <mesh geometry={tube}><meshBasicMaterial color="#2b4a63" /></mesh>
      <instancedMesh ref={trail} args={[undefined, undefined, TRAIL]}>
        <sphereGeometry args={[1, 16, 16]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      {stops.map((p, i) => (
        <group key={i} position={p}>
          <mesh ref={(m) => { nodes.current[i] = m; }}>
            <sphereGeometry args={[0.2, 24, 24]} />
            <meshBasicMaterial color={colors[i].clone().multiplyScalar(1.6)} toneMapped={false} />
          </mesh>
          <mesh><torusGeometry args={[0.36, 0.012, 8, 48]} /><meshBasicMaterial color={colors[i]} transparent opacity={0.5} /></mesh>
          <Label at={[0, i === 0 ? 0.65 : -0.65, 0]}>{names[i]}</Label>
        </group>
      ))}
      <group ref={stack} position={[0, -0.55, 0]}>
        {Array.from({ length: 5 }, (_, i) => (
          <mesh key={i} position={[0, i * 0.22, 0]} scale={[1, 0.001, 1]}>
            <boxGeometry args={[0.9, 0.12, 0.9]} />
            <meshBasicMaterial color={new THREE.Color('#a78bfa').multiplyScalar(0.5 + i * 0.15)} toneMapped={false} />
          </mesh>
        ))}
        <Label at={[0, -0.45, 0]} tone="dim">mistake memory</Label>
      </group>
      <mesh ref={beam} geometry={beamGeo}><meshBasicMaterial color={AMBER.clone().multiplyScalar(2)} transparent opacity={0} toneMapped={false} /></mesh>
    </group>
  );
}

/* ---------------- Fig 2: Choketap's three gates ---------------- */
function GateScene() {
  const N = 16;
  const GATES = [-1.3, 0, 1.3];
  const calls = useRef<THREE.InstancedMesh>(null);
  const shards = useRef<THREE.InstancedMesh>(null);
  const gateMats = useRef<(THREE.MeshBasicMaterial | null)[]>([]);
  const toolMat = useRef<THREE.MeshBasicMaterial>(null);
  const agent = useRef<THREE.Group>(null);
  const blocked = useRef<HTMLDivElement>(null);
  const sim = useMemo(() => ({
    c: Array.from({ length: N }, (_, i) => ({ x: -3.2 - i * 0.55, y: 0, z: 0, bad: false, alive: true })),
    s: Array.from({ length: 48 }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), life: 0 })),
    flash: [0, 0, 0], tool: 0, msg: 0, si: 0,
  }), []);
  const reset = (c: (typeof sim.c)[number], x: number) => {
    c.x = x; c.y = (Math.random() - 0.5) * 1.3; c.z = (Math.random() - 0.5) * 0.8; c.bad = Math.random() < 0.32; c.alive = true;
  };
  useEffect(() => { sim.c.forEach((c, i) => reset(c, -3.2 - i * 0.55)); }, [sim]); // eslint-disable-line react-hooks/exhaustive-deps

  useFrame((st, dt) => {
    if (agent.current) { agent.current.rotation.y += dt * 0.6; agent.current.rotation.x += dt * 0.25; }
    sim.c.forEach((c, i) => {
      if (c.alive) {
        c.x += dt * 1.6;
        if (c.bad && c.x > GATES[0] - 0.08) {
          c.alive = false; sim.flash[0] = 1; sim.msg = 1;
          for (let k = 0; k < 12; k++) {
            const sh = sim.s[sim.si++ % sim.s.length];
            sh.p.set(GATES[0] - 0.1, c.y, c.z);
            sh.v.set(-Math.random() * 1.6, (Math.random() - 0.5) * 2.4, (Math.random() - 0.5) * 2.4);
            sh.life = 1;
          }
        }
        GATES.forEach((g, gi) => { if (!c.bad && Math.abs(c.x - g) < dt * 1.7) sim.flash[gi] = Math.max(sim.flash[gi], 0.35); });
        if (c.x > 3.3) { sim.tool = 1; reset(c, -3.4); }
      } else if (c.x < 10) { c.x += dt * 1.6; if (c.x > GATES[0] + 4) reset(c, -3.4); }
      tmp.position.set(c.alive ? c.x : 99, c.y, c.z);
      tmp.scale.setScalar(c.x < -3.1 ? 0.001 : 0.11);
      tmp.updateMatrix();
      calls.current!.setMatrixAt(i, tmp.matrix);
      calls.current!.setColorAt(i, c.bad ? RED : GREEN);
    });
    calls.current!.instanceMatrix.needsUpdate = true;
    calls.current!.instanceColor!.needsUpdate = true;
    sim.s.forEach((sh, i) => {
      if (sh.life > 0) { sh.life -= dt * 1.4; sh.p.addScaledVector(sh.v, dt); sh.v.multiplyScalar(1 - dt * 1.5); }
      tmp.position.copy(sh.p);
      tmp.scale.setScalar(Math.max(0.001, sh.life * 0.06));
      tmp.rotation.set(st.clock.elapsedTime * 3 + i, i, 0);
      tmp.updateMatrix();
      shards.current!.setMatrixAt(i, tmp.matrix);
    });
    tmp.rotation.set(0, 0, 0);
    shards.current!.instanceMatrix.needsUpdate = true;
    gateMats.current.forEach((m, gi) => {
      if (!m) return;
      sim.flash[gi] = Math.max(0, sim.flash[gi] - dt * 1.6);
      m.color.copy(CYAN).lerp(gi === 0 && sim.flash[0] > 0.4 ? RED : CYAN, Math.min(1, sim.flash[gi] * 1.4));
      m.opacity = 0.06 + sim.flash[gi] * 0.35;
    });
    sim.tool = Math.max(0, sim.tool - dt * 2);
    if (toolMat.current) toolMat.current.color.copy(GREEN).multiplyScalar(0.25 + sim.tool * 1.6);
    sim.msg = Math.max(0, sim.msg - dt * 0.5);
    if (blocked.current) blocked.current.style.opacity = String(Math.min(1, sim.msg * 2));
  });

  return (
    <group rotation={[0.12, -0.38, 0]}>
      <group ref={agent} position={[-3.6, 0, 0]}>
        <mesh><icosahedronGeometry args={[0.55, 0]} /><meshBasicMaterial color="#67e8f9" wireframe /></mesh>
        <mesh><sphereGeometry args={[0.22, 20, 20]} /><meshBasicMaterial color={CYAN.clone().multiplyScalar(2)} toneMapped={false} /></mesh>
      </group>
      <Label at={[-3.6, -1.0, 0]}>AI agent</Label>
      {GATES.map((x, gi) => (
        <group key={gi} position={[x, 0, 0]}>
          <mesh rotation={[0, Math.PI / 2, 0]}>
            <planeGeometry args={[1.6, 2.4]} />
            <meshBasicMaterial ref={(m) => { gateMats.current[gi] = m; }} color={CYAN} transparent opacity={0.06} side={THREE.DoubleSide} depthWrite={false} toneMapped={false} />
            <Edges color="#38bdf8" />
          </mesh>
          <Label at={[0, 1.55, 0]}>{['policy', 'taint', 'intent'][gi]}</Label>
        </group>
      ))}
      <mesh position={[3.65, 0, 0]}>
        <boxGeometry args={[0.9, 0.9, 0.9]} />
        <meshBasicMaterial ref={toolMat} color={GREEN} transparent opacity={0.35} toneMapped={false} />
        <Edges color="#6ee7b7" />
      </mesh>
      <Label at={[3.65, -1.0, 0]}>tool</Label>
      <instancedMesh ref={calls} args={[undefined, undefined, N]}>
        <sphereGeometry args={[1, 16, 16]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={shards} args={[undefined, undefined, 48]}>
        <tetrahedronGeometry args={[1, 0]} />
        <meshBasicMaterial color={RED.clone().multiplyScalar(2)} toneMapped={false} />
      </instancedMesh>
      <Label at={[-1.3, -1.6, 0]} tone="bad" refEl={blocked}>blocked in 0.06 ms</Label>
    </group>
  );
}

/* ---------------- Fig 3: GradeRAG's mistake graph ---------------- */
function GraphScene() {
  const BASE = 34;
  const EXTRA = 8;
  const pts = useMemo(() => {
    const r = mulberry(7);
    return Array.from({ length: BASE + EXTRA }, () => {
      const v = new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize().multiplyScalar(0.6 + r() * 1.3);
      return v.add(new THREE.Vector3(1.0, -0.6, 0));
    });
  }, []);
  const edges = useMemo(() => {
    const a: number[] = [];
    for (let i = 0; i < BASE; i++) for (let j = i + 1; j < BASE; j++) if (pts[i].distanceTo(pts[j]) < 0.85) a.push(...pts[i].toArray(), ...pts[j].toArray());
    return new Float32Array(a);
  }, [pts]);
  const PIPE = [new THREE.Vector3(-2.7, 1.9, 0), new THREE.Vector3(-1.2, 1.9, 0), new THREE.Vector3(0.3, 1.9, 0), new THREE.Vector3(1.8, 1.9, 0)];
  const nodes = useRef<THREE.InstancedMesh>(null);
  const pulse = useRef<THREE.Mesh>(null);
  const link = useRef<THREE.LineSegments>(null);
  const warn = useRef<THREE.Mesh>(null);
  const graph = useRef<THREE.Group>(null);
  const sim = useRef({ t: 0, added: 0, cur: -1 });
  const col = useMemo(() => new THREE.Color(), []);
  const warnGeo = useRef<THREE.TubeGeometry | null>(null);

  useFrame((_, dt) => {
    const s = sim.current;
    s.t += dt / 5.2;
    if (s.t >= 1) { s.t = 0; s.added = (s.added + 1) % (EXTRA + 1); s.cur = -1; }
    const t = s.t;
    if (graph.current) graph.current.rotation.y += dt * 0.12;
    // the pulse runs question → grade (0–0.4), turns red, falls into the graph (0.4–0.55)
    const newIdx = BASE + s.added - (s.added === EXTRA ? 1 : 0);
    const target = pts[Math.min(newIdx, BASE + EXTRA - 1)].clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), graph.current?.rotation.y ?? 0);
    if (pulse.current) {
      let p: THREE.Vector3;
      if (t < 0.4) { const k = (t / 0.4) * 3; const i = Math.min(2, Math.floor(k)); p = PIPE[i].clone().lerp(PIPE[i + 1], k - i); col.copy(CYAN); }
      else if (t < 0.55) { p = PIPE[3].clone().lerp(target, easeInOut((t - 0.4) / 0.15)); col.copy(RED); }
      else { p = target; col.copy(RED); }
      pulse.current.position.copy(p);
      pulse.current.scale.setScalar(t < 0.6 ? 1 : 0.001);
      (pulse.current.material as THREE.MeshBasicMaterial).color.copy(col).multiplyScalar(2);
    }
    const shownNew = s.added + (t > 0.55 ? 1 : 0);
    for (let i = 0; i < BASE + EXTRA; i++) {
      const on = i < BASE + shownNew;
      tmp.position.copy(pts[i]);
      const fresh = i === BASE + shownNew - 1 && t > 0.55;
      tmp.scale.setScalar(on ? (fresh ? 0.14 + Math.sin(t * 40) * 0.015 : 0.075) : 0.001);
      tmp.updateMatrix();
      nodes.current!.setMatrixAt(i, tmp.matrix);
      nodes.current!.setColorAt(i, i >= BASE && on ? (fresh ? RED : col.set('#f87171').multiplyScalar(0.7)) : col.set('#64748b'));
    }
    nodes.current!.instanceMatrix.needsUpdate = true;
    nodes.current!.instanceColor!.needsUpdate = true;
    // the warning arc: from the new mistake back to "retrieve" (0.62–0.95)
    if (warn.current) {
      const m = warn.current.material as THREE.MeshBasicMaterial;
      if (t > 0.6 && s.cur !== s.added) {
        s.cur = s.added;
        const c = new THREE.QuadraticBezierCurve3(target, new THREE.Vector3(-1.4, 0, 1.6), PIPE[1]);
        warnGeo.current?.dispose();
        warnGeo.current = new THREE.TubeGeometry(c, 48, 0.03, 6, false);
        warn.current.geometry = warnGeo.current;
      }
      const k = t < 0.62 ? 0 : t < 0.7 ? (t - 0.62) / 0.08 : t < 0.9 ? 1 : Math.max(0, 1 - (t - 0.9) / 0.1);
      m.opacity = k;
      warn.current.geometry.setDrawRange(0, Math.floor(((warn.current.geometry.index?.count ?? 0) * Math.min(1, (t - 0.62) / 0.12))));
    }
    if (link.current) (link.current.material as THREE.LineBasicMaterial).opacity = 0.28;
  });

  return (
    <group rotation={[0.1, -0.2, 0]}>
      {PIPE.map((p, i) => (
        <group key={i} position={p}>
          <mesh><sphereGeometry args={[0.14, 20, 20]} /><meshBasicMaterial color={i === 3 ? '#f8fafc' : '#67e8f9'} toneMapped={false} /></mesh>
          <Label at={[0, i % 2 ? -0.42 : 0.42, 0]}>{['question', 'retrieve', 'answer', 'grade'][i]}</Label>
        </group>
      ))}
      <mesh position={[-0.45, 1.9, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.015, 0.015, 4.5, 6]} /><meshBasicMaterial color="#2b4a63" /></mesh>
      <group ref={graph}>
        <lineSegments ref={link}>
          <bufferGeometry><bufferAttribute attach="attributes-position" args={[edges, 3]} /></bufferGeometry>
          <lineBasicMaterial color="#64748b" transparent opacity={0.28} />
        </lineSegments>
        <instancedMesh ref={nodes} args={[undefined, undefined, BASE + EXTRA]}>
          <sphereGeometry args={[1, 14, 14]} />
          <meshBasicMaterial toneMapped={false} />
        </instancedMesh>
      </group>
      <Label at={[1.0, -2.55, 0]} tone="dim">mistake knowledge graph</Label>
      <mesh ref={pulse}><sphereGeometry args={[0.12, 16, 16]} /><meshBasicMaterial toneMapped={false} /></mesh>
      <mesh ref={warn}><bufferGeometry /><meshBasicMaterial color={AMBER.clone().multiplyScalar(2)} transparent opacity={0} toneMapped={false} /></mesh>
      <Label at={[-2.5, -1.3, 0]} tone="stat"><span>58.0% → <em>87.5%</em></span><small>exact match, HotpotQA</small></Label>
    </group>
  );
}

/* ---------------- Fig 4: the ISIC split ---------------- */
function SplitScene() {
  const HUES = ['#22d3ee', '#a78bfa', '#f472b6', '#fbbf24', '#34d399', '#7dd3fc'];
  const BINS = [{ x: -1.7, w: 3.0, t: 'train' }, { x: 1.0, w: 1.3, t: 'val' }, { x: 2.6, w: 1.3, t: 'test' }];
  const tiles = useMemo(() => Array.from({ length: 12 }, (_, i) => ({ h: Math.floor(i / 2) })), []);
  // [bin, slot] for each tile; the lesion of tiles 4/5 lands in train AND test in the random split
  const RANDOM: [number, number][] = [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4], [2, 0], [0, 5], [0, 6], [1, 0], [1, 1], [2, 1], [0, 7]];
  const LESION: [number, number][] = [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [0, 6], [0, 7], [1, 0], [1, 1], [2, 0], [2, 1]];
  const slot = ([b, s]: [number, number]) => {
    const bin = BINS[b];
    const per = b === 0 ? 4 : 2;
    return new THREE.Vector3(bin.x - bin.w / 2 + 0.4 + (s % per) * (b === 0 ? 0.72 : 0.5), -0.75 + Math.floor(s / per) * 0.62, 0);
  };
  const cloud = (i: number) => new THREE.Vector3(-2.4 + (i % 6) * 0.95, 1.9 + Math.floor(i / 6) * 0.6, Math.sin(i) * 0.3);
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  const leak = useRef<THREE.Mesh>(null);
  const badL = useRef<HTMLDivElement>(null);
  const okL = useRef<HTMLDivElement>(null);
  const t0 = useRef(0);
  useFrame((st, dt) => {
    t0.current = (t0.current + dt / 9) % 1;
    const t = t0.current;
    // 0–.1 up · .1–.22 fall random · .22–.48 hold (leak) · .5–.6 rise · .6–.72 fall by lesion · .72–1 hold
    const phase = t < 0.1 ? 'up' : t < 0.48 ? 'random' : t < 0.6 ? 'up2' : 'lesion';
    tiles.forEach((_, i) => {
      const m = refs.current[i];
      if (!m) return;
      const delay = i * 0.006;
      let pos: THREE.Vector3;
      if (phase === 'random') pos = cloud(i).lerp(slot(RANDOM[i]), easeInOut(Math.min(1, Math.max(0, (t - 0.1 - delay) / 0.1))));
      else if (phase === 'lesion') pos = cloud(i).lerp(slot(LESION[i]), easeInOut(Math.min(1, Math.max(0, (t - 0.6 - delay) / 0.1))));
      else if (phase === 'up2') pos = slot(RANDOM[i]).lerp(cloud(i), easeInOut(Math.min(1, (t - 0.5) / 0.08)));
      else pos = cloud(i);
      m.position.copy(pos);
      m.rotation.y = Math.sin(st.clock.elapsedTime * 0.8 + i) * 0.25;
    });
    const showLeak = t > 0.24 && t < 0.48;
    if (leak.current) {
      const a = refs.current[4]!.position, b = refs.current[5]!.position;
      leak.current.position.copy(a).add(b).multiplyScalar(0.5).setY(Math.max(a.y, b.y) + 0.05);
      leak.current.scale.set(a.distanceTo(b), 1, 1);
      (leak.current.material as THREE.MeshBasicMaterial).opacity = showLeak ? 0.55 + Math.sin(st.clock.elapsedTime * 8) * 0.35 : 0;
    }
    if (badL.current) badL.current.style.opacity = showLeak ? '1' : '0';
    if (okL.current) okL.current.style.opacity = t > 0.74 ? '1' : '0';
  });
  return (
    <group rotation={[0.18, -0.25, 0]}>
      {BINS.map((b) => (
        <group key={b.t} position={[b.x, -0.45, 0]}>
          <mesh><boxGeometry args={[b.w, 1.5, 0.7]} /><meshBasicMaterial color="#0e1a2b" transparent opacity={0.35} depthWrite={false} /><Edges color="#475569" /></mesh>
          <Label at={[0, -1.05, 0]}>{b.t}</Label>
        </group>
      ))}
      {tiles.map((tile, i) => (
        <mesh key={i} ref={(m) => { refs.current[i] = m; }}>
          <boxGeometry args={[0.42, 0.42, 0.06]} />
          <meshBasicMaterial color={new THREE.Color(HUES[tile.h]).multiplyScalar(1.3)} toneMapped={false} />
        </mesh>
      ))}
      <mesh ref={leak}><boxGeometry args={[1, 0.035, 0.035]} /><meshBasicMaterial color={RED.clone().multiplyScalar(2)} transparent opacity={0} toneMapped={false} /></mesh>
      <Label at={[0.4, 0.75, 0]} tone="bad" refEl={badL}>random split: one lesion in train and test</Label>
      <Label at={[0.4, 0.75, 0]} tone="ok" refEl={okL}>split by lesion: 0 shared</Label>
    </group>
  );
}

/* ---------------- Fig 5: every project, by area ---------------- */
function ProjectsScene({ shown }: { shown: string[] }) {
  const cols = DOMAINS.map((d) => ({ d, ps: PROJECTS.filter((p) => p.domain === d.id) }));
  const g = useRef<THREE.Group>(null);
  useFrame((st) => {
    if (!g.current) return;
    g.current.rotation.y = Math.sin(st.clock.elapsedTime * 0.25) * 0.5 - 0.2;
    let i = 0;
    g.current.traverse((o) => { if (o.userData.on) o.position.z = 0.25 + Math.sin(st.clock.elapsedTime * 2 + i++) * 0.08; });
  });
  return (
    <group ref={g} position={[0, 0.5, 0]}>
      {cols.map(({ d, ps }, ci) => {
        const x = (ci - (cols.length - 1) / 2) * 1.6;
        return (
          <group key={d.id} position={[x, -1.8, 0]}>
            {ps.map((p, k) => {
              const on = shown.includes(p.slug);
              const c = new THREE.Color(d.color);
              return (
                <mesh key={p.slug} userData={{ on }} position={[(k % 2) * 0.46 - 0.23, Math.floor(k / 2) * 0.46 + 0.2, on ? 0.25 : 0]}>
                  <boxGeometry args={[0.38, 0.38, 0.38]} />
                  <meshBasicMaterial color={on ? c.clone().multiplyScalar(1.8) : c.clone().multiplyScalar(0.35)} toneMapped={!on} />
                  {on && <Edges color="#ffffff" />}
                </mesh>
              );
            })}
            <Label at={[0, -0.6, 0]} tone="col"><span>{d.label}</span><b>{ps.length}</b></Label>
          </group>
        );
      })}
    </group>
  );
}

function mulberry(a: number) {
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** One live figure. Renders only while on screen. */
export default function Scene3D({ n, shown }: { n: number; shown: string[] }) {
  const wrap = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [host, setHost] = useState<HTMLDivElement | null>(null);
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { rootMargin: '120px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={wrap} className="s3">
      <Overlay.Provider value={host}>
      <Canvas dpr={[1, 1.75]} frameloop={visible ? 'always' : 'never'} camera={{ position: [0, 0.4, 9], fov: 40 }} gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}>
        <color attach="background" args={['#06070d']} />
        <Rig z={n === 1 ? 9.6 : 9} />
        {n === 0 && <LoopScene />}
        {n === 1 && <GateScene />}
        {n === 2 && <GraphScene />}
        {n === 3 && <SplitScene />}
        {n === 4 && <ProjectsScene shown={shown} />}
        <EffectComposer multisampling={0}>
          <Bloom intensity={1.15} luminanceThreshold={0.55} luminanceSmoothing={0.3} mipmapBlur />
        </EffectComposer>
      </Canvas>
      </Overlay.Provider>
      <div ref={setHost} className="s3-labels" aria-hidden />
    </div>
  );
}

/* ================= the cinematic stage: one canvas behind the whole page ================= */

/** What the page tells the stage on every scroll: which chapter, how far through it, and how dim. */
export type Cine = { chapter: number; p: number; dim: number };

/** One camera move per chapter: from → to as you scroll through it. */
const SHOTS: { from: [number, number, number]; to: [number, number, number]; scene: number }[] = [
  { from: [0, 2.6, 13], to: [1.2, 0.2, 7.4], scene: 0 }, // hero: the loop, a slow push in
  { from: [-4.5, 1.2, 8.5], to: [2.2, 0.5, 7.0], scene: 1 }, // agents: track along the gates
  { from: [3.5, 3.2, 9.5], to: [-1.2, 0.4, 6.6], scene: 2 }, // research: crane down into the graph
  { from: [0, 4.5, 9.0], to: [0.6, 0.6, 7.0], scene: 3 }, // data: look down, then level out
  { from: [0, 1, 10], to: [0, 0.6, 8.5], scene: 4 }, // projects
  { from: [0, 1.5, 12], to: [0, 0.4, 9.5], scene: 0 }, // what's next
];
const sm = (x: number) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };

function CineRig({ cine, onScene }: { cine: React.MutableRefObject<Cine>; onScene: (n: number) => void }) {
  const { camera, pointer, size, clock } = useThree();
  const cur = useRef(new THREE.Vector3(0, 3, 18));
  const look = useRef(new THREE.Vector3());
  const shown = useRef(-1);
  const groups = useThree((s) => s.scene);
  useFrame((_, dt) => {
    const c = cine.current;
    const shot = SHOTS[Math.min(SHOTS.length - 1, c.chapter)];
    if (shot.scene !== shown.current) { shown.current = shot.scene; onScene(shot.scene); }
    const k = sm(c.p);
    const intro = sm(clock.elapsedTime / 2.6); // the opening push-in
    const aspect = size.width / size.height;
    const pull = Math.min(2.1, Math.max(1, 1.5 / aspect)); // narrow screens: stand further back
    const tx = (shot.from[0] + (shot.to[0] - shot.from[0]) * k) + pointer.x * 0.7;
    const ty = (shot.from[1] + (shot.to[1] - shot.from[1]) * k) + pointer.y * 0.45;
    const tz = (shot.from[2] + (shot.to[2] - shot.from[2]) * k) * pull + (1 - intro) * 9;
    cur.current.lerp(new THREE.Vector3(tx, ty, tz), 1 - Math.exp(-dt * 3.2));
    camera.position.copy(cur.current);
    // the subject sits to the right on wide screens (text on the left), higher up on phones
    const off = aspect > 1.15 ? new THREE.Vector3(-2.6 * Math.min(1.4, aspect / 1.6), 0, 0) : new THREE.Vector3(0, -1.6, 0);
    look.current.lerp(off, 1 - Math.exp(-dt * 3));
    camera.lookAt(look.current);
    void groups;
  });
  return null;
}

export function CineStage({ cine, shown }: { cine: React.MutableRefObject<Cine>; shown: string[] }) {
  const [host, setHost] = useState<HTMLDivElement | null>(null);
  const [scene, setScene] = useState(0);
  const [cut, setCut] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const pending = useRef<number | null>(null);
  // cut through black between scenes
  const onScene = (n: number) => {
    if (pending.current === null && n === scene) return;
    pending.current = n;
    setCut(true);
    window.setTimeout(() => { setScene(pending.current ?? n); pending.current = null; setCut(false); }, 380);
  };
  useEffect(() => {
    let raf = 0;
    const tick = () => { if (wrap.current) wrap.current.style.opacity = String(cut ? 0 : 1 - cine.current.dim); raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [cut, cine]);
  return (
    <div ref={wrap} className="cine-stage" aria-hidden>
      <Overlay.Provider value={host}>
        <Canvas dpr={[1, 1.6]} camera={{ position: [0, 3, 18], fov: 38 }} gl={{ antialias: true, alpha: false, powerPreference: 'high-performance' }}>
          <color attach="background" args={['#05060b']} />
          <fog attach="fog" args={['#05060b', 12, 30]} />
          <CineRig cine={cine} onScene={onScene} />
          <group visible={scene === 0}><LoopScene /></group>
          <group visible={scene === 1}><GateScene /></group>
          <group visible={scene === 2}><GraphScene /></group>
          <group visible={scene === 3}><SplitScene /></group>
          <group visible={scene === 4}><ProjectsScene shown={shown} /></group>
          <Dust />
          <EffectComposer multisampling={0}>
            <Bloom intensity={1.35} luminanceThreshold={0.5} luminanceSmoothing={0.3} mipmapBlur />
            <ChromaticAberration offset={new THREE.Vector2(0.0007, 0.0005)} radialModulation={false} modulationOffset={0} />
            <Noise premultiply blendFunction={BlendFunction.SOFT_LIGHT} opacity={0.5} />
            <Vignette offset={0.25} darkness={0.85} />
          </EffectComposer>
        </Canvas>
      </Overlay.Provider>
      <div ref={setHost} className="s3-labels" />
    </div>
  );
}

/** Slow drifting specks in front of and behind the subject, for depth. */
function Dust() {
  const N = 260;
  const pts = useMemo(() => {
    const r = mulberry(3);
    const a = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) { a[i * 3] = (r() - 0.5) * 30; a[i * 3 + 1] = (r() - 0.5) * 16; a[i * 3 + 2] = (r() - 0.5) * 20; }
    return a;
  }, []);
  const ref = useRef<THREE.Points>(null);
  useFrame((st) => { if (ref.current) { ref.current.rotation.y = st.clock.elapsedTime * 0.01; ref.current.position.y = Math.sin(st.clock.elapsedTime * 0.1) * 0.3; } });
  return (
    <points ref={ref}>
      <bufferGeometry><bufferAttribute attach="attributes-position" args={[pts, 3]} /></bufferGeometry>
      <pointsMaterial size={0.035} color="#8fb4d8" transparent opacity={0.55} sizeAttenuation depthWrite={false} />
    </points>
  );
}
