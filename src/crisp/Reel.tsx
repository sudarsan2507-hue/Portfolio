import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ArrowUpRight, Plus, X } from 'lucide-react';
import { domainById, type Project } from '../data/projects';

/*
 * The projects as a pinned reel. While you scroll through it:
 *   1. the six cards fly in from the right and land in a row,
 *   2. the row gathers into a carousel around the first card,
 *   3. each project comes to the front in turn and holds there while its details show.
 * Card positions are written straight to the DOM on scroll; React only re-renders when the
 * front project changes.
 */

const img = (file: string) => `${import.meta.env.BASE_URL}work/${file}`;
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (x: number) => { const t = clamp(x); return t * t * (3 - 2 * t); };
const easeOut = (x: number) => 1 - Math.pow(1 - clamp(x), 3);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

const INTRO = 0.1; // fly in
const GATHER = 0.17; // row → carousel
const SCREENS_PER_PROJECT = 0.75;

export default function Reel({ projects }: { projects: Project[] }) {
  const N = projects.length;
  const track = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const cards = useRef<(HTMLButtonElement | null)[]>([]);
  const bar = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const [phase, setPhase] = useState<'intro' | 'reel'>('intro');
  const [open, setOpen] = useState(false);
  const still = useReducedMotion();
  const activeRef = useRef(0);

  /** Where scroll progress p (0–1) puts the carousel: a float index that dwells on each project. */
  const posAt = (p: number) => {
    const q = clamp((p - GATHER) / (1 - GATHER)) * (N - 1 + 0.4);
    const k = Math.floor(q);
    const f = q - k;
    return Math.min(N - 1, k + smooth((f - 0.3) / 0.4));
  };

  useLayoutEffect(() => {
    const el = track.current;
    if (!el || still) return;
    let raf = 0;
    const layout = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      const run = el.offsetHeight - window.innerHeight;
      const p = clamp(-r.top / Math.max(1, run));
      const W = stage.current?.clientWidth ?? 600;
      const cw = cards.current[0]?.offsetWidth ?? 400;
      const t = p / INTRO; // fly-in
      const g = smooth((p - INTRO) / (GATHER - INTRO)); // gather
      const pos = posAt(p);
      cards.current.forEach((c, i) => {
        if (!c) return;
        // the row: small cards side by side, each flying in from the right a little after the last
        const land = easeOut(t * 1.7 - i * 0.13);
        const gap = Math.min(cw * 0.4, (W * 0.96) / N);
        const rowX = (i - (N - 1) / 2) * gap;
        const rx = lerp(W * 0.9 + i * 60, rowX, land);
        const rs = (gap * 0.9) / cw;
        // the carousel
        const d = i - pos;
        const ad = Math.abs(d);
        const cx = Math.sign(d) * Math.min(ad, 1) * cw * 0.62 + Math.sign(d) * Math.max(0, ad - 1) * cw * 0.26;
        const cs = 1 - Math.min(ad, 2.5) * 0.17;
        const ry = clamp(-d * 22, -40, 40);
        const x = lerp(rx, cx, g);
        const s = lerp(rs, cs, g);
        const rot = lerp(0, ry, g);
        const z = lerp(0, -ad * 120, g);
        c.style.transform = `translate3d(calc(-50% + ${x.toFixed(1)}px), -50%, ${z.toFixed(1)}px) rotateY(${rot.toFixed(2)}deg) scale(${s.toFixed(4)})`;
        c.style.opacity = String(g < 1 ? clamp(land * 1.2) : clamp(1.35 - ad * 0.38));
        c.style.zIndex = String(100 - Math.round(ad * 10));
        c.style.filter = g > 0.5 && ad > 0.5 ? `brightness(${(1 - Math.min(ad, 2) * 0.28).toFixed(2)})` : '';
        c.tabIndex = Math.round(pos) === i ? 0 : -1;
      });
      if (bar.current) bar.current.style.transform = `scaleX(${clamp((p - GATHER) / (1 - GATHER)).toFixed(4)})`;
      const a = Math.round(pos);
      if (a !== activeRef.current) { activeRef.current = a; setActive(a); setOpen(false); }
      setPhase(p < GATHER * 0.85 ? 'intro' : 'reel');
    };
    const req = () => { if (!raf) raf = requestAnimationFrame(layout); };
    layout();
    window.addEventListener('scroll', req, { passive: true });
    window.addEventListener('resize', req);
    return () => { window.removeEventListener('scroll', req); window.removeEventListener('resize', req); cancelAnimationFrame(raf); };
  }, [N, still]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Scroll so project i is at the front. */
  const goTo = (i: number) => {
    const el = track.current;
    if (!el) return;
    const run = el.offsetHeight - window.innerHeight;
    const q = i; // centre of its dwell
    const p = GATHER + (q / (N - 1 + 0.4)) * (1 - GATHER) + 0.004;
    window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY + p * run, behavior: 'smooth' });
  };

  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [open]);

  if (still) return <ReelStill projects={projects} />;

  const p = projects[active];
  const d = domainById[p.domain];
  return (
    <section ref={track} className="cx-reel" style={{ height: `${100 + (N + 0.6) * SCREENS_PER_PROJECT * 100}svh` }} aria-roledescription="carousel" aria-label="Six projects">
      <div className="cx-reel-stage" ref={stage} style={{ ['--c' as string]: d.color }}>
        <div className="cx-reel-top cx-mono">
          <span className="cx-reel-count"><b>{String(active + 1).padStart(2, '0')}</b> / {String(N).padStart(2, '0')}</span>
          <span className="cx-reel-track"><i ref={bar} /></span>
          <span className="cx-reel-hint">{phase === 'intro' ? 'scroll to line them up' : 'scroll for the next'}</span>
        </div>

        <div className="cx-reel-deck">
          {projects.map((q, i) => {
            const dd = domainById[q.domain];
            const m = q.metrics?.[0];
            return (
              <button key={q.slug} ref={(el) => { cards.current[i] = el; }} className={`cx-reel-card ${i === active ? 'on' : ''}`} style={{ ['--c' as string]: dd.color }}
                aria-label={`${q.name}${i === active ? ', showing' : ''}`} onClick={() => (i === active ? setOpen(true) : goTo(i))}>
                {q.image && <img src={img(q.image.src)} alt="" loading="lazy" draggable={false} />}
                <span className="cx-reel-shade" />
                <span className="cx-reel-name">{q.name}</span>
                {m && <span className="cx-reel-metric"><b>{m.value}</b>{m.label}</span>}
              </button>
            );
          })}
        </div>

        <div className="cx-reel-info" aria-live="polite">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={p.slug} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.28, ease: [0.215, 0.61, 0.355, 1] }}>
              <div className="cx-mono cx-accent">{(p.context ?? d.label).split(' · ').slice(0, 2).join(' · ')}</div>
              <h3>{p.name}</h3>
              <p>{p.tagline}</p>
              <div className="cx-reel-actions">
                <button className="cx-more" onClick={() => setOpen(true)}><Plus className="h-3.5 w-3.5" aria-hidden /> How it works</button>
                <a className="cx-text-link" href={p.repo} target="_blank" rel="noreferrer">Repository <ArrowUpRight className="h-4 w-4" /></a>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>

        <nav className="cx-reel-ticks" aria-label="Pick a project">
          {projects.map((q, i) => (
            <button key={q.slug} className={i === active ? 'on' : ''} style={{ ['--c' as string]: domainById[q.domain].color }} onClick={() => goTo(i)} aria-label={q.name} aria-current={i === active} />
          ))}
        </nav>

        <AnimatePresence>
          {open && (
            <motion.div className="cx-reel-sheet" role="dialog" aria-label={`${p.name}: how it works`}
              initial={{ opacity: 0, y: 24, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 16, scale: 0.98 }} transition={{ type: 'spring', duration: 0.4, bounce: 0.12 }}>
              <button className="cx-reel-close" onClick={() => setOpen(false)} aria-label="Close"><X className="h-4 w-4" /></button>
              <div className="cx-mono cx-accent">{d.label}</div>
              <h3>{p.name}</h3>
              <p>{p.description}</p>
              {p.role && <p className="cx-role"><b>My part.</b> {p.role}</p>}
              {p.metrics && (
                <div className="cx-proj-metrics">
                  {p.metrics.slice(0, 3).map((x) => <div key={x.label}><b>{x.value}</b><span>{x.label}</span></div>)}
                </div>
              )}
              <p className="cx-mono cx-dim">{p.stack.join(' · ')}</p>
              <div className="cx-links">
                <a className="cx-text-link" href={p.repo} target="_blank" rel="noreferrer">Repository <ArrowUpRight className="h-4 w-4" /></a>
                {p.live && <a className="cx-text-link" href={p.live.url} target="_blank" rel="noreferrer">{p.live.label} <ArrowUpRight className="h-4 w-4" /></a>}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}

/** Reduced motion: the same six, as a plain list. */
function ReelStill({ projects }: { projects: Project[] }) {
  return (
    <div className="cx-reel-still">
      {projects.map((p) => (
        <a key={p.slug} href={p.repo} target="_blank" rel="noreferrer" className="cx-card" style={{ ['--c' as string]: domainById[p.domain].color }}>
          {p.image && <img src={img(p.image.src)} alt={p.image.caption} loading="lazy" />}
          <h3 className="sm">{p.name}</h3>
          <p>{p.tagline}</p>
        </a>
      ))}
    </div>
  );
}
