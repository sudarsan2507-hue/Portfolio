import { Fragment, lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { ArrowRight, ArrowUpRight, Award, BookOpen, ChevronDown, Database, Github, Linkedin, Mail, Trophy } from 'lucide-react';
import { TunnelPreview } from './QuantumTunnel';
import { Figure } from './Figures';
import Reel from './Reel';
import { SplitField, useSpotlight } from './Lively';
import type { Cine } from './Scenes';
import { DATASET, DATASET2, EMAIL, HACKATHON, INTERN_AREAS, LINKS, PEOPLE, PROJECTS, PUBLICATION } from '../data/projects';

/*
 * The crisp view, as a short film: one 3D stage fixed behind the page, and six chapters scrolled
 * over it. Each chapter has its own camera move and one number that follows the scroll.
 */

const CineStageLazy = lazy(() => import('./Scenes').then((m) => ({ default: m.CineStage })));
const img = (file: string) => `${import.meta.env.BASE_URL}work/${file}`;
const TOP = ['glass-armor', 'choketap', 'graderag', 'aegis', 'spatialauth', 'hydrofuse'];
const top = TOP.map((s) => PROJECTS.find((p) => p.slug === s)!).filter(Boolean);
const EASE = [0.22, 1, 0.36, 1] as const;

const SOCIAL = [
  { label: 'GitHub', href: LINKS.github, icon: Github },
  { label: 'LinkedIn', href: LINKS.linkedin, icon: Linkedin },
  { label: 'Kaggle', href: LINKS.kaggle, icon: Database },
  { label: 'IEEE', href: LINKS.ieee, icon: BookOpen },
];

const WINS = [
  { value: '1st', label: 'Hack-N-Droid 2.0', sub: 'VIT Chennai · 2026', gold: true },
  { value: 'Final', label: 'ET AI Hackathon', sub: 'Aegis AI · 2026' },
  { value: 'EU', label: 'Junction, Europe', sub: 'Selected from a global pool' },
  { value: 'IEEE', label: 'Published author', sub: 'Schottky TFETs · 2026' },
  { value: 'NIT', label: 'Research intern', sub: 'Trichy · rated Excellent' },
  { value: '2', label: 'Kaggle datasets', sub: 'Both with a DOI' },
];



/** Fades in once, the first time it scrolls into view. Never moves after that. */
function Reveal({ children, className = '', as: Tag = 'div', delay = 0, shape, id, style }: { children: ReactNode; className?: string; as?: 'div' | 'article' | 'section'; delay?: number; shape?: boolean; id?: string; style?: React.CSSProperties }) {
  const ref = useRef<HTMLElement>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (!ref.current) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setSeen(true), { rootMargin: '-40px' });
    io.observe(ref.current);
    return () => io.disconnect();
  }, []);
  return (
    <Tag ref={ref as never} id={id} className={`cx-reveal ${seen ? 'in' : ''} ${className}`} style={{ ['--d' as string]: `${delay}ms`, ...style }} data-shape={shape ? '' : undefined}>
      {children}
    </Tag>
  );
}

/** Splits a heading into words that rise into place one after another. */
let wi = 0;
function words(node: ReactNode): ReactNode {
  if (typeof node === 'string') return node.split(/(\s+)/).map((w, i) => (/^\s+$/.test(w) ? w : <span key={i} className="cx-w"><span style={{ ['--w' as string]: wi++ % 8 }}>{w}</span></span>));
  if (Array.isArray(node)) { wi = 0; return node.map((n, i) => <Fragment key={i}>{words(n)}</Fragment>); }
  if (node && typeof node === 'object' && 'props' in node) {
    const el = node as React.ReactElement<{ children?: ReactNode }>;
    return { ...el, props: { ...el.props, children: words(el.props.children) } };
  }
  return node;
}

function Heading({ id, children, note }: { id: string; children: ReactNode; note?: ReactNode }) {
  const ref = useRef<HTMLHeadingElement>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (!ref.current) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setSeen(true), { rootMargin: '-60px' });
    io.observe(ref.current);
    return () => io.disconnect();
  }, []);
  return (
    <header className={`cx-h ${seen ? 'in' : ''}`}>
      <h2 ref={ref} id={id}>{words(children)}</h2>
      {note && <p>{note}</p>}
    </header>
  );
}


function Portal() {
  return (
    <span className="cx-portal-rings small" aria-hidden>
      <i /><i /><i /><b />
    </span>
  );
}

/* ---------------- internship areas ---------------- */

const AREA_MS = 5200;
function Areas() {
  const [open, setOpen] = useState<string | null>(INTERN_AREAS[0].id);
  const [auto, setAuto] = useState(true);
  const [inView, setInView] = useState(false);
  const [hold, setHold] = useState(false);
  const list = useRef<HTMLOListElement>(null);
  useEffect(() => {
    if (!list.current) return;
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { threshold: 0.35 });
    io.observe(list.current);
    return () => io.disconnect();
  }, []);
  const running = auto && inView && !hold && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  useEffect(() => {
    if (!running) return;
    const id = window.setTimeout(() => {
      const i = INTERN_AREAS.findIndex((a) => a.id === open);
      setOpen(INTERN_AREAS[(i + 1) % INTERN_AREAS.length].id);
    }, AREA_MS);
    return () => window.clearTimeout(id);
  }, [running, open]);
  return (
    <ol ref={list} className={`cx-areas ${running ? 'auto' : ''}`} onPointerEnter={() => setHold(true)} onPointerLeave={() => setHold(false)} style={{ ['--area-ms' as string]: `${AREA_MS}ms` }}>
      {INTERN_AREAS.map((a, i) => {
        const on = open === a.id;
        return (
          <li key={a.id} className={on ? 'on' : ''} style={{ ['--c' as string]: a.color }}
           >
            <button className="cx-area-head" aria-expanded={on} aria-controls={`area-${a.id}`} onClick={() => { setAuto(false); setOpen(on ? null : a.id); }}
             >
              <span className="cx-area-n">{String(i + 1).padStart(2, '0')}</span>
              <span className="cx-area-title">{a.title}</span>
              <span className={`cx-area-status ${a.status === 'Ready' ? 'ready' : ''}`}>{a.status}</span>
              <span className="cx-area-count" aria-label={`${a.proofs.length} pieces of work`}>
                {a.proofs.map((p) => <i key={p.name} />)}
              </span>
              <ChevronDown className="cx-area-chev h-4 w-4" aria-hidden />
              {on && <span key={open} className="cx-area-prog" aria-hidden />}
            </button>
            <AnimatePresence initial={false}>
              {on && (
                <motion.div id={`area-${a.id}`} className="cx-area-body" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.45, ease: EASE }}>
                  <p className="cx-area-why">{a.why}</p>
                  <ul>
                    {a.proofs.map((p, k) => (
                      <motion.li key={p.name} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.08 + k * 0.06, duration: 0.35, ease: EASE }}>
                        <a className="cx-spot" href={p.href} target="_blank" rel="noreferrer">
                          <b>{p.name}<ArrowUpRight className="h-3.5 w-3.5" aria-hidden /></b>
                          <span>{p.proof}</span>
                        </a>
                      </motion.li>
                    ))}
                  </ul>
                </motion.div>
              )}
            </AnimatePresence>
          </li>
        );
      })}
    </ol>
  );
}

/* ---------------- the way into the 3D site ---------------- */

type Switch = (m: 'detailed' | 'gate', from?: { x: number; y: number }) => void;
/** The middle of an element on screen: where the tunnel opens. */
const centre = (el: Element) => {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
};

function Gateway({ onSwitch }: { onSwitch: Switch }) {
  const [hover, setHover] = useState(false);
  const view = useRef<HTMLSpanElement>(null);
  return (
    <button className="cx-gate" onClick={() => onSwitch('detailed', view.current ? centre(view.current) : undefined)}
      onPointerEnter={() => setHover(true)} onPointerLeave={() => setHover(false)} onFocus={() => setHover(true)} onBlur={() => setHover(false)}>
      <span ref={view} className="cx-gate-view">
        <TunnelPreview hover={hover} />
        <span className="cx-gate-scan" aria-hidden />
        <span className="cx-gate-tag cx-mono" aria-hidden>ψ · tunnel open</span>
      </span>
      <span className="cx-gate-copy">
        <span className="cx-mono cx-gate-kicker">That was the one-minute version</span>
        <b>Tunnel into the full 3D tour</b>
        <small>All {PROJECTS.length} projects, with a 3D scene for every chapter.</small>
        <span className="cx-gate-go">Enter <ArrowRight className="h-4 w-4" aria-hidden /></span>
      </span>
    </button>
  );
}

/* ---------------- page ---------------- */

const CHAPTERS = [
  { id: 'cx-top', label: 'Intro' },
  { id: 'cx-agents', label: 'Agents' },
  { id: 'cx-research', label: 'Research' },
  { id: 'cx-data', label: 'Data' },
  { id: 'cx-projects', label: 'Projects' },
  { id: 'cx-hire', label: 'Next' },
];
const by = (slug: string) => PROJECTS.find((p) => p.slug === slug)!;
const STILL = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** A number that follows the scroll position through its chapter, instead of counting on a timer. */
function Scrub({ from = 0, to, p, decimals = 0, suffix = '' }: { from?: number; to: number; p: number; decimals?: number; suffix?: string }) {
  const k = STILL ? 1 : Math.min(1, Math.max(0, (p - 0.08) / 0.5));
  const v = from + (to - from) * (1 - Math.pow(1 - k, 3));
  return <span className="cx-scrub">{v.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}{suffix}</span>;
}

function Chapter({ id, n, kicker, title, children, tall = true, figure }: { id: string; n: number; kicker: string; title: ReactNode; children: ReactNode; tall?: boolean; figure?: number }) {
  return (
    <section id={id} className={`cx-ch ${tall ? 'tall' : ''}`}>
      <div className="cx-ch-pin">
        <div className="cx-ch-copy">
          <p className="cx-ch-kicker cx-mono"><b>{String(n).padStart(2, '0')}</b><i />{kicker}</p>
          <Heading id={`${id}-h`}>{title}</Heading>
          {children}
        </div>
        {STILL && figure !== undefined && <Figure n={figure} shown={TOP} />}
      </div>
    </section>
  );
}

export default function CrispView({ onSwitch }: { onSwitch: Switch }) {
  const [sup] = PEOPLE;
  const bar = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const [prog, setProg] = useState<number[]>(CHAPTERS.map(() => 0));
  const cine = useRef<Cine>({ chapter: 0, p: 0, dim: 0 });
  const root = useRef<HTMLDivElement>(null);
  useSpotlight(root);
  useEffect(() => {
    let raf = 0;
    const on = () => {
      raf = 0;
      const vh = window.innerHeight;
      const max = document.documentElement.scrollHeight - vh;
      bar.current?.style.setProperty('--p', String(max > 0 ? window.scrollY / max : 0));
      let now = 0;
      const ps = CHAPTERS.map((c, i) => {
        const el = document.getElementById(c.id);
        if (!el) return 0;
        const r = el.getBoundingClientRect();
        if (r.top < vh * 0.5) now = i;
        return Math.min(1, Math.max(0, (vh * 0.6 - r.top) / Math.max(1, r.height)));
      });
      setActive(now);
      setProg(ps);
      // projects and the closing chapter play over a dimmed stage
      cine.current = { chapter: now, p: ps[now], dim: now === 4 ? 0.72 : now === 5 ? 0.55 : 0 };
    };
    const req = () => { if (!raf) raf = requestAnimationFrame(on); };
    on();
    window.addEventListener('scroll', req, { passive: true });
    window.addEventListener('resize', req);
    return () => { window.removeEventListener('scroll', req); window.removeEventListener('resize', req); cancelAnimationFrame(raf); };
  }, []);
  const go = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  return (
    <MotionConfig reducedMotion="user">
      <div className="crisp cine" ref={root}>
        {!STILL && <Suspense fallback={null}><CineStageLazy cine={cine} shown={TOP} /></Suspense>}
        <div ref={bar} className="cx-progress" aria-hidden />

        {/* -------- top bar: who, where you are, the way into the 3D tour -------- */}
        <header className="cx-bar">
          <button className="cx-bar-name" onClick={() => onSwitch('gate')} title="Back to the start">
            <img src={img('sudarsan-color.webp')} alt="" width={28} height={28} />
            <span>Sudarsan R.</span>
          </button>
          <nav className="cx-bar-nav" aria-label="Chapters">
            {CHAPTERS.map((c, i) => (
              <a key={c.id} href={`#${c.id}`} className={i === active ? 'on' : ''} onClick={(e) => { e.preventDefault(); go(c.id); }}>
                <b>{String(i).padStart(2, '0')}</b><span>{c.label}</span>
              </a>
            ))}
          </nav>
          <button className="cx-bar-3d" onClick={(e) => onSwitch('detailed', centre(e.currentTarget))}><Portal /> <span>Full 3D</span></button>
        </header>

        <main className="cx-main">
          {/* -------- 00 hero -------- */}
          <section id="cx-top" className="cx-hero">
            <div className="cx-hero-copy">
              <p className="cx-eyebrow">CSE (AI &amp; ML) · VIT Chennai</p>
              <h1 className="cx-hero-name" aria-label="Sudarsan Ravichandran">
                {'Sudarsan'.split('').map((c, i) => <span key={i} style={{ ['--i' as string]: i }}>{c}</span>)}
                <br />
                <em>{'Ravichandran'.split('').map((c, i) => <span key={i} style={{ ['--i' as string]: i + 9 }}>{c}</span>)}</em>
              </h1>
              <p className="cx-hero-pitch">I build AI that learns from <em>its mistakes</em>, and the guardrails that keep it safe.</p>
              <div className="cx-hero-cta">
                <button className="cx-open" onClick={() => go('cx-hire')}><span className="cx-open-dot" aria-hidden />Open to internships</button>
                <ul className="cx-social">
                  {SOCIAL.map((x) => (
                    <li key={x.label}><a href={x.href} target="_blank" rel="noreferrer" title={x.label}><x.icon className="h-4 w-4" /><span>{x.label}</span></a></li>
                  ))}
                </ul>
              </div>
            </div>
            <div className="cx-ticker" aria-label="Highlights">
              <div className="cx-ticker-row">
                {[0, 1].map((k) => (
                  <ul key={k} aria-hidden={k === 1}>
                    {WINS.map((w) => <li key={w.label} className={w.gold ? 'gold' : ''}><b>{w.value}</b><span>{w.label}</span><small>{w.sub}</small></li>)}
                  </ul>
                ))}
              </div>
            </div>
            <span className="cx-hero-scroll cx-mono" aria-hidden>scroll</span>
          </section>

          {/* -------- 01 agents -------- */}
          <Chapter id="cx-agents" n={1} kicker="Agent safety" title={<>Every tool call <em>passes three checks</em></>} figure={1}>
            <div className="cx-big"><b><Scrub from={9.99} to={0.06} p={prog[1]} decimals={2} suffix=" ms" /></b><span>to stop a call outside its scope, before it runs. That is Choketap.</span></div>
            <ul className="cx-chips">
              {['choketap', 'sentinelmind', 'engram', 'aegis'].map((sl) => { const q = by(sl); return <li key={sl}><a className="cx-spot" href={q.repo} target="_blank" rel="noreferrer"><b>{q.name}</b><span>{q.tagline}</span><ArrowUpRight className="h-3.5 w-3.5" aria-hidden /></a></li>; })}
            </ul>
          </Chapter>

          {/* -------- 02 research -------- */}
          <Chapter id="cx-research" n={2} kicker="Research · NIT Trichy" title={<>RAG that <em>remembers its wrong answers</em></>} figure={2}>
            <div className="cx-big"><b><Scrub from={58} to={87.5} p={prog[2]} decimals={1} suffix="%" /></b><span>exact match on HotpotQA with GradeRAG, up from 58.0% with standard RAG. Rated Excellent; supervised by {sup.name}.</span></div>
            <ul className="cx-chips row">
              <li><a className="cx-spot" href={by('graderag').repo} target="_blank" rel="noreferrer"><b>GradeRAG</b><span>paper under review</span><ArrowUpRight className="h-3.5 w-3.5" aria-hidden /></a></li>
              <li><a className="cx-spot" href={PUBLICATION.url} target="_blank" rel="noreferrer"><b>IEEE paper</b><span>Schottky TFETs, 2026</span><ArrowUpRight className="h-3.5 w-3.5" aria-hidden /></a></li>
              <li className="gold"><a className="cx-spot" href={by('spatialauth').repo} target="_blank" rel="noreferrer"><b><Trophy className="mr-1 inline h-3.5 w-3.5" />Winner</b><span>{HACKATHON.name}</span><ArrowUpRight className="h-3.5 w-3.5" aria-hidden /></a></li>
            </ul>
          </Chapter>

          {/* -------- 03 data -------- */}
          <Chapter id="cx-data" n={3} kicker="Open data on Kaggle" title={<>A skin-cancer dataset <em>that doesn’t leak</em></>} figure={3}>
            <div className="cx-big"><b><Scrub to={25331} p={prog[3]} /></b><span>ISIC 2019 images, split by lesion so no lesion is in both train and test. 0 shared.</span></div>
            <SplitField parts={[{ label: 'train', n: 20308, color: '#22d3ee' }, { label: 'val', n: 2448, color: '#7dd3fc' }, { label: 'test', n: 2575, color: '#94a3b8' }]} per={50} unit="50 images" />
            <ul className="cx-chips row">
              <li><a className="cx-spot" href={DATASET.url} target="_blank" rel="noreferrer"><b>ISIC 2019, leakage-free</b><span>DOI 10.34740/kaggle/dsv/20910302</span><ArrowUpRight className="h-3.5 w-3.5" aria-hidden /></a></li>
              <li><a className="cx-spot" href={DATASET2.url} target="_blank" rel="noreferrer"><b>{DATASET2.short}</b><span>492 scans, preprocessed for brain-age models</span><ArrowUpRight className="h-3.5 w-3.5" aria-hidden /></a></li>
            </ul>
          </Chapter>

          {/* -------- 04 projects -------- */}
          <section id="cx-projects" className="cx-ch-projects">
            <div className="cx-ch-copy">
              <p className="cx-ch-kicker cx-mono"><b>04</b><i />Six of {PROJECTS.length} projects</p>
              <Heading id="cx-projects-h" note="Scroll, and they come to you one at a time.">The work <em>up close</em></Heading>
            </div>
            <Reel projects={top} />
          </section>

          {/* -------- 05 next -------- */}
          <section id="cx-hire" className="cx-ch-next">
            <div className="cx-ch-copy">
              <p className="cx-ch-kicker cx-mono"><b>05</b><i />What’s next</p>
              <Heading id="cx-hire-h" note="Click an area for the work behind it.">Open to <em>internships</em></Heading>
            </div>
            <Reveal className="cx-hire">
              <Areas />
              <a className="cx-mail" href={`mailto:${EMAIL}`}><Mail className="h-4 w-4" aria-hidden /><span>{EMAIL}</span><ArrowUpRight className="h-4 w-4" aria-hidden /></a>
            </Reveal>
            <Gateway onSwitch={onSwitch} />
            <footer className="cx-foot cx-mono cx-dim">
              <span>© 2026 Sudarsan Ravichandran</span>
              <span><Award className="mr-1 inline h-3.5 w-3.5" />OCI Generative AI and Data Science Professional</span>
            </footer>
          </section>
        </main>
      </div>
    </MotionConfig>
  );
}
