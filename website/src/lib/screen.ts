// The dot-matrix screen at the top of the page: Nex's icon, opened up. It is a
// tree of panes drawn on one grid of dots, each pane a program of its own.
// Closing the window hides the screen; the programs keep stepping, so opening
// it again shows how far they got.

type Split = { kind: 'split'; across: boolean; a: Node; b: Node };
type Pane = { kind: 'pane'; program: Program; started: number };
type Node = Split | Pane;
type Rect = { x: number; y: number; w: number; h: number };
type Put = (x: number, y: number, alpha?: number, cursor?: boolean) => void;
interface Program { step(): void; draw(put: Put, w: number, h: number, seconds: number): void }

const STEP_MS = 110;
const MIN_W = 24;
const MIN_H = 13;
const CURSOR = '#F4F5F7';

/** The icon's chevron, row by row: [first column, width]. */
const CHEVRON = [[3, 1], [2, 3], [1, 5], [0, 7], [1, 7], [2, 7], [3, 7], [4, 7], [5, 7], [6, 7], [5, 7], [4, 7], [3, 7], [2, 7], [1, 7], [0, 7], [1, 5], [2, 3], [3, 1]];
const MARK_W = 22;
const MARK_H = 19;

/** 5 × 7 digits, a row per number, the left column in the high bit. */
const GLYPHS: Record<string, number[]> = {
  '0': [14, 17, 19, 21, 25, 17, 14], '1': [4, 12, 4, 4, 4, 4, 14], '2': [14, 17, 1, 2, 4, 8, 31],
  '3': [31, 2, 4, 2, 1, 17, 14], '4': [2, 6, 10, 18, 31, 2, 2], '5': [31, 16, 30, 1, 1, 17, 14],
  '6': [6, 8, 16, 30, 17, 17, 14], '7': [31, 1, 2, 4, 8, 8, 8], '8': [14, 17, 17, 14, 17, 17, 14],
  '9': [14, 17, 17, 15, 1, 2, 12], ':': [0, 4, 4, 0, 4, 4, 0],
};

/** A shell waiting: the icon's mark, its cursor blinking. */
class Prompt implements Program {
  ticks = 0;
  step() { this.ticks++; }
  draw(put: Put, w: number, h: number) {
    const scale = Math.max(1, Math.floor(Math.min((w - 6) / MARK_W, (h - 4) / MARK_H)));
    const left = Math.round((w - MARK_W * scale) / 2);
    const top = Math.round((h - MARK_H * scale) / 2);
    CHEVRON.forEach(([from, width], row) => {
      for (let y = 0; y < scale; y++) for (let x = 0; x < width * scale; x++) put(left + from * scale + x, top + row * scale + y);
    });
    if (this.ticks % 10 < 6) for (let y = 13 * scale; y < 19 * scale; y++) for (let x = 16 * scale; x < 22 * scale; x++) put(left + x, top + y, 1, true);
  }
}

/** How long the program has run. */
class Clock implements Program {
  step() {}
  draw(put: Put, w: number, h: number, seconds: number) {
    const text = clock(seconds);
    const scale = Math.max(1, Math.floor(Math.min((w - 6) / (text.length * 6 - 1), (h - 4) / 7)));
    const left = Math.round((w - (text.length * 6 - 1) * scale) / 2);
    const top = Math.round((h - 7 * scale) / 2);
    [...text].forEach((char, i) => GLYPHS[char].forEach((bits, row) => {
      for (let col = 0; col < 5; col++) if (bits & (16 >> col))
        for (let y = 0; y < scale; y++) for (let x = 0; x < scale; x++) put(left + (i * 6 + col) * scale + x, top + row * scale + y);
    }));
  }
}

/** Conway's Game of Life on a field larger than any pane, so a split only changes how much of it shows. */
class Life implements Program {
  static W = 160;
  static H = 64;
  cells = Uint8Array.from({ length: Life.W * Life.H }, () => Number(Math.random() < 0.28));
  ticks = 0;
  step() {
    const { W, H } = Life;
    const next = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let n = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++)
        if (dx || dy) n += this.cells[((y + dy + H) % H) * W + ((x + dx + W) % W)];
      next[y * W + x] = Number(n === 3 || (n === 2 && this.cells[y * W + x]));
    }
    // A field left alone settles: drop a few new cells in.
    if (++this.ticks % 40 === 0) for (let i = 0; i < 260; i++) next[Math.floor(Math.random() * next.length)] = 1;
    this.cells = next;
  }
  draw(put: Put, w: number, h: number) {
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) if (this.cells[(y % Life.H) * Life.W + (x % Life.W)]) put(x, y, 0.85);
  }
}

/** A load graph scrolling by. */
class Load implements Program {
  values: number[] = [];
  ticks = 0;
  constructor() { for (let i = 0; i < 160; i++) this.step(); }
  step() {
    const t = this.ticks++;
    this.values.push(0.42 + 0.24 * Math.sin(t / 9) + 0.14 * Math.sin(t / 3.7) + 0.14 * (Math.random() - 0.5));
    if (this.values.length > 160) this.values.shift();
  }
  draw(put: Put, w: number, h: number) {
    for (let x = 1; x < w - 1; x++) {
      const top = Math.round((h - 3) * (1 - this.values[this.values.length - (w - 1) + x]));
      for (let y = top; y < h - 1; y++) put(x, y, y === top ? 1 : 0.28);
    }
  }
}

const PROGRAMS = [Clock, Life, Load, Clock, Life];

export function clock(seconds: number) {
  const s = Math.floor(seconds);
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export class Screen {
  private root: Node;
  private focus: Pane;
  private opened = 0;
  private cols = 0;
  private rows = 0;
  private pitch = 7;
  private unlit: HTMLCanvasElement | null = null;
  private visible = true;
  /** 1 when the window is open, 0 when closed. */
  private aperture = 1;
  open = true;

  constructor(private canvas: HTMLCanvasElement, private still: boolean, private changed: () => void) {
    this.root = this.focus = this.pane(new Prompt());
    new ResizeObserver(() => this.resize()).observe(canvas);
    new IntersectionObserver(([entry]) => { this.visible = entry.isIntersecting; }).observe(canvas);
    this.resize();
    let last = performance.now();
    const frame = (now: number) => {
      if (now - last >= STEP_MS) {
        // A hidden tab stops frames: catch up, within reason.
        const steps = Math.min(40, Math.floor((now - last) / STEP_MS));
        last = now;
        if (!this.still) for (let i = 0; i < steps; i++) this.each(pane => pane.program.step());
        this.draw();
        this.changed();
      } else if (this.moving()) this.draw();
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }

  get count() { let n = 0; this.each(() => n++); return n; }
  /** Seconds the oldest program has run. */
  get uptime() { let first = Infinity; this.each(pane => { first = Math.min(first, pane.started); }); return (performance.now() - first) / 1000; }

  canSplit(across: boolean) {
    const r = this.rects().get(this.focus);
    return this.open && !!r && (across ? r.w >= MIN_W * 2 + 1 : r.h >= MIN_H * 2 + 1);
  }

  split(across: boolean) {
    if (!this.canSplit(across)) return;
    const added = this.pane(new PROGRAMS[this.opened++ % PROGRAMS.length]());
    this.replace(this.focus, { kind: 'split', across, a: this.focus, b: added });
    this.focus = added;
    this.refresh();
  }

  closePane() {
    if (!this.open || this.count === 1) return;
    const parent = this.find(node => node.kind === 'split' && (node.a === this.focus || node.b === this.focus)) as Split;
    const kept = parent.a === this.focus ? parent.b : parent.a;
    this.replace(parent, kept);
    let next = kept;
    while (next.kind === 'split') next = next.b;
    this.focus = next;
    this.refresh();
  }

  toggle() { this.open = !this.open; if (this.still) this.aperture = Number(this.open); this.refresh(); }

  /** Focuses the pane at a point of the canvas, in CSS pixels. */
  press(x: number, y: number) {
    if (!this.open) return;
    for (const [pane, r] of this.rects())
      if (x / this.pitch >= r.x && x / this.pitch < r.x + r.w && y / this.pitch >= r.y && y / this.pitch < r.y + r.h) this.focus = pane;
    this.refresh();
  }

  refresh() { this.draw(); this.changed(); }

  private moving() { return this.aperture !== Number(this.open); }
  private pane(program: Program): Pane { return { kind: 'pane', program, started: performance.now() }; }
  private find(test: (node: Node) => boolean, node: Node = this.root): Node | null {
    if (test(node)) return node;
    return node.kind === 'split' ? this.find(test, node.a) ?? this.find(test, node.b) : null;
  }
  private each(visit: (pane: Pane) => void, node: Node = this.root) {
    if (node.kind === 'pane') visit(node); else { this.each(visit, node.a); this.each(visit, node.b); }
  }
  private replace(old: Node, node: Node) {
    if (this.root === old) { this.root = node; return; }
    const parent = this.find(n => n.kind === 'split' && (n.a === old || n.b === old)) as Split;
    if (parent.a === old) parent.a = node; else parent.b = node;
  }

  private rects(edges?: Rect[]) {
    const out = new Map<Pane, Rect>();
    const place = (node: Node, r: Rect) => {
      if (node.kind === 'pane') { out.set(node, r); return; }
      const size = node.across ? r.w : r.h;
      const first = Math.floor((size - 1) / 2);
      if (node.across) {
        edges?.push({ x: r.x + first, y: r.y, w: 1, h: r.h });
        place(node.a, { ...r, w: first });
        place(node.b, { ...r, x: r.x + first + 1, w: r.w - first - 1 });
      } else {
        edges?.push({ x: r.x, y: r.y + first, w: r.w, h: 1 });
        place(node.a, { ...r, h: first });
        place(node.b, { ...r, y: r.y + first + 1, h: r.h - first - 1 });
      }
    };
    place(this.root, { x: 0, y: 0, w: this.cols, h: this.rows });
    return out;
  }

  private resize() {
    const { clientWidth: w, clientHeight: h } = this.canvas;
    if (!w || !h) return;
    const cols = Math.round(w / (w < 620 ? 4.6 : 7));
    this.pitch = w / cols;
    this.cols = cols;
    this.rows = Math.floor(h / this.pitch);
    const ratio = Math.min(3, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(w * ratio);
    this.canvas.height = Math.round(h * ratio);
    this.unlit = document.createElement('canvas');
    this.unlit.width = this.canvas.width;
    this.unlit.height = this.canvas.height;
    const context = this.unlit.getContext('2d')!;
    context.fillStyle = 'rgba(255,255,255,0.045)';
    for (let y = 0; y < this.rows; y++) for (let x = 0; x < this.cols; x++) this.dot(context, x, y);
    this.refresh();
  }

  private dot(context: CanvasRenderingContext2D, x: number, y: number, grow = 0) {
    const p = this.canvas.width / this.cols;
    const size = p * 0.78 + grow * p;
    const at = (n: number) => Math.round(n * p + (p - size) / 2);
    context.fillRect(at(x), at(y), Math.round(size), Math.round(size));
  }

  private draw() {
    if (this.moving()) {
      this.aperture += this.open ? 0.07 : -0.09;
      this.aperture = Math.min(1, Math.max(0, this.aperture));
    }
    const context = this.canvas.getContext('2d');
    if (!context || !this.unlit || !this.visible) return;
    context.globalAlpha = 1;
    context.clearRect(0, 0, this.canvas.width, this.canvas.height);
    context.drawImage(this.unlit, 0, 0);
    if (this.aperture === 0) return;

    // Closing folds the picture to a line, then the line to nothing, as a tube does.
    const tall = Math.max(0, (this.aperture - 0.35) / 0.65);
    const wide = Math.min(1, this.aperture / 0.35);
    const halfRows = Math.max(1, (this.rows / 2) * tall);
    const halfCols = (this.cols / 2) * wide;
    const shown = (x: number, y: number) =>
      Math.abs(x + 0.5 - this.cols / 2) <= halfCols && Math.abs(y + 0.5 - this.rows / 2) <= halfRows;

    const lit = getComputedStyle(this.canvas).color;
    const layers = new Map<string, { color: string; alpha: number; dots: [number, number][] }>();
    const put = (x: number, y: number, alpha: number, cursor: boolean) => {
      if (this.aperture < 1 && !shown(x, y)) return;
      const key = `${cursor}${alpha}`;
      let layer = layers.get(key);
      if (!layer) layers.set(key, layer = { color: cursor ? CURSOR : lit, alpha, dots: [] });
      layer.dots.push([x, y]);
    };
    const edges: Rect[] = [];
    const rects = this.rects(edges);
    const now = performance.now();
    for (const [pane, r] of rects) {
      const strength = pane === this.focus ? 1 : 0.86;
      pane.program.draw((x, y, alpha = 1, cursor = false) => {
        if (x >= 0 && y >= 0 && x < r.w && y < r.h) put(r.x + x, r.y + y, Math.round(alpha * strength * 100) / 100, cursor);
      }, r.w, r.h, (now - pane.started) / 1000);
    }
    for (const e of edges) for (let y = 0; y < e.h; y++) for (let x = 0; x < e.w; x++) put(e.x + x, e.y + y, 0.34, false);
    for (const { color, alpha, dots } of layers.values()) {
      context.fillStyle = color;
      context.globalAlpha = alpha * 0.13;
      for (const [x, y] of dots) this.dot(context, x, y, 0.9);
      context.globalAlpha = alpha;
      for (const [x, y] of dots) this.dot(context, x, y);
    }
  }
}
