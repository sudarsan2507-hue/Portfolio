import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { ArrowLeft, ArrowRight, ArrowUpRight, Award, BookOpen, ChevronDown, Database, Github, Globe, Linkedin, Mail, Plus, Trophy } from 'lucide-react';
import { TunnelPreview } from './QuantumTunnel';
import { Figure, FIGURES } from './Figures';
import { DATASET, DATASET2, domainById, EMAIL, HACKATHON, INTERN_AREAS, LINKS, PEOPLE, PROJECTS, PUBLICATION, type Project } from '../data/projects';

/*
 * The crisp view: a one-minute read. A sticky profile column on the left, and on the right:
 * proof tiles, what I want to do next (internship areas that open to their repos), research,
 * datasets in one tabbed card, and six projects that open in place. Beside them, the profile
 * column shows one small technical figure per section: how that piece of the work behaves.
 */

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

const SECTIONS = [
  { id: 'cx-highlights', label: 'Highlights' },
  { id: 'cx-hire', label: 'Open to' },
  { id: 'cx-research', label: 'Research' },
  { id: 'cx-datasets', label: 'Datasets' },
  { id: 'cx-projects', label: 'Projects' },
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
      <h2 ref={ref} id={id}>{children}</h2>
      {note && <p>{note}</p>}
    </header>
  );
}

/** Counts up to a number the first time it scrolls into view. */
function Count({ to, decimals = 0, prefix = '', suffix = '' }: { to: number; decimals?: number; prefix?: string; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [v, setV] = useState(0);
  useEffect(() => {
    if (!ref.current) return;
    let raf = 0;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      const t0 = performance.now();
      const tick = (t: number) => {
        const k = Math.min(1, (t - t0) / 1400);
        setV(to * (1 - Math.pow(1 - k, 3)));
        if (k < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    });
    io.observe(ref.current);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [to]);
  return <span ref={ref}>{prefix}{v.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}{suffix}</span>;
}

/** Three rings turning in 3D: the way into the detailed view. */
function Portal() {
  return (
    <span className="cx-portal-rings small" aria-hidden>
      <i /><i /><i /><b />
    </span>
  );
}

/* ---------------- internship areas ---------------- */

function Areas() {
  const [open, setOpen] = useState<string | null>(INTERN_AREAS[0].id);
  return (
    <ol className="cx-areas">
      {INTERN_AREAS.map((a, i) => {
        const on = open === a.id;
        return (
          <li key={a.id} className={on ? 'on' : ''} style={{ ['--c' as string]: a.color }}
           >
            <button className="cx-area-head" aria-expanded={on} aria-controls={`area-${a.id}`} onClick={() => setOpen(on ? null : a.id)}
             >
              <span className="cx-area-n">{String(i + 1).padStart(2, '0')}</span>
              <span className="cx-area-title">{a.title}</span>
              <span className={`cx-area-status ${a.status === 'Ready' ? 'ready' : ''}`}>{a.status}</span>
              <span className="cx-area-count" aria-label={`${a.proofs.length} pieces of work`}>
                {a.proofs.map((p) => <i key={p.name} />)}
              </span>
              <ChevronDown className="cx-area-chev h-4 w-4" aria-hidden />
            </button>
            <AnimatePresence initial={false}>
              {on && (
                <motion.div id={`area-${a.id}`} className="cx-area-body" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.45, ease: EASE }}>
                  <p className="cx-area-why">{a.why}</p>
                  <ul>
                    {a.proofs.map((p, k) => (
                      <motion.li key={p.name} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.08 + k * 0.06, duration: 0.35, ease: EASE }}>
                        <a href={p.href} target="_blank" rel="noreferrer">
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

/* ---------------- datasets: one card, two tabs ---------------- */

const DS = [
  {
    id: 'isic', tab: 'ISIC 2019', title: 'ISIC 2019, leakage-free', sub: 'Skin-cancer images',
    doi: '10.34740/kaggle/dsv/20910302', body: 'Many ISIC photos show the same lesion twice, so a random split leaks. This version splits by lesion, cleans every image and resizes it to 224 × 224.',
    nums: [{ to: 25331, label: 'images, 8 classes' }, { text: '0', label: 'lesions shared across splits' }],
    split: 'train 20,308 · val 2,448 · test 2,575 · 0.3 GB, down from 9.1 GB',
    links: [{ label: 'View on Kaggle', href: DATASET.url }],
  },
  {
    id: 'ixi', tab: 'IXI brain MRI', title: DATASET2.short, sub: 'Preprocessed for brain-age models',
    doi: DATASET2.doiLabel, body: 'T1 scans from the public IXI collection, skull-stripped and registered to one template, with age, sex, site and scanner in one labels file. They are the scans from my iAudit fairness audit.',
    nums: [{ to: 492, label: 'scans, one per person' }, { text: '1 mm', label: 'MNI152 space, 182 × 218 × 182' }],
    split: `train 393 · val 49 · test 50 · split by subject · ${DATASET2.licence}`,
    links: [{ label: 'View on Kaggle', href: DATASET2.url }, { label: 'Starter notebook', href: DATASET2.notebook }],
  },
] as const;

function Datasets() {
  const [tab, setTab] = useState(0);
  const d = DS[tab];
  return (
    <Reveal as="article" className="cx-card cx-ds" shape>
      <div className="cx-tabs" role="tablist" aria-label="Datasets">
        {DS.map((x, i) => (
          <button key={x.id} role="tab" aria-selected={tab === i} aria-controls="cx-ds-panel" onClick={() => setTab(i)}>
            {tab === i && <motion.span layoutId="cx-tab" className="cx-tab-pill" transition={{ type: 'spring', stiffness: 420, damping: 36 }} />}
            <span>{x.tab}</span>
          </button>
        ))}
      </div>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={d.id} id="cx-ds-panel" role="tabpanel" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.28, ease: EASE }}>
          <div className="cx-mono cx-k">DOI {d.doi}</div>
          <h3>{d.title} <small>{d.sub}</small></h3>
          <p>{d.body}</p>
          <div className="cx-nums two">
            {d.nums.map((n) => (
              <div key={n.label}><b>{'to' in n ? <Count to={n.to} /> : n.text}</b><span>{n.label}</span></div>
            ))}
          </div>
          <div className="cx-split" aria-hidden><i /><i /><i /></div>
          <p className="cx-mono cx-dim">{d.split}</p>
          <div className="cx-links">
            {d.links.map((l) => <a key={l.href} className="cx-text-link" href={l.href} target="_blank" rel="noreferrer">{l.label} <ArrowUpRight className="h-4 w-4" /></a>)}
          </div>
        </motion.div>
      </AnimatePresence>
    </Reveal>
  );
}

/* ---------------- projects that open in place ---------------- */

function ProjectCard({ p, open, onToggle, delay }: { p: Project; open: boolean; onToggle: () => void; delay: number }) {
  const d = domainById[p.domain];
  const m = p.metrics?.[0];
  return (
    <motion.article layout transition={{ layout: { duration: 0.5, ease: EASE } }} className={`cx-proj ${open ? 'open' : ''}`} style={{ ['--c' as string]: d.color }}
     >
      <Reveal className="cx-proj-inner" delay={delay}>
        {p.image && (
          <motion.a layout="position" href={p.repo} target="_blank" rel="noreferrer" className="cx-proj-img" aria-label={`${p.name} on GitHub`}>
            <img src={img(p.image.src)} alt={p.image.caption} loading="lazy" />
            {p.image.illustration && <span className="cx-illu">Illustration</span>}
            {m && <b className="cx-badge">{m.value}<small>{m.label}</small></b>}
          </motion.a>
        )}
        <motion.div layout="position" className="cx-proj-body">
          <div className="cx-mono cx-accent">{(p.context ?? d.label).split(' · ').slice(0, 2).join(' · ')}</div>
          <h3>{p.name}</h3>
          <p>{p.tagline}</p>
          <button className="cx-more" aria-expanded={open} onClick={onToggle}>
            <Plus className="h-3.5 w-3.5" aria-hidden /> {open ? 'Less' : 'How it works'}
          </button>
          <AnimatePresence initial={false}>
            {open && (
              <motion.div className="cx-proj-more" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.4, ease: EASE }}>
                <p>{p.description}</p>
                {p.role && <p className="cx-role"><b>My part.</b> {p.role}</p>}
                {p.metrics && p.metrics.length > 1 && (
                  <div className="cx-proj-metrics">
                    {p.metrics.slice(0, 3).map((x) => <div key={x.label}><b>{x.value}</b><span>{x.label}</span></div>)}
                  </div>
                )}
                <p className="cx-mono cx-dim">{p.stack.join(' · ')}</p>
                <div className="cx-links">
                  <a className="cx-text-link" href={p.repo} target="_blank" rel="noreferrer">Repository <ArrowUpRight className="h-4 w-4" /></a>
                  {p.live && <a className="cx-text-link" href={p.live.url} target="_blank" rel="noreferrer">{p.live.label} <ArrowUpRight className="h-4 w-4" /></a>}
                  {p.branch && <a className="cx-text-link" href={p.branch.url} target="_blank" rel="noreferrer">{p.branch.label} <ArrowUpRight className="h-4 w-4" /></a>}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </Reveal>
    </motion.article>
  );
}

function Projects() {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <div className="cx-projects">
      {top.map((p, i) => (
        <ProjectCard key={p.slug} p={p} open={open === p.slug} delay={(i % 2) * 90} onToggle={() => setOpen(open === p.slug ? null : p.slug)} />
      ))}
    </div>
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

export default function CrispView({ onSwitch }: { onSwitch: Switch }) {
  const [sup, mentor] = PEOPLE;
  const bar = useRef<HTMLDivElement>(null);
  const [scrolled, setScrolled] = useState(false);
  const [active, setActive] = useState(0);
  useEffect(() => {
    const on = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      bar.current?.style.setProperty('--p', String(max > 0 ? window.scrollY / max : 0));
      setScrolled(window.scrollY > 420);
      let now = 0;
      SECTIONS.forEach((sec, i) => {
        const el = document.getElementById(sec.id);
        if (el && el.getBoundingClientRect().top < window.innerHeight * 0.3) now = i;
      });
      setActive(now);
    };
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  const go = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  return (
    <MotionConfig reducedMotion="user">
      <div className="crisp">
        <div ref={bar} className="cx-progress" aria-hidden />

        <button className={`cx-portal ${scrolled ? 'show' : ''}`} onClick={(e) => onSwitch('detailed', centre(e.currentTarget.querySelector('.cx-portal-rings') ?? e.currentTarget))} aria-label="Open the full 3D view">
          <Portal />
          <span><b>Full 3D view</b>all {PROJECTS.length} projects</span>
        </button>

        <div className="cx-page">
          {/* -------- profile column -------- */}
          <aside className="cx-profile">
            <div className="cx-profile-inner">
              <img className="cx-photo" src={img('sudarsan-color.webp')} alt="Sudarsan Ravichandran" width={560} height={560} />
              <p className="cx-eyebrow">CSE (AI &amp; ML) · VIT Chennai</p>
              <h1 className="cx-name">Sudarsan<br /><span>Ravichandran</span></h1>
              <p className="cx-pitch">I build AI that learns from <em>its mistakes</em>, and the guardrails that keep it safe.</p>
              <button className="cx-open" onClick={() => go('cx-hire')}>
                <span className="cx-open-dot" aria-hidden />
                Open to internships · AI safety, security, data
              </button>
              <ul className="cx-social">
                {SOCIAL.map((s) => (
                  <li key={s.label}>
                    <a href={s.href} target="_blank" rel="noreferrer" title={s.label}><s.icon className="h-4 w-4" /><span>{s.label}</span></a>
                  </li>
                ))}
              </ul>
              {/* the figure for the section you are reading; its dots are the section menu */}
              <div className="cx-fig-slot">
                <nav className="cx-fig-nav" aria-label="Sections">
                  {SECTIONS.map((sec, i) => (
                    <a key={sec.id} href={`#${sec.id}`} className={i === active ? 'on' : ''} onClick={(e) => { e.preventDefault(); go(sec.id); }} title={sec.label}>
                      <i /><span>{sec.label}</span>
                    </a>
                  ))}
                </nav>
                <AnimatePresence mode="wait">
                  <motion.div key={active} className="cx-fig-swap" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.35, ease: EASE }}>
                    <Figure n={Math.min(active, FIGURES.length - 1)} shown={TOP} />
                  </motion.div>
                </AnimatePresence>
              </div>
              <button className="cx-back-link" onClick={() => onSwitch('gate')}><ArrowLeft className="h-3.5 w-3.5" /> Back to the start</button>
            </div>
          </aside>

          {/* -------- content column -------- */}
          <main className="cx-content">
            <section id="cx-highlights" aria-label="Highlights" className="cx-wins" data-shape="">
              {WINS.map((w, i) => (
                <Reveal key={w.label} className={`cx-win ${w.gold ? 'gold' : ''}`} delay={i * 60}>
                  <b>{w.value}</b>
                  <span>{w.label}</span>
                  <small>{w.sub}</small>
                </Reveal>
              ))}
            </section>
            <Figure n={0} shown={TOP} inline />

            <Heading id="cx-hire" note="Click an area to see the work behind it.">Open to internships</Heading>
            <Figure n={1} shown={TOP} inline />
            <Reveal className="cx-hire" shape>
              <Areas />
              <a className="cx-mail" href={`mailto:${EMAIL}`}>
                <Mail className="h-4 w-4" aria-hidden />
                <span>{EMAIL}</span>
                <ArrowUpRight className="h-4 w-4" aria-hidden />
              </a>
            </Reveal>

            <Heading id="cx-research">Research <em>&amp; recognition</em></Heading>
            <Figure n={2} shown={TOP} inline />
            <div className="cx-bento">
              <Reveal as="article" className="cx-card wide" shape>
                <div className="cx-mono cx-k">Research internship · NIT Trichy · May to July 2026</div>
                <h3>GradeRAG <small>RAG that remembers its wrong answers</small></h3>
                <p>Every wrong answer goes into a Mistake Knowledge Graph and comes back as a warning on similar questions. Rated <b>Excellent</b>; paper under review.</p>
                <div className="cx-compare" aria-label="Exact match on HotpotQA: 58 percent with standard RAG, 87.5 percent with GradeRAG">
                  <div><span>Standard RAG</span><i style={{ ['--w' as string]: '58%' }} /><b>58.0%</b></div>
                  <div className="mine"><span>GradeRAG</span><i style={{ ['--w' as string]: '87.5%' }} /><b><Count to={87.5} decimals={1} suffix="%" /></b></div>
                </div>
                <p className="cx-mono cx-dim">+29.5 points exact match · 5 of 6 model–dataset pairs improved · 3 LLMs</p>
                <p className="cx-people-line">Supervised by <b>{sup.name}</b> · mentored by <b>{mentor.name}</b></p>
              </Reveal>

              <Reveal as="article" className="cx-card" shape style={{ ['--c' as string]: '#fbbf24' }}>
                <div className="cx-mono cx-k">Hackathons</div>
                <ol className="cx-steps">
                  <li className="gold"><Trophy className="h-4 w-4" /><div><b>Winner · {HACKATHON.name}</b><span>spatialAuth: I built the ML login backend</span></div></li>
                  <li><Award className="h-4 w-4" /><div><b>Finalist · ET AI Hackathon 2026</b><span>Aegis AI: I owned Fraud Shield</span></div></li>
                  <li><Globe className="h-4 w-4" /><div><b>Selected · Junction, Europe</b><span>Hand-picked from a global pool</span></div></li>
                </ol>
              </Reveal>

              <Reveal as="article" className="cx-card" shape delay={90}>
                <div className="cx-mono cx-k">IEEE publication · 2026</div>
                <h3 className="sm">{PUBLICATION.title}</h3>
                <svg className="cx-band" viewBox="0 0 300 70" aria-hidden>
                  <path d="M0 22 H70 C95 22 95 6 110 6 C140 6 150 40 300 40" /><path d="M0 22 H70 C95 22 95 36 110 36 C140 36 150 66 300 66" className="v" />
                  <circle r="3.5"><animateMotion dur="2.6s" repeatCount="indefinite" path="M0 26 H70 L112 12 C140 12 150 44 300 44" /></circle>
                  <circle r="3.5"><animateMotion dur="2.6s" begin="1.3s" repeatCount="indefinite" path="M0 26 H70 L112 12 C140 12 150 44 300 44" /></circle>
                </svg>
                <a className="cx-text-link" href={PUBLICATION.url} target="_blank" rel="noreferrer">Read on IEEE Xplore <ArrowUpRight className="h-4 w-4" /></a>
              </Reveal>
            </div>

            <Heading id="cx-datasets">Open datasets <em>on Kaggle</em></Heading>
            <Figure n={3} shown={TOP} inline />
            <Datasets />

            <Heading id="cx-projects" note="Open a card for how it works and my part.">Six projects <em>worth your time</em></Heading>
            <Figure n={4} shown={TOP} inline />
            <div data-shape="">
              <Projects />
            </div>

            <Gateway onSwitch={onSwitch} />

            <footer className="cx-foot cx-mono cx-dim">
              <span>© 2026 Sudarsan Ravichandran</span>
              <span><Award className="mr-1 inline h-3.5 w-3.5" />OCI Generative AI and Data Science Professional</span>
            </footer>
          </main>
        </div>
      </div>
    </MotionConfig>
  );
}
