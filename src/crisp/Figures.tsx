import { lazy, Suspense } from 'react';
import { DOMAINS, PROJECTS } from '../data/projects';

const Scene3D = lazy(() => import('./Scenes'));
const STILL = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/*
 * The crisp view's figures: one small technical drawing per section, in place of decoration.
 * Each one shows how a piece of the work actually behaves, with numbers from the projects.
 * Lines draw themselves when a figure appears, and a token moves through each mechanism.
 */

const CYAN = '#22d3ee';
const RED = '#f87171';
const AMBER = '#fbbf24';
const GREEN = '#34d399';

/** Fig. 1: the loop behind most of the work. */
function Loop() {
  const loop = 'M160,34 A116,84 0 0 1 276,118 A116,84 0 0 1 160,202 A116,84 0 0 1 44,118 A116,84 0 0 1 160,34';
  const nodes = [
    { x: 160, y: 34, t: 'answer', dx: 0, dy: -16, a: 'middle' },
    { x: 276, y: 118, t: 'graded wrong', dx: 0, dy: 30, a: 'middle' },
    { x: 160, y: 202, t: 'stored as a mistake', dx: 0, dy: 30, a: 'middle' },
    { x: 44, y: 118, t: 'recalled as a warning', dx: 0, dy: 30, a: 'middle' },
  ] as const;
  return (
    <svg viewBox="0 0 320 250" className="fg">
      <path d={loop} className="fg-line draw" pathLength={1} />
      {nodes.map((n, i) => (
        <g key={n.t} className="fg-pop" style={{ ['--i' as string]: i }}>
          <circle cx={n.x} cy={n.y} r={9} className={`fg-node ${i === 1 ? 'bad' : i === 3 ? 'warn' : ''}`} />
          <text x={n.x + n.dx} y={n.y + n.dy} textAnchor={n.a} className="fg-label">{n.t}</text>
        </g>
      ))}
      <text x="160" y="112" textAnchor="middle" className="fg-serif">learns from</text>
      <text x="160" y="134" textAnchor="middle" className="fg-serif">its mistakes</text>
      <circle r="5.5" className="fg-token">
        <animateMotion dur="6s" repeatCount="indefinite" path={loop} />
        <animate attributeName="fill" dur="6s" repeatCount="indefinite" values={`${CYAN};${CYAN};${RED};${RED};${AMBER};${AMBER};${CYAN};${CYAN}`} keyTimes="0;0.24;0.26;0.49;0.51;0.74;0.76;1" />
      </circle>
    </svg>
  );
}

/** Fig. 2: Choketap. Every tool call passes three checks; one outside the allowed scope stops at the first. */
function Checkpoint() {
  const gates = [{ x: 122, t: 'policy' }, { x: 164, t: 'taint' }, { x: 206, t: 'intent' }];
  return (
    <svg viewBox="0 0 320 250" className="fg">
      <rect x="8" y="88" width="62" height="74" rx="10" className="fg-box draw" pathLength={1} />
      <text x="39" y="130" textAnchor="middle" className="fg-label strong">agent</text>
      <rect x="250" y="88" width="62" height="74" rx="10" className="fg-box draw" pathLength={1} />
      <text x="281" y="130" textAnchor="middle" className="fg-label strong">tool</text>
      {gates.map((g, i) => (
        <g key={g.t} className="fg-pop" style={{ ['--i' as string]: i + 1 }}>
          <line x1={g.x} y1="62" x2={g.x} y2="188" className="fg-gate" />
          <text x={g.x} y="52" textAnchor="middle" className="fg-label">{g.t}</text>
        </g>
      ))}
      <line x1="122" y1="62" x2="122" y2="188" className="fg-gate hit">
        <animate attributeName="opacity" dur="3.2s" repeatCount="indefinite" values="0;0;1;1;0" keyTimes="0;0.36;0.4;0.8;1" />
      </line>
      <path d="M70,106 H250" className="fg-line faint" />
      <path d="M70,144 H122" className="fg-line faint" />
      <circle r="5.5" fill={GREEN}>
        <animateMotion dur="3.2s" repeatCount="indefinite" path="M70,106 H250" />
      </circle>
      <circle r="5.5" fill={RED}>
        <animateMotion dur="3.2s" repeatCount="indefinite" path="M70,144 H116" keyPoints="0;1;1" keyTimes="0;0.38;1" calcMode="linear" />
        <animate attributeName="opacity" dur="3.2s" repeatCount="indefinite" values="1;1;0;0" keyTimes="0;0.8;0.9;1" />
      </circle>
      <text x="18" y="80" className="fg-label small ok">allowed</text>
      <text x="18" y="180" className="fg-label small bad">out of scope</text>
      <text x="122" y="212" textAnchor="middle" className="fg-label bad">blocked in 0.06 ms
        <animate attributeName="opacity" dur="3.2s" repeatCount="indefinite" values="0;0;1;1;0" keyTimes="0;0.38;0.42;0.8;1" />
      </text>
    </svg>
  );
}

/** Fig. 3: GradeRAG. A wrong answer goes into the mistake graph and comes back as a warning. */
function GradeRag() {
  const steps = [{ x: 44, t: 'question' }, { x: 124, t: 'retrieve' }, { x: 204, t: 'answer' }, { x: 280, t: 'grade' }];
  const graph = [[236, 178], [266, 200], [292, 176], [258, 222], [214, 206]] as const;
  const run = 'M44,58 H280 V178';
  return (
    <svg viewBox="0 0 320 250" className="fg">
      <path d="M44,58 H280" className="fg-line draw" pathLength={1} />
      {steps.map((s, i) => (
        <g key={s.t} className="fg-pop" style={{ ['--i' as string]: i }}>
          <rect x={s.x - 30} y="46" width="60" height="24" rx="12" className="fg-pill" />
          <text x={s.x} y="62" textAnchor="middle" className="fg-label">{s.t}</text>
        </g>
      ))}
      <path d="M280,70 V170" className="fg-line faint" />
      {graph.map(([x, y], i) => graph.slice(i + 1).map(([x2, y2]) => (Math.hypot(x - x2, y - y2) < 52 ? <line key={`${x}${y}${x2}`} x1={x} y1={y} x2={x2} y2={y2} className="fg-edge" /> : null)))}
      {graph.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i === 2 ? 0 : 5} className="fg-node small" />)}
      <circle cx="292" cy="176" r="6" fill={RED}>
        <animate attributeName="opacity" dur="5s" repeatCount="indefinite" values="0;0;1;1;0" keyTimes="0;0.6;0.62;0.95;1" />
      </circle>
      <text x="250" y="244" textAnchor="middle" className="fg-label">mistake graph</text>
      <path d="M222,196 C150,226 112,150 124,74" className="fg-warn">
        <animate attributeName="opacity" dur="5s" repeatCount="indefinite" values="0;0;1;1;0" keyTimes="0;0.64;0.7;0.95;1" />
      </path>
      <text x="96" y="186" textAnchor="middle" className="fg-label warn">warning on a
        <tspan x="96" dy="13">similar question</tspan>
        <animate attributeName="opacity" dur="5s" repeatCount="indefinite" values="0;0;1;1;0" keyTimes="0;0.66;0.72;0.95;1" />
      </text>
      <circle r="5.5">
        <animateMotion dur="5s" repeatCount="indefinite" path={run} keyPoints="0;1;1" keyTimes="0;0.6;1" calcMode="linear" />
        <animate attributeName="fill" dur="5s" repeatCount="indefinite" values={`${CYAN};${CYAN};${RED};${RED}`} keyTimes="0;0.4;0.42;1" />
        <animate attributeName="opacity" dur="5s" repeatCount="indefinite" values="1;1;0;0" keyTimes="0;0.6;0.61;1" />
      </circle>
      <text x="44" y="112" className="fg-num">58.0%<tspan className="fg-arrow"> → </tspan><tspan className="fg-num hi">87.5%</tspan></text>
      <text x="44" y="128" className="fg-label small">exact match, HotpotQA</text>
    </svg>
  );
}

/** Fig. 4: two photos of one lesion. Split at random they can land on both sides; split by lesion they cannot. */
function Split() {
  const cols = [{ x: 18, w: 150, t: 'train' }, { x: 176, w: 60, t: 'val' }, { x: 244, w: 60, t: 'test' }];
  const hues = ['#22d3ee', '#a78bfa', '#f472b6', '#fbbf24', '#34d399', '#7dd3fc'];
  // [colour, column, slot]: the same colour is the same lesion
  const random: [number, number, number][] = [[0, 0, 0], [0, 0, 1], [1, 0, 2], [1, 0, 3], [2, 0, 4], [2, 2, 0], [3, 0, 5], [3, 0, 6], [4, 1, 0], [4, 1, 1], [5, 2, 1], [5, 2, 2]];
  const lesion: [number, number, number][] = [[0, 0, 0], [0, 0, 1], [1, 0, 2], [1, 0, 3], [2, 0, 4], [2, 0, 5], [3, 0, 6], [3, 0, 7], [4, 1, 0], [4, 1, 1], [5, 2, 0], [5, 2, 1]];
  const pos = (row: number, col: number, slot: number) => {
    const c = cols[col];
    const per = col === 0 ? 4 : 2;
    return [c.x + 18 + (slot % per) * (col === 0 ? 36 : 24), row + 26 + Math.floor(slot / per) * 22] as const;
  };
  const rows = [{ y: 30, t: 'split at random', d: random }, { y: 140, t: 'split by lesion', d: lesion }];
  return (
    <svg viewBox="0 0 320 250" className="fg">
      {rows.map((r, ri) => (
        <g key={r.t}>
          <text x="18" y={r.y - 8} className={`fg-label strong ${ri === 0 ? 'bad' : 'ok'}`}>{r.t}{ri === 0 ? ': one lesion leaks' : ': none leak'}</text>
          {cols.map((c) => (
            <g key={c.t}>
              <rect x={c.x} y={r.y} width={c.w} height="72" rx="8" className="fg-box" />
              <text x={c.x + c.w - 8} y={r.y + 66} textAnchor="end" className="fg-label small">{c.t}</text>
            </g>
          ))}
          {r.d.map(([h, col, slot], i) => {
            const [x, y] = pos(r.y, col, slot);
            return <circle key={i} cx={x} cy={y} r="6" fill={hues[h]} className="fg-drop" style={{ ['--i' as string]: i + ri * 12 }} />;
          })}
        </g>
      ))}
      {(() => {
        const [x1, y1] = pos(30, 0, 4);
        const [x2, y2] = pos(30, 2, 0);
        return <path d={`M${x1},${y1} C${x1 + 40},${y1 - 40} ${x2 - 40},${y2 - 40} ${x2},${y2}`} className="fg-leak" />;
      })()}
      <text x="160" y="244" textAnchor="middle" className="fg-label small">same colour = two photos of the same lesion</text>
    </svg>
  );
}

/** Fig. 5: all projects by area; the six on this page are outlined. */
function Waffle({ shown }: { shown: string[] }) {
  const order = DOMAINS.flatMap((d) => PROJECTS.filter((p) => p.domain === d.id).map((p) => ({ p, d })));
  const cols = 7;
  const size = 28;
  const gap = 7;
  const x0 = (320 - (cols * size + (cols - 1) * gap)) / 2;
  return (
    <svg viewBox="0 0 320 250" className="fg">
      {order.map(({ p, d }, i) => {
        const x = x0 + (i % cols) * (size + gap);
        const y = 14 + Math.floor(i / cols) * (size + gap);
        const on = shown.includes(p.slug);
        return (
          <rect key={p.slug} x={x} y={y} width={size} height={size} rx="6" fill={d.color} className={`fg-cell ${on ? 'on' : ''}`} style={{ ['--i' as string]: i }}>
            <title>{p.name}</title>
          </rect>
        );
      })}
      {DOMAINS.map((d, i) => {
        const n = PROJECTS.filter((p) => p.domain === d.id).length;
        const x = 40 + (i % 2) * 140;
        const y = 208 + Math.floor(i / 2) * 17;
        return (
          <g key={d.id}>
            <rect x={x} y={y - 9} width="10" height="10" rx="2" fill={d.color} />
            <text x={x + 16} y={y} className="fg-label small">{d.label} · {n}</text>
          </g>
        );
      })}
    </svg>
  );
}

export const FIGURES = [
  { title: 'The loop behind most of my work', caption: 'A wrong answer is not thrown away. It is stored, and it comes back as a warning the next time a similar problem appears.', draw: () => <Loop /> },
  { title: 'Choketap, a checkpoint for agents', caption: 'Every tool call an AI agent makes passes three checks before it runs. A call outside the allowed scope stops at the first one, in 0.06 ms.', draw: () => <Checkpoint /> },
  { title: 'GradeRAG, from my NIT Trichy internship', caption: 'Each wrong answer becomes a node in a Mistake Knowledge Graph, and similar past mistakes are retrieved as warnings.', draw: () => <GradeRag /> },
  { title: 'Why my ISIC split is by lesion', caption: 'Many ISIC photos show the same lesion twice. A random split can put one lesion in both train and test, which inflates the score.', draw: () => <Split /> },
  { title: `All ${PROJECTS.length} projects, by area`, caption: 'The six outlined are on this page. The rest are in the 3D tour.', draw: (shown: string[]) => <Waffle shown={shown} /> },
];

/** A numbered figure with its caption. `n` is 0-based. */
export function Figure({ n, shown, inline }: { n: number; shown: string[]; inline?: boolean }) {
  const f = FIGURES[n];
  return (
    <figure className={`cx-fig ${inline ? 'inline' : ''}`}>
      <div className="cx-fig-art">
        {STILL ? f.draw(shown) : <Suspense fallback={f.draw(shown)}><Scene3D n={n} shown={shown} /></Suspense>}
      </div>
      <figcaption>
        <b>Fig. {n + 1}</b> {f.title}. <span>{f.caption}</span>
      </figcaption>
    </figure>
  );
}
