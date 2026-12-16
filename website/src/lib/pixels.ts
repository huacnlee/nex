// The screen behind the top of the page: the icon's square pixels, small and
// evenly set, all one size. Only their brightness moves: slow drifts of it, a
// grain of their own, and a few that light in the icon's green and go out
// again. It stays faint around the text and is gone before the canvas ends.

const VERTEX = 'attribute vec2 a; void main() { gl_Position = vec4(a, 0.0, 1.0); }';

const FRAGMENT = `
precision highp float;
uniform vec2 size;      // the canvas, in CSS pixels
uniform float ratio;    // device pixels in one
uniform float time;
uniform vec4 text;      // where the text is: centre, half size
uniform vec4 dot_;      // an ordinary pixel's colour and opacity
uniform vec4 lit_;      // and a lit one's
uniform vec3 pointer;   // position, and how present it is

float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}

void main() {
  const float cell = 9.0;
  vec2 p = vec2(gl_FragCoord.x, size.y * ratio - gl_FragCoord.y) / ratio;
  vec2 id = floor(p / cell), at = (id + 0.5) * cell;

  float cloud = smoothstep(0.36, 0.74, noise(id * vec2(0.035, 0.06) + vec2(3.0 + time * 0.03, time * 0.02)));
  float grain = hash(id + 11.0);
  // Each shimmers a little, in its own time.
  float shimmer = 0.5 + 0.5 * sin(time * (0.5 + grain) + grain * 60.0);
  float near = pointer.z * exp(-dot(at - pointer.xy, at - pointer.xy) / 14000.0);

  // Every few seconds, at its own offset, a cell draws a lot; the few that win fade in and out.
  float clock = time * 0.22 + hash(id + vec2(3.1, 7.7)) * 9.0;
  float lot = hash(id * 1.37 + floor(clock));
  float lit = smoothstep(0.972, 0.992, lot) * pow(sin(fract(clock) * 3.14159), 2.0) * smoothstep(0.2, 0.6, cloud);

  // Square, on whole device pixels, so every one is as crisp as the next.
  vec2 q = abs(p - at);
  float face = step(max(q.x, q.y), 1.5);

  vec2 from = max(abs(p - text.xy) - text.zw, 0.0);
  float calm = mix(0.22, 1.0, smoothstep(0.0, 150.0, length(from)));
  float end = smoothstep(0.0, size.y * 0.45, size.y - p.y);

  float alpha = mix(dot_.a * (0.16 + cloud * (0.25 + 0.6 * grain) * (0.6 + 0.4 * shimmer) + 0.8 * near), lit_.a, lit) * face * calm * end;
  gl_FragColor = vec4(mix(dot_.rgb, lit_.rgb, lit) * alpha, alpha);
}`;

/** Draws the pixels on `canvas`, faint around `text`, for the page's theme. Without WebGL the canvas is removed. */
export function startPixels(canvas: HTMLCanvasElement, text: HTMLElement, still: boolean) {
  const gl = canvas.getContext('webgl', { alpha: true, antialias: false, powerPreference: 'low-power' });
  if (!gl) { canvas.remove(); return; }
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
  const at = { size: uniform('size'), ratio: uniform('ratio'), time: uniform('time'), text: uniform('text'), dot: uniform('dot_'), lit: uniform('lit_'), pointer: uniform('pointer') };

  let ratio = 1;
  let visible = true;
  let presence = 0;
  let inside = false;
  let mouse = [0, 0];
  let frame = 0;
  let last = 0;

  const draw = (now: number) => {
    presence += ((inside ? 1 : 0) - presence) * 0.12;
    gl.uniform1f(at.time, still ? 40 : now / 1000 + 40);
    gl.uniform3f(at.pointer, mouse[0], mouse[1], presence);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const loop = (now: number) => {
    frame = requestAnimationFrame(loop);
    // 30 frames a second is plenty for pixels this slow.
    if (now - last < 30) return;
    last = now;
    draw(now);
  };
  const run = () => {
    cancelAnimationFrame(frame);
    if (!still && visible && !document.hidden) frame = requestAnimationFrame(loop);
  };
  const paint = () => {
    const dark = document.documentElement.dataset.theme === 'dark';
    gl.uniform4fv(at.dot, dark ? [0.74, 0.78, 0.82, 0.42] : [0.34, 0.38, 0.44, 0.5]);
    gl.uniform4fv(at.lit, dark ? [0.18, 0.95, 0.42, 0.85] : [0.07, 0.62, 0.27, 0.8]);
    draw(performance.now());
  };
  const resize = () => {
    ratio = Math.min(2, devicePixelRatio || 1);
    const { width, height, left, top } = canvas.getBoundingClientRect();
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    gl.viewport(0, 0, canvas.width, canvas.height);
    const box = text.getBoundingClientRect();
    gl.uniform2f(at.size, width, height);
    gl.uniform1f(at.ratio, ratio);
    gl.uniform4f(at.text, box.left + box.width / 2 - left, box.top + box.height / 2 - top, box.width / 2, box.height / 2);
    paint();
  };
  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; run(); }).observe(canvas);
  document.addEventListener('visibilitychange', run);
  document.fonts.ready.then(resize);
  new MutationObserver(paint).observe(document.documentElement, { attributeFilter: ['data-theme'] });
  if (!still && matchMedia('(hover: hover)').matches) {
    // The text lies over the canvas, so the page is what hears the pointer.
    addEventListener('pointermove', event => {
      const box = canvas.getBoundingClientRect();
      mouse = [event.clientX - box.left, event.clientY - box.top];
      inside = mouse[1] < box.height;
    }, { passive: true });
    document.documentElement.addEventListener('pointerleave', () => { inside = false; });
  }
  resize();
  run();
}
