// The sea behind the page's title, drawn in characters. Three passes. The first
// lights the water, one pixel for each character cell; the second blurs that
// small picture into the glow; the third puts a character in each cell by its
// light.

const VERTEX = 'attribute vec2 a; void main() { gl_Position = vec4(a, 0.0, 1.0); }';

const COMMON = `
precision highp float;
uniform vec2 cells;     // the grid, in characters
uniform vec2 cell;      // one character, in CSS pixels
uniform float time;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
`;

// Red: light. Green: how far towards the highlight, in the upper half for arrows. Blue: the glow's source, the sea without the loose specks.
// Alpha: the place in the colours.
const SCENE = COMMON + `
uniform vec4 text;      // where the text is: centre, half size
uniform float quiet;    // what is left behind the text
uniform sampler2D waves; // what the arrows stirred up, 0.5 is calm; the arrows' light, colour, and how far it reaches

float wave(vec2 id) { return texture2D(waves, (id + 0.5) / cells).r * 2.0 - 1.004; }

// NSH, 22 cells by 7, over and over. A row of a letter is six bits.
float row(float y, float a, float b, float c, float d, float e, float f, float g) {
  return y < 1.0 ? a : y < 2.0 ? b : y < 3.0 ? c : y < 4.0 ? d : y < 5.0 ? e : y < 6.0 ? f : g;
}
// Whether the cell is in a letter, and how much of its word shows now.
vec2 word(vec2 id) {
  vec2 tile = vec2(30.0, 12.0);
  float line = floor(id.y / tile.y);
  // Counted from the middle, so that whole words stand on both sides of the text.
  id.x += 11.0 - floor(text.x / cell.x) + 4.0 * (mod(line, 3.0) - 1.0);
  vec2 q = mod(id, tile) - vec2(0.0, 3.0);
  float letter = floor(q.x / 8.0), x = q.x - letter * 8.0;
  if (q.x < 0.0 || letter > 2.0 || x > 5.0 || q.y < 0.0 || q.y > 6.0) return vec2(0.0);
  float bits = letter < 1.0 ? row(q.y, 51.0, 59.0, 63.0, 55.0, 51.0, 51.0, 51.0)
    : letter < 2.0 ? row(q.y, 30.0, 51.0, 48.0, 30.0, 3.0, 51.0, 30.0)
    : row(q.y, 51.0, 51.0, 51.0, 63.0, 51.0, 51.0, 51.0);
  float turn = time * 0.45 + 6.283 * hash(vec2(floor(id.x / tile.x), line) + 3.3) - q.x * 0.05;
  return vec2(mod(floor(bits / exp2(5.0 - x)), 2.0), smoothstep(0.1, 1.0, sin(turn)));
}

float sea(vec2 q) {
  float t = time * 0.7;
  return 26.0 * sin(q.x * 0.0075 + t + 1.4 * sin(q.y * 0.004)) + 20.0 * sin(q.y * 0.0125 - t * 1.2 + 1.1 * sin(q.x * 0.005 + t * 0.3)) + 11.0 * sin((q.x + q.y) * 0.019 + t * 1.7);
}

void main() {
  vec2 id = vec2(gl_FragCoord.x, cells.y - gl_FragCoord.y) - 0.5;
  vec2 at = (id + 0.5) * cell;
  float light = -1.0, high = 0.0, glow = 0.0, w = wave(id);
  vec2 steep = vec2(wave(id + vec2(1.0, 0.0)) - wave(id - vec2(1.0, 0.0)), wave(id + vec2(0.0, 1.0)) - wave(id - vec2(0.0, 1.0)));
  // Crests show most, and troughs a little.
  float stirred = clamp(1.7 * max(w, -0.45 * w) + 0.8 * length(steep) - 0.04, 0.0, 1.0);

  // To a horizon behind the title.
  float horizon = text.y + 20.0, f = 640.0, up = 190.0;
  float down = (at.y - horizon) / f;
  if (down > 0.015) {
    vec2 way = vec2((at.x - text.x) / f, 1.0);
    float z = up / down, h = 0.0;
    for (int i = 0; i < 7; i++) { h = sea(way * z) ; z = mix(z, (up - h) / down, 0.6); }
    vec2 q = way * z;
    h = sea(q);
    vec2 slope = vec2(sea(q + vec2(6.0, 0.0)) - h, sea(q + vec2(0.0, 6.0)) - h) / 6.0;
    slope += steep * 1.5;
    vec3 n = normalize(vec3(-slope.x * 1.6, 1.0, -slope.y * 1.6));
    float lit = max(dot(n, normalize(vec3(0.62, 0.42, 0.66))), 0.0);
    light = pow(lit, 2.0) * 1.5 * smoothstep(-40.0, 46.0, h + 14.0) + 0.06;
    light = light * smoothstep(0.015, 0.14, down) + 0.45 * stirred;
    high = smoothstep(0.35, 0.95, light) * smoothstep(-500.0, 500.0, at.x - text.x);
  }

  vec2 nsh = word(id);
  vec4 arrow = texture2D(waves, (id + 0.5) / cells);
  float streak = arrow.g;
  if (light >= 0.0) {
    light = min(light * (1.0 + nsh.x * 0.8 * nsh.y) + nsh.x * (0.1 * nsh.y + 0.3 * stirred), 1.0);
    glow = light;
  } else {
    // Loose specks, which come and go; the waves fill the sky between them.
    float lot = hash(id + 4.7), clock = time * (0.12 + 0.2 * hash(id + 9.1)) + lot * 40.0;
    light = step(0.978, lot) * (0.1 + 0.26 * pow(0.5 + 0.5 * sin(clock * 6.283), 3.0)) + stirred * (0.16 + 0.2 * hash(id + 1.9)) + nsh.x * (0.19 * nsh.y + 0.5 * stirred);
    light = min(light, 1.0);
    glow = stirred * 0.6;
    high = step(0.6, hash(id + 2.3)) * 0.7;
  }

  light = max(light, streak);
  // An arrow is one colour from its head to the end of its trail.
  float own = step(0.01, streak);
  // The volley's is a light green and frost's white, which the colours have not.
  high = mix(high, 1.3 * step(abs(arrow.b - 0.3), 0.02) + 0.6 * step(arrow.b, 0.02), own);
  glow = max(glow, streak * streak);

  // Faint behind the text and the page's bar, gone before the canvas ends.
  vec2 from = max(abs(at - text.xy) - text.zw, 0.0);
  float calm = mix(quiet, 1.0, smoothstep(0.0, 56.0, length(from))) * mix(0.35, 1.0, smoothstep(50.0, 120.0, at.y));
  // Waves and arrows show there too, less than in the open.
  calm = max(calm, max(0.45 * min(stirred * 1.5, 1.0), 0.8 * streak));
  calm *= smoothstep(0.0, 0.24, 1.0 - at.y / (cells.y * cell.y));
  // Its place in the colours: they drift along it, and the waves push them on. Most of it stays green.
  float hue = 0.5 + 0.34 * sin((at.x - text.x) * 0.0026 - time * 0.22 + 0.9 * sin(at.y * 0.009 + time * 0.17)) + 0.16 * sin(at.y * 0.017 - at.x * 0.0041 + time * 0.31) + 0.08 * w;
  gl_FragColor = vec4(light * calm, (min(high, 1.0) + own) * 0.5, glow * glow * calm, mix(pow(clamp(hue, 0.0, 1.0), 6.0), arrow.b, max(arrow.a, own)));
}`;

/** How an arrow looks and flies: its colour's place, how bright it is, cells across, how fast its trail fades and how
 * hard it hits. `way` is the line it draws: straight, straight until it bursts into a whirl that looses more, the whirl
 * itself, a bolt that forks, fire that sheds embers, frost that sheds flakes, two strands wound around each other, or a
 * mote that only dies down. */
interface Kind { hue: number, weight: number, wide: number, fade: number, hit: number, way: 'straight' | 'tornado' | 'whirl' | 'bolt' | 'fire' | 'frost' | 'strands' | 'mote' }
const LEAF = 0, FROST = 0.3, BOLT = 0.4, FIRE = 0.8, CHAOS = 0.6;
/** The volley: light green. */
const MAIN: Kind = { hue: LEAF, weight: 1, wide: 1, fade: 12, hit: 0.45, way: 'straight' };
const WHIRL: Kind = { hue: LEAF, weight: 0.9, wide: 1, fade: 10, hit: 0, way: 'whirl' };
const MOTE: Kind = { hue: LEAF, weight: 0.6, wide: 1, fade: 9, hit: 0, way: 'mote' };
const FORK: Kind = { hue: BOLT, weight: 0.6, wide: 1, fade: 9, hit: 0, way: 'bolt' };
const OTHERS: (Kind & { speed: number })[] = [
  { hue: FIRE, weight: 1, wide: 1, fade: 11, hit: 0.75, way: 'fire', speed: 900 },
  { hue: BOLT, weight: 1, wide: 1, fade: 7, hit: 0.5, way: 'bolt', speed: 2300 },
  { hue: CHAOS, weight: 1, wide: 1, fade: 8, hit: 0.45, way: 'strands', speed: 1100 },
  { hue: FROST, weight: 1, wide: 1, fade: 7, hit: 0.5, way: 'frost', speed: 1400 },
];
interface Arrow { x: number, y: number, vx: number, vy: number, left: number, life: number, wait: number, kind: Kind, seed: number }

/** Water that arrows stir: the wave equation on the grid of characters, which are `dx` by `dy` CSS pixels. */
class Water {
  /** Four bytes a cell, for the shader: the height, 128 when calm, and the arrows' light, colour and its reach. */
  readonly bytes: Uint8Array;
  calm = true;
  private height: Float32Array;
  private speed: Float32Array;
  private light: Float32Array;
  private hue: Float32Array;
  private reach: Float32Array;
  /** How far each character is out of its place, in CSS pixels, and how fast it moves: x and y in turn. */
  private off: Float32Array;
  private drift: Float32Array;
  /** The same for the shader, 7 to a pixel around 128, and 255 in the third byte where the shader must look around. */
  readonly knocked: Uint8Array;
  struck = false;
  private arrows: Arrow[] = [];
  /** How fast the light in each cell fades. */
  private fade: Float32Array;

  constructor(readonly columns: number, readonly rows: number, private dx: number, private dy: number) {
    this.height = new Float32Array(columns * rows);
    this.speed = new Float32Array(columns * rows);
    this.light = new Float32Array(columns * rows);
    this.hue = new Float32Array(columns * rows);
    this.reach = new Float32Array(columns * rows);
    this.fade = new Float32Array(columns * rows);
    this.bytes = new Uint8Array(columns * rows * 4);
    this.off = new Float32Array(columns * rows * 2);
    this.drift = new Float32Array(columns * rows * 2);
    this.knocked = new Uint8Array(columns * rows * 4).fill(128);
    this.settle();
  }

  private settle() {
    for (const field of [this.height, this.speed, this.light, this.reach]) field.fill(0);
    for (let i = 0; i < this.bytes.length; i++) this.bytes[i] = i % 4 ? 0 : 128;
    this.calm = true;
  }

  /** Lifts the water at a point, to `force` (0 to 1) at most. */
  push(x: number, y: number, force: number, radius: number) {
    this.calm = false;
    const reach = radius * 2.2;
    for (let row = Math.max(1, Math.floor((y - reach) / this.dy)); row <= Math.min(this.rows - 2, (y + reach) / this.dy); row++) {
      for (let column = Math.max(1, Math.floor((x - reach) / this.dx)); column <= Math.min(this.columns - 2, (x + reach) / this.dx); column++) {
        const ax = ((column + 0.5) * this.dx - x) / radius, ay = ((row + 0.5) * this.dy - y) / radius;
        const near = Math.exp(-(ax * ax + ay * ay)), i = row * this.columns + column;
        this.height[i] = Math.max(this.height[i], force * near);
      }
    }
  }

  /** Looses 8 to 10 arrows from a point at another, in a fan 70 degrees wide. The middle one hits it. */
  volley(x: number, y: number, toX: number, toY: number) {
    const count = 8 + Math.floor(Math.random() * 3), centre = Math.floor(count / 2);
    const middle = Math.atan2(toY - y, toX - x), far = Math.max(240, Math.hypot(toX - x, toY - y));
    for (let i = 0; i < count; i++) {
      // -1 to 1 across the fan.
      const stray = i === centre ? 0 : 1;
      const side = (i - centre + stray * (Math.random() - 0.5) * 0.5) / (count / 2);
      const angle = middle + side * 0.61, speed = 1500 * (1 + stray * (Math.random() - 0.5) * 0.24);
      const life = far * (1 + stray * (Math.random() - 0.5) * 0.16) / speed;
      this.arrows.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, left: life, life, wait: 0, kind: { ...MAIN, weight: 1 - 0.2 * side * side, ...(stray ? {} : { hit: 1, way: 'tornado' as const }) }, seed: 0 });
    }
    // One to three of each other kind, one kind after another in any order: most go the other way, and now and then
    // a kind flies off all around.
    for (const [turn, kind] of [...OTHERS].sort(() => Math.random() - 0.5).entries()) {
      const more = 1 + Math.floor(Math.random() * 3), astray = Math.random() < 0.35;
      for (let i = 0; i < more; i++) {
        const side = (i + 0.5 + (Math.random() - 0.5) * 0.8) / more * 2 - 1;
        const angle = astray ? Math.random() * Math.PI * 2 : middle + Math.PI + side * 0.95, speed = kind.speed * (0.88 + Math.random() * 0.24);
        const life = (380 + Math.random() * 320) / speed;
        this.arrows.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, left: life, life, wait: 0.04 + turn * 0.08 + i * 0.015, kind, seed: Math.random() * 100 });
      }
    }
    this.calm = false;
  }

  /** An arrow hits: what is near is knocked away from it, and on the way it flew. */
  private hit(x: number, y: number, vx: number, vy: number, { hit: force, hue, way }: Kind) {
    const radius = 34 + 62 * force, fast = Math.hypot(vx, vy);
    this.push(x, y, 0.1 + 0.2 * force, 9 + 10 * force);
    this.struck = true;
    for (let row = Math.max(0, Math.floor((y - radius) / this.dy)); row <= Math.min(this.rows - 1, (y + radius) / this.dy); row++) {
      for (let column = Math.max(0, Math.floor((x - radius) / this.dx)); column <= Math.min(this.columns - 1, (x + radius) / this.dx); column++) {
        const ax = (column + 0.5) * this.dx - x, ay = (row + 0.5) * this.dy - y, far = Math.hypot(ax, ay) || 1;
        if (far > radius) continue;
        const i = (row * this.columns + column) * 2, blow = 620 * force * (1 - far / radius) * (0.6 + Math.random() * 0.8);
        this.drift[i] += blow * (ax / far + 0.6 * vx / fast);
        this.drift[i + 1] += blow * (ay / far + 0.6 * vy / fast);
      }
    }
    // Splinters, which fly on and hit nothing.
    for (let n = Math.round(6 * force); n > 0; n--) {
      const angle = Math.atan2(vy, vx) + (Math.random() - 0.5) * 2.6, speed = 260 + Math.random() * 360, life = 0.12 + Math.random() * 0.16;
      this.arrows.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, left: life, life, wait: 0, kind: { ...MOTE, hue }, seed: 0 });
    }
    if (way === 'tornado') {
      // A funnel that widens as it rises, and arrows out of it to all sides.
      for (let n = 0; n < 4; n++) this.arrows.push({ x, y: y + 16, vx: 0, vy: -170, left: 0.42, life: 0.42, wait: n * 0.03, kind: WHIRL, seed: n * Math.PI / 2 });
      const more = 8, turn = Math.random() * Math.PI;
      for (let n = 0; n < more; n++) {
        const angle = turn + (n + (Math.random() - 0.5) * 0.4) / more * Math.PI * 2, speed = 1150, life = (130 + Math.random() * 110) / speed;
        this.arrows.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, left: life, life, wait: 0.09 + n * 0.012, kind: { ...MAIN, weight: 0.85, hit: 0.25 }, seed: 0 });
      }
    }
    // Lightning leaps on to all sides.
    if (way === 'bolt') for (let n = 0; n < 6; n++) this.fork(x, y, (n + Math.random()) * Math.PI / 3, 0.07 + Math.random() * 0.07);
    // Frost stays, and thaws slowly.
    if (way === 'frost') {
      for (let n = 0; n < 70; n++) {
        const angle = Math.random() * Math.PI * 2, out = Math.sqrt(Math.random());
        const column = Math.floor((x + Math.cos(angle) * out * 62) / this.dx), row = Math.floor((y + Math.sin(angle) * out * 46) / this.dy);
        if (column < 0 || column >= this.columns || row < 0 || row >= this.rows) continue;
        const at = row * this.columns + column;
        this.light[at] = Math.max(this.light[at], 0.75 - 0.5 * out);
        this.reach[at] = this.light[at];
        this.hue[at] = hue;
        this.fade[at] = 1.1 + Math.random() * 1.2;
      }
    }
    // What burns goes on burning for a moment.
    if (way === 'fire') for (let n = 0; n < 16; n++) this.ember(x + (Math.random() - 0.5) * 60, y + (Math.random() - 0.5) * 30, Math.random() * 0.45);
  }

  /** A short branch of lightning. */
  private fork(x: number, y: number, angle: number, life: number) {
    this.arrows.push({ x, y, vx: Math.cos(angle) * 1500, vy: Math.sin(angle) * 1500, left: life, life, wait: 0, kind: FORK, seed: Math.random() * 100 });
  }

  /** A flake that sinks from something frozen. */
  private flake(x: number, y: number) {
    const life = 0.4 + Math.random() * 0.5;
    this.arrows.push({ x, y, vx: (Math.random() - 0.5) * 40, vy: 25 + Math.random() * 45, left: life, life, wait: 0, kind: { ...MOTE, hue: FROST, weight: 0.5 }, seed: 0 });
  }

  /** A spark that rises from something on fire. */
  private ember(x: number, y: number, wait = 0) {
    const life = 0.3 + Math.random() * 0.45;
    this.arrows.push({ x, y, vx: (Math.random() - 0.5) * 70, vy: -40 - Math.random() * 110, left: life, life, wait, kind: { ...MOTE, hue: FIRE, weight: 0.75 }, seed: 0 });
  }

  /** Springs pull what was knocked back to its place. */
  private spring(seconds: number) {
    if (!this.struck) return;
    const { off, drift, knocked, columns, rows } = this, dt = seconds / 3;
    let most = 0;
    for (let i = 2; i < knocked.length; i += 4) knocked[i] = 128;
    for (let i = 0; i < off.length; i++) {
      if (!off[i] && !drift[i]) continue;
      for (let n = 0; n < 3; n++) {
        drift[i] += (-300 * off[i] - 9 * drift[i]) * dt;
        off[i] += drift[i] * dt;
      }
      // As far as the shader looks for it.
      const limit = i % 2 ? 13 : 17;
      if (Math.abs(off[i]) > limit) { off[i] = Math.sign(off[i]) * limit; drift[i] *= -0.3; }
      most = Math.max(most, Math.abs(off[i]), Math.abs(drift[i]) / 16);
      knocked[(i >> 1) * 4 + i % 2] = 128 + Math.round(off[i] * 7);
      const column = (i >> 1) % columns, row = Math.floor((i >> 1) / columns);
      for (let y = Math.max(0, row - 1); y <= Math.min(rows - 1, row + 1); y++) {
        for (let x = Math.max(0, column - 2); x <= Math.min(columns - 1, column + 2); x++) knocked[(y * columns + x) * 4 + 2] = 255;
      }
    }
    if (most < 0.3) {
      off.fill(0); drift.fill(0); knocked.fill(128);
      this.struck = false;
    }
  }

  private fly(seconds: number) {
    const { columns, rows, light, hue, reach, fade } = this;
    for (let i = 0; i < light.length; i++) {
      if (!light[i] && !reach[i]) continue;
      // Lightning flickers, and fire less.
      const flicker = hue[i] === Math.fround(BOLT) ? 0.45 : hue[i] === Math.fround(FIRE) ? 0.8 : 1;
      const less = Math.exp(-(fade[i] || 7) * seconds) * (Math.random() < 0.16 ? flicker : 1);
      light[i] = light[i] < 0.02 ? 0 : light[i] * less;
      reach[i] = reach[i] < 0.02 ? 0 : reach[i] * less;
    }
    for (const arrow of [...this.arrows]) {
      if (arrow.wait > 0) { arrow.wait -= seconds; continue; }
      const { kind } = arrow;
      const time = Math.min(seconds, arrow.left), speed = Math.hypot(arrow.vx, arrow.vy), count = Math.ceil((kind.way === 'whirl' ? 1400 : speed) * time / 4);
      for (let i = 1; i <= count; i++) {
        // Half as large again far out as where they leave.
        const flown = 1 - (arrow.left - time * i / count) / arrow.life, along = flown * arrow.life * speed;
        const weight = kind.weight * (kind.way === 'mote' ? 1 - 0.8 * flown : 0.4 + 0.6 * Math.min(1, flown / (kind.way === 'straight' || kind.way === 'tornado' ? 0.75 : 0.45)) ** 1.4);
        const room = Math.min(1, flown * 3);
        // How far it is beside its line.
        let aside = 0;
        if (kind.way === 'bolt') {
          // From one random corner to the next, 30 pixels on.
          const corner = Math.floor(along / 30), part = along / 30 - corner;
          const bend = (n: number) => { const h = Math.sin(n * 12.99 + arrow.seed) * 43758.5; return (h - Math.floor(h)) * 2 - 1; };
          aside = (bend(corner) * (1 - part) + bend(corner + 1) * part) * 24 * room;
        } else if (kind.way === 'strands') aside = 20 * Math.sin(along / 26 + arrow.seed) * room;
        let onX = arrow.x + arrow.vx * time * i / count, onY = arrow.y + arrow.vy * time * i / count;
        if (kind.way === 'whirl') {
          const angle = arrow.seed + flown * 11, out = 6 + 46 * flown;
          onX += Math.cos(angle) * out;
          onY += Math.sin(angle) * out * 0.4;
        }
        if (i % 4 === 0 && kind.way !== 'mote') this.push(onX, onY, 0.07 * weight * kind.wide, 9);
        if (kind.way === 'fire' && Math.random() < 0.1) this.ember(onX, onY);
        if (kind.way === 'frost' && Math.random() < 0.05) this.flake(onX, onY);
        if (kind.way === 'bolt' && kind.hit && flown > 0.15 && Math.random() < 0.035) {
          this.fork(onX, onY, Math.atan2(arrow.vy, arrow.vx) + (Math.random() < 0.5 ? -1 : 1) * (0.5 + Math.random() * 0.5), 0.04 + Math.random() * 0.06);
        }
        for (const strand of kind.way === 'strands' ? [1, -1] : [1]) {
        const x = onX - arrow.vy / speed * aside * strand, y = onY + arrow.vx / speed * aside * strand;
        // A wide one is wide across its way.
        const flat = Math.abs(arrow.vx) > Math.abs(arrow.vy);
        for (let more = 0; more < kind.wide; more++) {
          const column = Math.floor(x / this.dx) + (flat ? 0 : more), row = Math.floor(y / this.dy) + (flat ? more : 0);
          if (column < 0 || column >= columns || row < 0 || row >= rows) continue;
          const at = row * columns + column, shown = weight * (0.85 + 0.15 * i / count);
          if (shown >= light[at]) { light[at] = shown; fade[at] = kind.fade; }
          // Its colour goes as far as its glow does.
          for (let down = -2; down <= 2; down++) for (let beside = -3; beside <= 3; beside++) {
            if (column + beside < 0 || column + beside >= columns || row + down < 0 || row + down >= rows) continue;
            const near = at + down * columns + beside;
            if (near === at || !light[near]) hue[near] = kind.hue;
            reach[near] = Math.max(reach[near], Math.min(1, weight * 1.4));
            if (!light[near]) fade[near] = kind.fade;
          }
        }
        }
      }
      arrow.x += arrow.vx * time;
      arrow.y += arrow.vy * time;
      arrow.left -= seconds;
      if (arrow.left <= 0 && kind.hit) this.hit(arrow.x, arrow.y, arrow.vx, arrow.vy, kind);
    }
    this.arrows = this.arrows.filter(arrow => arrow.left > 0);
  }

  step(seconds: number) {
    const { columns, rows, height, speed, light, hue, reach, bytes } = this;
    this.fly(seconds);
    this.spring(seconds);
    // The waves run at 420 pixels a second; steps this short keep the sum stable.
    const steps = Math.ceil(seconds / 0.0085), dt = seconds / steps;
    const across = (420 / this.dx) ** 2 * dt, down = (420 / this.dy) ** 2 * dt, fade = Math.exp(-1.1 * dt);
    for (let n = 0; n < steps; n++) {
      for (let row = 1; row < rows - 1; row++) for (let i = row * columns + 1, end = i + columns - 2; i < end; i++) {
        const h = height[i] * 2;
        speed[i] = (speed[i] + (height[i - 1] + height[i + 1] - h) * across + (height[i - columns] + height[i + columns] - h) * down) * fade;
      }
      for (let i = 0; i < height.length; i++) height[i] = (height[i] + speed[i] * dt) * fade;
    }
    let most = 0;
    for (let i = 0; i < height.length; i++) {
      const h = Math.max(-1, Math.min(1, height[i]));
      most = Math.max(most, Math.abs(h), light[i]);
      bytes[i * 4] = 128 + Math.round(h * 127);
      bytes[i * 4 + 1] = Math.round(light[i] * 255);
      bytes[i * 4 + 2] = Math.round(hue[i] * 255);
      bytes[i * 4 + 3] = Math.round(reach[i] * 255);
    }
    if (most < 0.004 && !this.arrows.length && !this.struck) this.settle();
  }
}

// The glow: the scene blurred, at its own size, as nothing in it is sharp.
const HAZE = COMMON + `
uniform sampler2D scene;
void main() {
  vec4 halo = texture2D(scene, gl_FragCoord.xy / cells) * 0.2;
  for (int i = 0; i < 8; i++) {
    float a = float(i) * 0.7854;
    vec2 way = vec2(cos(a), sin(a)) * vec2(1.0, cell.x / cell.y);
    halo += texture2D(scene, (gl_FragCoord.xy + way * 1.6) / cells) * 0.06 + texture2D(scene, (gl_FragCoord.xy + way * 3.6) / cells) * 0.04;
  }
  gl_FragColor = halo;
}`;

const CHARACTERS = COMMON + `
uniform float ratio;    // device pixels in a CSS pixel
uniform float height;   // the canvas, in device pixels
uniform sampler2D scene;
uniform sampler2D haze;  // the glow
uniform sampler2D knock; // how far each character is knocked out of its place, and where any is near
uniform float struck;   // whether any is
uniform float dark;     // the theme
uniform vec3 top;       // the highlight's colour
uniform vec2 strength;  // of the characters, of the glow

// Characters of square pixels, 3 by 5, darkest first. A row is three bits.
float bits(float row, float a, float b, float c, float d, float e) {
  return row < 1.0 ? a : row < 2.0 ? b : row < 3.0 ? c : row < 4.0 ? d : e;
}
float glyph(float level, vec2 q) {
  if (q.x < 0.0 || q.x >= 3.0 || q.y < 0.0 || q.y >= 5.0) return 0.0;
  float row = level < 1.0 ? bits(q.y, 0.0, 0.0, 2.0, 0.0, 0.0)   // .
    : level < 2.0 ? bits(q.y, 0.0, 2.0, 0.0, 2.0, 0.0)           // :
    : level < 3.0 ? bits(q.y, 0.0, 0.0, 7.0, 0.0, 0.0)           // -
    : level < 4.0 ? bits(q.y, 0.0, 7.0, 0.0, 7.0, 0.0)           // =
    : level < 5.0 ? bits(q.y, 0.0, 2.0, 7.0, 2.0, 0.0)           // +
    : level < 6.0 ? bits(q.y, 7.0, 5.0, 5.0, 5.0, 7.0)           // 0
    : bits(q.y, 7.0, 5.0, 7.0, 5.0, 7.0);                        // 8
  return mod(floor(row / exp2(2.0 - floor(q.x))), 2.0);
}

vec4 look(vec2 at) { return texture2D(scene, vec2(at.x, cells.y - at.y) / cells); }

// The icon's green, through teal, blue, violet and red, to amber.
vec3 tint(float hue) {
  float h = hue * 5.0;
  vec3 c = mix(vec3(0.16, 0.95, 0.42), vec3(0.12, 0.84, 0.86), smoothstep(0.0, 1.0, h));
  c = mix(c, vec3(0.28, 0.52, 1.0), smoothstep(1.0, 2.0, h));
  c = mix(c, vec3(0.66, 0.40, 1.0), smoothstep(2.0, 3.0, h));
  c = mix(c, vec3(1.0, 0.26, 0.34), smoothstep(3.0, 4.0, h));
  c = mix(c, vec3(1.0, 0.72, 0.24), smoothstep(4.0, 5.0, h));
  return mix(c * c * 0.6, c, dark); // darker on a light page
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, height - gl_FragCoord.y) / ratio;
  vec2 home = floor(p / cell);
  vec4 here = look(home + 0.5);
  float opacity = 0.0, dot_ = cell.x / 4.5;
  // A knocked character may cover its neighbours' cells.
  bool loose = struck > 0.5 && texture2D(knock, (home + 0.5) / cells).b > 0.75;
  for (int j = -1; j <= 1; j++) for (int i = -2; i <= 2; i++) {
    if (!loose && (i != 0 || j != 0)) continue;
    vec2 id = home + vec2(float(i), float(j)), off = vec2(0.0);
    if (loose) off = (texture2D(knock, (id + 0.5) / cells).rg * 255.0 - 128.0) / 7.0;
    // On whole device pixels, so every square is as crisp as the next.
    off = floor(off * ratio + 0.5) / ratio;
    vec4 it = look(id + 0.5);
    float level = floor(clamp(it.r, 0.0, 0.999) * 7.0);
    vec2 at = p - off - id * cell;
    float ink = it.r < 0.035 ? 0.0 : glyph(level, (at - (cell - vec2(3.0, 5.0) * dot_) * 0.5) / dot_);
    // Arrows are fine lines, a pixel thick.
    if (it.g > 0.5) ink = step(abs(at.x - cell.x * 0.5), mix(2.0, 3.0, smoothstep(0.4, 0.8, it.r))) * step(abs(at.y - cell.y * 0.5), 0.5) * step(0.035, it.r);
    float shown = ink * mix(0.62 + 0.38 * smoothstep(0.0, 0.5, it.r), 0.3 + 0.7 * smoothstep(0.0, 0.75, it.r), dark) * smoothstep(0.02, 0.09, it.r) * strength.x;
    if (shown > opacity) { opacity = shown; here = it; }
  }

  vec4 halo = texture2D(haze, vec2(p.x / cell.x, cells.y - p.y / cell.y) / cells);
  float bloom = halo.b * strength.y;

  vec3 color = mix(tint(here.a), top, fract(here.g * 1.998) * 0.8) * opacity + tint(halo.a) * bloom * (1.0 - opacity);
  gl_FragColor = vec4(color, opacity + bloom * (1.0 - opacity));
}`;

/** Draws the sea on `canvas`, behind `text`, for the page's theme. Without WebGL the canvas is removed. */
export function startSea(canvas: HTMLCanvasElement, text: HTMLElement, still: boolean) {
  const gl = canvas.getContext('webgl', { alpha: true, antialias: false, powerPreference: 'low-power' });
  // Drawn without a GPU, every frame would hold up the page, so there it has no sea.
  const name = gl && gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER);
  if (!gl || /swiftshader|llvmpipe|softpipe|software|basic render/i.test(name)) { canvas.remove(); return; }

  const build = (fragment: string) => {
    const program = gl.createProgram()!;
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(shader));
      gl.attachShader(program, shader);
    }
    gl.bindAttribLocation(program, 0, 'a');
    gl.linkProgram(program);
    const places = new Map<string, WebGLUniformLocation | null>();
    const set = (name: string, ...value: number[]) => {
      if (!places.has(name)) places.set(name, gl.getUniformLocation(program, name));
      gl[`uniform${value.length as 1 | 2 | 3 | 4}fv`](places.get(name)!, value);
    };
    return { program, set, ok: gl.getProgramParameter(program, gl.LINK_STATUS) as boolean };
  };
  const scene = build(SCENE);
  const haze = build(HAZE);
  const characters = build(CHARACTERS);
  if (!scene.ok || !haze.ok || !characters.ok) { canvas.remove(); return; }

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  // Unit 0 holds the scene, unit 1 the waves, unit 2 what is knocked out of its place, unit 3 the glow.
  const scenery = gl.createTexture();
  const glow = gl.createTexture();
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  for (const [unit, texture] of [[gl.TEXTURE1, gl.createTexture()], [gl.TEXTURE2, gl.createTexture()], [gl.TEXTURE3, glow], [gl.TEXTURE0, scenery]] as const) {
    gl.activeTexture(unit);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    for (const [name, value] of [
      [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    ]) gl.texParameteri(gl.TEXTURE_2D, name, value);
  }
  gl.useProgram(scene.program);
  gl.uniform1i(gl.getUniformLocation(scene.program, 'waves'), 1);
  gl.useProgram(characters.program);
  gl.uniform1i(gl.getUniformLocation(characters.program, 'knock'), 2);
  gl.uniform1i(gl.getUniformLocation(characters.program, 'haze'), 3);
  const picture = gl.createFramebuffer();
  const softer = gl.createFramebuffer();

  // A pixel of a character is 2 CSS pixels: the cell holds 3 by 5 of them and the space around.
  const cell = [9, 13] as const;
  let cells = [1, 1];
  let visible = true;
  let frame = 0;
  let last = 0;
  let water = new Water(1, 1, ...cell);
  // Where the arrows start: the icon over the title.
  let bow: [number, number] = [0, 0];

  const draw = (now: number) => {
    const time = still ? 12 : now / 1000 + 12;
    gl.useProgram(scene.program);
    gl.bindFramebuffer(gl.FRAMEBUFFER, picture);
    gl.viewport(0, 0, cells[0], cells[1]);
    scene.set('time', time);
    gl.activeTexture(gl.TEXTURE1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, water.columns, water.rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, water.bytes);
    if (water.struck) {
      gl.activeTexture(gl.TEXTURE2);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, water.columns, water.rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, water.knocked);
    }
    gl.activeTexture(gl.TEXTURE0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.useProgram(haze.program);
    gl.bindFramebuffer(gl.FRAMEBUFFER, softer);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.useProgram(characters.program);
    characters.set('struck', water.struck ? 1 : 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const loop = (now: number) => {
    frame = requestAnimationFrame(loop);
    // 30 frames a second is plenty for water this slow, but not for waves.
    if (now - last < 30 && water.calm) return;
    if (!water.calm) water.step(Math.min(0.034, Math.max(0.001, (now - last) / 1000)));
    last = now;
    draw(now);
  };
  const run = () => {
    cancelAnimationFrame(frame);
    if (!still && visible && !document.hidden) frame = requestAnimationFrame(loop);
  };
  const paint = () => {
    const dark = document.documentElement.dataset.theme === 'dark';
    gl.useProgram(characters.program);
    characters.set('dark', dark ? 1 : 0);
    characters.set('top', ...(dark ? [0.93, 0.98, 0.94] : [0.02, 0.17, 0.22]));
    characters.set('strength', ...(dark ? [1, 0.3] : [1, 0.2]));
    draw(performance.now());
  };
  const resize = () => {
    const ratio = Math.min(2, devicePixelRatio || 1);
    const { width, height, left, top } = canvas.getBoundingClientRect();
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    cells = [Math.ceil(width / cell[0]), Math.ceil(height / cell[1])];
    if (water.columns !== cells[0] || water.rows !== cells[1]) water = new Water(cells[0], cells[1], ...cell);
    for (const [unit, texture, frame] of [[gl.TEXTURE3, glow, softer], [gl.TEXTURE0, scenery, picture]] as const) {
      gl.activeTexture(unit);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, cells[0], cells[1], 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    }
    gl.useProgram(haze.program);
    haze.set('cells', ...cells);
    haze.set('cell', ...cell);

    const box = text.getBoundingClientRect();
    const middle = [box.left + box.width / 2 - left, box.top + box.height / 2 - top];
    const icon = (text.querySelector('img') ?? text).getBoundingClientRect();
    bow = [icon.left + icon.width / 2 - left, icon.top + icon.height / 2 - top];
    gl.useProgram(scene.program);
    scene.set('cells', ...cells);
    scene.set('cell', ...cell);
    // The box is wider than its lines, so the sea may come in at the sides.
    scene.set('text', ...middle, box.width / 2 - 24, box.height / 2);
    // Where the text fills the width, its lines need all of it.
    scene.set('quiet', width < 820 ? 0.015 : 0.1);
    gl.useProgram(characters.program);
    characters.set('cells', ...cells);
    characters.set('cell', ...cell);
    characters.set('ratio', ratio);
    characters.set('height', canvas.height);
    paint();
  };
  const sizes = new ResizeObserver(resize);
  for (const element of [canvas, text]) sizes.observe(element);
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; run(); }).observe(canvas);
  document.addEventListener('visibilitychange', run);
  document.fonts.ready.then(resize);
  new MutationObserver(paint).observe(document.documentElement, { attributeFilter: ['data-theme'] });
  if (!still && matchMedia('(hover: hover)').matches) {
    // The text lies over the canvas, so the page is what hears the clicks.
    addEventListener('pointerdown', event => {
      const box = canvas.getBoundingClientRect();
      if (event.clientY < box.bottom) water.volley(...bow, event.clientX - box.left, event.clientY - box.top);
    }, { passive: true });
  }
  resize();
  run();
}
