// The dot matrix behind the top of the page: the icon's screen, its chevron
// marching across as waves of lit dots. Drawn in one fragment shader, a cell
// of the grid per dot, as the icon's are (a rounded square, 78 % of its cell).

const VERTEX = 'attribute vec2 a; void main() { gl_Position = vec4(a, 0.0, 1.0); }';

const FRAGMENT = `
precision highp float;
uniform vec2 size;      // the canvas, in device pixels
uniform float cell;     // a cell of the grid
uniform float time;
uniform vec4 text;      // where the text is, to keep it calm: centre, half size
uniform vec3 pointer;   // position, and how present it is

float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y);
  vec2 grid = floor(p / cell);
  vec2 at = (grid + 0.5) * cell;
  float grain = hash(grid);

  // Chevrons, pointing right at the height of the text: a hard front, a tail that breaks up into dots.
  float along = (grid.x - 0.5 * size.x / cell) + abs(grid.y - floor(text.y / cell));
  float phase = fract(along / 92.0 - time * 0.06);
  float wave = smoothstep(0.34, 0.98, phase);
  wave *= 0.45 + 0.75 * noise(grid / 17.0 + vec2(-time * 0.35, time * 0.08));
  float lit = smoothstep(grain - 0.12, grain + 0.12, wave) * mix(0.35, 1.0, wave);

  // The idle screen's own few dots, coming and going.
  float idle = step(0.975, grain) * (0.5 + 0.5 * sin(time * 0.9 + grain * 900.0));
  lit = max(lit, idle * 0.4);

  // A rounded box around the text, not an oval: the last line is as wide as the first.
  vec2 from = max(abs(at - text.xy) - text.zw, 0.0) / (cell * 16.0);
  lit *= mix(0.07, 1.0, smoothstep(0.0, 1.0, length(from)));
  // And quieter under the bar.
  lit *= mix(0.3, 1.0, smoothstep(6.0, 18.0, grid.y));
  float near = pointer.z * exp(-pow(length(at - pointer.xy) / (cell * 11.0), 2.0));
  lit = max(lit, near * (0.35 + 0.65 * grain));

  // One dot: its face, and a little light on the glass around it.
  vec2 q = abs(p - at) / cell - 0.39 + 0.07;
  float edge = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.07;
  float face = 1.0 - smoothstep(0.0, 1.4 / cell, edge);
  float halo = exp(-max(edge, 0.0) * 9.0) * 0.22;
  vec3 phosphor = vec3(0.18, 0.95, 0.42);
  vec3 colour = vec3(0.022, 0.026, 0.026) + face * 0.026 + phosphor * lit * (face * 0.62 + halo);
  gl_FragColor = vec4(colour, 1.0);
}`;

/** Draws the matrix on `canvas`, calm around `text`. Without WebGL the canvas stays clear and its CSS shows. */
export function startMatrix(canvas: HTMLCanvasElement, text: HTMLElement, still: boolean) {
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'low-power' });
  if (!gl) return;
  const program = gl.createProgram()!;
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { console.error(gl.getProgramInfoLog(program)); canvas.remove(); return; }
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.bindAttribLocation(program, 0, 'a');
  gl.vertexAttribPointer(gl.getAttribLocation(program, 'a'), 2, gl.FLOAT, false, 0, 0);
  const uniform = (name: string) => gl.getUniformLocation(program, name);
  const at = { size: uniform('size'), cell: uniform('cell'), time: uniform('time'), text: uniform('text'), pointer: uniform('pointer') };

  let ratio = 1;
  let visible = true;
  let presence = 0;
  let inside = false;
  let mouse = [0, 0];
  let frame = 0;
  let last = 0;

  const draw = (now: number) => {
    presence += ((inside ? 1 : 0) - presence) * 0.12;
    // A still page shows the moment the front is past the text.
    gl.uniform1f(at.time, still ? 4 : now / 1000);
    gl.uniform3f(at.pointer, mouse[0] * ratio, mouse[1] * ratio, presence);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const loop = (now: number) => {
    frame = requestAnimationFrame(loop);
    // 30 frames a second is plenty for dots that step.
    if (now - last < 30) return;
    last = now;
    draw(now);
  };
  const run = () => {
    cancelAnimationFrame(frame);
    if (!still && visible && !document.hidden) frame = requestAnimationFrame(loop);
  };
  const resize = () => {
    ratio = Math.min(2, devicePixelRatio || 1);
    const { width, height, left, top } = canvas.getBoundingClientRect();
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    gl.viewport(0, 0, canvas.width, canvas.height);
    const box = text.getBoundingClientRect();
    gl.uniform2f(at.size, canvas.width, canvas.height);
    gl.uniform1f(at.cell, Math.round((width < 620 ? 5 : 7) * ratio));
    gl.uniform4f(at.text, (box.left + box.width / 2 - left) * ratio, (box.top + box.height / 2 - top) * ratio, (box.width / 2) * ratio, (box.height / 2) * ratio);
    draw(performance.now());
  };
  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; run(); }).observe(canvas);
  document.addEventListener('visibilitychange', run);
  document.fonts.ready.then(resize);
  if (!still && matchMedia('(hover: hover)').matches) {
    const stage = canvas.parentElement!;
    stage.addEventListener('pointermove', event => {
      const box = canvas.getBoundingClientRect();
      mouse = [event.clientX - box.left, event.clientY - box.top];
      inside = true;
    });
    stage.addEventListener('pointerleave', () => { inside = false; });
  }
  resize();
  run();
}
