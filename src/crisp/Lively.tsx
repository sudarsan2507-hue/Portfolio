import { useEffect, useRef, useState } from 'react';

/*
 * Small pieces of motion for the crisp view, each one tied to what the section says.
 * All of them settle to a still state when the visitor asks for reduced motion.
 */

const still = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Runs once when the element first scrolls into view. */
export function useSeen<T extends Element>(margin = '-40px') {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (!ref.current) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setSeen(true); io.disconnect(); } }, { rootMargin: margin });
    io.observe(ref.current);
    return () => io.disconnect();
  }, [margin]);
  return [ref, seen] as const;
}

/** Text that decodes from random glyphs into the real value, left to right. */
export function Scramble({ text, delay = 0 }: { text: string; delay?: number }) {
  const [ref, seen] = useSeen<HTMLSpanElement>();
  const [out, setOut] = useState(text);
  useEffect(() => {
    if (!seen || still()) { setOut(text); return; }
    const glyphs = '01#%&*<>/[]=+ABCDEFXYZ';
    let raf = 0;
    const t0 = performance.now() + delay;
    const dur = 650 + text.length * 70;
    const tick = (t: number) => {
      const k = (t - t0) / dur;
      if (k < 0) { setOut(text.replace(/\S/g, () => glyphs[(Math.random() * glyphs.length) | 0])); raf = requestAnimationFrame(tick); return; }
      const fixed = Math.floor(k * text.length);
      setOut(text.split('').map((c, i) => (i < fixed || c === ' ' ? c : glyphs[(Math.random() * glyphs.length) | 0])).join(''));
      if (k < 1) raf = requestAnimationFrame(tick); else setOut(text);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [seen, text, delay]);
  return <span ref={ref} aria-label={text}><span aria-hidden>{out}</span></span>;
}

/**
 * A light that follows the pointer over any `.cx-spot` element inside `root`.
 * One listener for the whole page; it only writes two CSS variables.
 */
export function useSpotlight(root: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = root.current;
    if (!el || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    const move = (e: PointerEvent) => {
      const t = (e.target as Element).closest?.('.cx-spot') as HTMLElement | null;
      if (!t) return;
      const r = t.getBoundingClientRect();
      t.style.setProperty('--mx', `${e.clientX - r.left}px`);
      t.style.setProperty('--my', `${e.clientY - r.top}px`);
    };
    el.addEventListener('pointermove', move, { passive: true });
    return () => el.removeEventListener('pointermove', move);
  }, [root]);
}

/**
 * The dataset as a field of squares, sorted into its splits. The squares fly in from scattered
 * positions and land in reading order: train, then validation, then test.
 */
export function SplitField({ parts, per, unit }: { parts: { label: string; n: number; color: string }[]; per: number; unit: string }) {
  const wrap = useRef<HTMLDivElement>(null);
  const cv = useRef<HTMLCanvasElement>(null);
  const [ref, seen] = useSeen<HTMLDivElement>('-60px');
  const key = parts.map((p) => p.n).join('-');
  useEffect(() => {
    const c = cv.current, w = wrap.current;
    if (!c || !w || !seen) return;
    const ctx = c.getContext('2d')!;
    const cells = parts.flatMap((p) => Array.from({ length: Math.max(1, Math.round(p.n / per)) }, () => p.color));
    let raf = 0;
    let t0 = performance.now();
    let geo = { W: 0, H: 0, s: 0, cols: 0 };
    const from = cells.map(() => ({ x: Math.random(), y: Math.random() * 1.6 - 0.3, d: Math.random() * 0.35 }));
    const measure = () => {
      const W = w.clientWidth;
      let s = 9;
      let cols = Math.floor(W / s);
      while (Math.ceil(cells.length / cols) * s > 96 && s > 5) { s -= 1; cols = Math.floor(W / s); }
      const H = Math.ceil(cells.length / cols) * s;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      c.width = W * dpr; c.height = H * dpr; c.style.width = `${W}px`; c.style.height = `${H}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      geo = { W, H, s, cols };
    };
    measure();
    const calm = still();
    const draw = (t: number) => {
      const { W, H, s, cols } = geo;
      ctx.clearRect(0, 0, W, H);
      const k = calm ? 1 : (t - t0) / 1500;
      cells.forEach((col, i) => {
        const tx = (i % cols) * s, ty = Math.floor(i / cols) * s;
        const local = Math.min(1, Math.max(0, (k - from[i].d - (i / cells.length) * 0.25) / 0.6));
        const e = 1 - Math.pow(1 - local, 3);
        const x = from[i].x * W + (tx - from[i].x * W) * e;
        const y = from[i].y * H + (ty - from[i].y * H) * e;
        ctx.globalAlpha = 0.15 + 0.85 * e;
        ctx.fillStyle = col;
        ctx.fillRect(x, y, s - 2, s - 2);
      });
      ctx.globalAlpha = 1;
      if (k < 1.4) raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    const ro = new ResizeObserver(() => { measure(); t0 = performance.now() - 2000; cancelAnimationFrame(raf); raf = requestAnimationFrame(draw); });
    ro.observe(w);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, [seen, key, per]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div ref={ref} className="cx-field">
      <div ref={wrap}><canvas ref={cv} role="img" aria-label={parts.map((p) => `${p.label} ${p.n.toLocaleString('en-US')}`).join(', ')} /></div>
      <div className="cx-field-key cx-mono">
        {parts.map((p) => <span key={p.label}><i style={{ background: p.color }} />{p.label} {p.n.toLocaleString('en-US')}</span>)}
        <span className="cx-dim">each square = {unit}</span>
      </div>
    </div>
  );
}
