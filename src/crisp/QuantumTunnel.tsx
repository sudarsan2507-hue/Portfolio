import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

/*
 * The quantum tunnel: one fragment shader, used twice.
 *  - TunnelPreview: a small live aperture inside the "enter the 3D tour" card, drifting slowly.
 *  - TunnelOverlay: on click, the same tunnel bursts out of that aperture to fill the screen,
 *    accelerates through rings of probability density, and collapses to white while the
 *    3D site loads underneath. Raw WebGL, no three.js, so it costs almost nothing.
 */

const VERT = `#version 300 es
in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }`;

const FRAG = `#version 300 es
precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform float uP;       // 0..1 progress of the jump (overlay only)
uniform vec2 uOrigin;   // where the tunnel opens, in pixels
uniform float uIdle;    // 1 for the small preview
uniform float uHover;
out vec4 o;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

void main() {
  float p = uP;
  // the vanishing point slides from the aperture to the middle of the screen
  vec2 c = mix(uOrigin, uRes * 0.5, (1.0 - uIdle) * smoothstep(0.05, 0.5, p));
  vec2 uv = (gl_FragCoord.xy - c) / min(uRes.x, uRes.y);
  float r = length(uv);
  float a = atan(uv.y, uv.x);

  // depth along the tunnel: slow drift, then a hard acceleration
  float travel = uTime * (0.55 + uHover * 0.9) + (1.0 - uIdle) * 10.0 * p * p * p;
  float z = 0.32 / (r + 0.015) + travel;

  // rings receding into the tunnel
  float rings = pow(0.5 + 0.5 * sin(z * 6.2832), 22.0);
  // two interfering waves: a probability density |psi|^2
  float psi = sin(z * 2.6 - uTime * 1.7) * cos(a * 5.0 + z * 1.1);
  float dens = psi * psi;
  // filaments running along the walls, twisting as you go
  float fil = pow(0.5 + 0.5 * cos(a * 18.0 + z * 0.9 + uTime * 0.2), 46.0);
  // sparks streaking past
  vec2 cell = vec2(floor((a + 3.1416) * 48.0 / 6.2832), floor(z * 1.6));
  float spark = step(0.94, hash(cell)) * smoothstep(0.25, 0.0, abs(fract(z * 1.6) - 0.5));

  vec3 cyan = vec3(0.133, 0.827, 0.933);
  vec3 violet = vec3(0.655, 0.545, 0.98);
  vec3 col = mix(violet, cyan, 0.5 + 0.5 * sin(z * 0.55 + a));
  vec3 lit = col * (rings * 1.1 + dens * 0.5 + fil * 0.55) + vec3(1.0) * spark;
  // a bright core at the vanishing point, stronger as you fall in
  lit += vec3(0.85, 0.95, 1.0) * (0.03 + 0.06 * p) / (r + 0.03);
  lit *= 1.0 - 0.45 * smoothstep(0.45, 1.25, r);

  float alpha = 1.0;
  if (uIdle < 0.5) {
    // the opening: a circle that grows from the aperture until it covers the screen
    float rad = mix(0.06, 1.9, smoothstep(0.0, 0.42, p));
    float inside = smoothstep(rad, rad - 0.012, r);
    float rim = exp(-abs(r - rad) * 70.0) * (1.0 - smoothstep(0.3, 0.45, p));
    lit = lit * inside + cyan * rim * 1.6;
    alpha = max(inside, rim);
    // collapse: everything goes to white
    float flash = smoothstep(0.6, 0.82, p);
    lit = mix(lit, vec3(1.0), flash);
    alpha = mix(alpha, 1.0, flash);
  }
  o = vec4(lit * alpha, alpha);
}`;

type Uniforms = { time: number; p: number; origin: [number, number]; idle: number; hover: number };

/** Compiles the shader onto a canvas and returns a draw function. */
function setup(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl2', { premultipliedAlpha: true, alpha: true, antialias: false });
  if (!gl) return null;
  const sh = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.warn(gl.getShaderInfoLog(s));
    return s;
  };
  const prog = gl.createProgram()!;
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog);
  gl.useProgram(prog);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'aPos');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const u = (n: string) => gl.getUniformLocation(prog, n);
  const U = { res: u('uRes'), time: u('uTime'), p: u('uP'), origin: u('uOrigin'), idle: u('uIdle'), hover: u('uHover') };
  return {
    draw(v: Uniforms) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(U.res, canvas.width, canvas.height);
      gl.uniform1f(U.time, v.time);
      gl.uniform1f(U.p, v.p);
      gl.uniform2f(U.origin, v.origin[0], v.origin[1]);
      gl.uniform1f(U.idle, v.idle);
      gl.uniform1f(U.hover, v.hover);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    dispose() {
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}

/** The small live tunnel inside the card. Runs only while it is on screen. */
export function TunnelPreview({ hover }: { hover: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const hoverRef = useRef(hover);
  hoverRef.current = hover;
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const g = setup(canvas);
    if (!g) return;
    let raf = 0;
    let visible = false;
    let h = 0;
    const t0 = performance.now();
    const fit = () => {
      const d = Math.min(window.devicePixelRatio, 1.5);
      canvas.width = Math.max(1, Math.round(canvas.clientWidth * d));
      canvas.height = Math.max(1, Math.round(canvas.clientHeight * d));
    };
    const frame = () => {
      h += ((hoverRef.current ? 1 : 0) - h) * 0.06;
      g.draw({ time: (performance.now() - t0) / 1000, p: 0, origin: [canvas.width / 2, canvas.height / 2], idle: 1, hover: h });
      if (visible) raf = requestAnimationFrame(frame);
    };
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      cancelAnimationFrame(raf);
      if (visible) raf = requestAnimationFrame(frame);
    });
    const ro = new ResizeObserver(fit);
    fit();
    io.observe(canvas);
    ro.observe(canvas);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      g.dispose();
    };
  }, []);
  return <canvas ref={ref} className="qt-preview" aria-hidden />;
}

const DURATION = 1900;
const PEAK = 0.82;

/**
 * The full-screen jump. Opens at (x, y), calls onPeak at the white-out so the 3D site can take
 * over underneath, then fades away and calls onDone.
 */
export function TunnelOverlay({ x, y, onPeak, onDone }: { x: number; y: number; onPeak: () => void; onDone: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const cb = useRef({ onPeak, onDone });
  cb.current = { onPeak, onDone };
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const g = setup(canvas);
    if (!g) {
      cb.current.onPeak();
      cb.current.onDone();
      return;
    }
    const d = Math.min(window.devicePixelRatio, 1.5);
    canvas.width = Math.round(window.innerWidth * d);
    canvas.height = Math.round(window.innerHeight * d);
    const origin: [number, number] = [x * d, canvas.height - y * d];
    const t0 = performance.now();
    let peaked = false;
    let raf = 0;
    let fadeTimer = 0;
    const frame = () => {
      const t = performance.now() - t0;
      const p = Math.min(1, t / DURATION);
      g.draw({ time: t / 1000, p, origin, idle: 0, hover: 0 });
      if (!peaked && p >= PEAK) {
        peaked = true;
        cb.current.onPeak();
      }
      if (p < 1) raf = requestAnimationFrame(frame);
      else {
        canvas.classList.add('out');
        fadeTimer = window.setTimeout(() => cb.current.onDone(), 650);
      }
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(fadeTimer);
      g.dispose();
    };
  }, [x, y]);
  return createPortal(<canvas ref={ref} className="qt-overlay" aria-hidden />, document.body);
}
