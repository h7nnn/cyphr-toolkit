import { columns, rows, project, type Camera, type Field } from './close-field';

// The analytical mesh is independent of display resolution. One triangle strip
// per row, joined with primitive restart. Line coverage is in screen pixels.
const vertex = `#version 300 es
  in float value;
  uniform vec4 view;
  uniform vec2 origin;
  uniform float lift;
  out vec3 samplePoint;
  void main() {
    float x = float(gl_VertexID % ${columns + 1}) / ${columns}.;
    float z = float(gl_VertexID / ${columns + 1}) / ${rows}.;
    vec2 xy = origin + view.xy * x + view.zw * z - vec2(0.,lift * value);
    gl_Position = vec4(2.*xy.x-1., 1.-2.*xy.y, .95-1.9*z, 1.);
    samplePoint = vec3(x,z,value);
  }`;
const fragment = `#version 300 es
  precision highp float;
  in vec3 samplePoint;
  uniform float pixelRatio;
  uniform vec2 lines;
  out vec4 outColor;
  void main(){
    vec2 p = samplePoint.xy * lines;
    vec2 spacing = max(vec2(.00001),sqrt(dFdx(p)*dFdx(p)+dFdy(p)*dFdy(p)));
    vec2 distancePx = abs(fract(p + .5) - .5) / spacing;
    vec2 light = 1. - smoothstep(vec2(.0), vec2(.69,.78)*pixelRatio, distancePx);
    light *= 1. - .7*smoothstep(.45,1.8,spacing*pixelRatio);
    float v = samplePoint.z;
    vec3 normal = normalize(cross(dFdx(samplePoint), dFdy(samplePoint)));
    float edge = pow(1.-abs(normal.z),2.);
    float fade = smoothstep(.0,.115,min(samplePoint.x,1.-samplePoint.x));
    float slope = abs(dot(normal,normalize(vec3(-.28,.84,.3))));
    float shine = (.065 + .9 * pow(v,.82) + edge * (.015+.62*slope)) * (.1+.9*fade);
    float wire = max(light.x*.67,light.y) + .15*min(light.x,light.y);
    outColor = vec4(vec3(.94,.97,1.) * (wire*shine + .022*v),1.);
  }`;

function gpu(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl2', {
    alpha: false,
    antialias: false,
    powerPreference: 'low-power',
  });
  if (!gl) return;
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return;
  }
  gl.useProgram(program);
  // Two element lists reference the same vertices. The smaller list only
  // affects tessellation during motion. Every price and section stays exact.
  function indices(dx: number, dz: number) {
    const list = new Uint16Array((rows / dz) * (2 * (columns / dx + 1) + 1));
    let i = 0;
    for (let j = 0; j < rows; j += dz) {
      for (let k = 0; k <= columns; k += dx) {
        const idx = j * (columns + 1) + k;
        list[i++] = idx;
        list[i++] = idx + dz * (columns + 1);
      }
      list[i++] = 65535;
    }
    return list;
  }
  const full = indices(1, 1),
    moving = indices(3, 4);
  const elements = gl.createBuffer(),
    heights = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, elements);
  const both = new Uint16Array(full.length + moving.length);
  both.set(full);
  both.set(moving, full.length);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, both, gl.STATIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER, heights);
  const value = gl.getAttribLocation(program, 'value');
  gl.enableVertexAttribArray(value);
  gl.vertexAttribPointer(value, 1, gl.FLOAT, false, 0, 0);
  gl.enable(gl.DEPTH_TEST);
  const location = (name: string) => gl.getUniformLocation(program, name);
  const view = location('view'),
    origin = location('origin'),
    density = location('lines'),
    ratio = location('pixelRatio'),
    lift = location('lift');
  let mesh: Float32Array | undefined;
  return {
    draw(field: Field, camera: Camera, dpr: number, lines: number, preview: boolean) {
      if (mesh !== field.mesh) {
        mesh = field.mesh;
        gl.bufferData(gl.ARRAY_BUFFER, mesh, gl.DYNAMIC_DRAW);
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const [a, b] = project(0, 0, 0, camera),
        [x, y] = project(1, 0, 0, camera),
        [u, v] = project(0, 1, 0, camera);
      gl.uniform2f(origin, a, b);
      gl.uniform4f(view, x - a, y - b, u - a, v - b);
      gl.uniform1f(ratio, dpr);
      gl.uniform1f(lift, camera.lift ?? 0.55);
      gl.uniform2f(density, lines, lines * 0.82);
      gl.drawElements(
        gl.TRIANGLE_STRIP,
        preview ? moving.length : full.length,
        gl.UNSIGNED_SHORT,
        preview ? full.byteLength : 0,
      );
    },
    dispose() {
      gl.deleteBuffer(elements);
      gl.deleteBuffer(heights);
      gl.deleteProgram(program);
      if (!gl.isContextLost()) gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}

// Same heights and camera for browsers without WebGL2. Back-to-front opaque
// ribbons hide distant lines. Batch by brightness instead of drawing each edge.
function ribbons(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d', { alpha: false })!;
  return {
    draw({ mesh }: Field, camera: Camera, _dpr: number, lines: number) {
      const { width: w, height: h } = canvas;
      ctx.fillStyle = 'black';
      ctx.fillRect(0, 0, w, h);
      ctx.lineWidth = 0.82 * _dpr;
      const point = (i: number, j: number) => {
        const a = mesh[j * (columns + 1) + i];
        const [x, y] = project(i / columns, j / rows, a, camera);
        return [w * x, h * y, a];
      };
      const step = lines < 100 ? 2 : 1,
        cross = lines < 100 ? 4 : 2;
      let prev = Array.from({ length: columns + 1 }, (_, i) => point(i, 0));
      for (let j = step; j <= rows; j += step) {
        const row = prev.map((_, i) => point(i, j));
        ctx.beginPath();
        for (const [x, y] of prev) ctx.lineTo(x, y);
        for (let i = columns; i >= 0; i--) ctx.lineTo(row[i][0], row[i][1]);
        ctx.fill();
        const strands = Array.from({ length: 10 }, () => new Path2D());
        for (let i = 1; i <= columns; i++) {
          const [x, y, a] = row[i];
          const shade = Math.min(
            9,
            Math.floor(0.6 + 12 * a + (Math.abs(row[i - 1][1] - y) * 65) / h),
          );
          const line = strands[shade];
          line.moveTo(row[i - 1][0], row[i - 1][1]);
          line.lineTo(x, y);
          if (i % cross === 0) line.lineTo(prev[i][0], prev[i][1]);
        }
        strands.forEach((path, k) => {
          ctx.strokeStyle = 'rgba(238,245,255,' + (0.075 + 0.102 * k) + ')';
          ctx.stroke(path);
        });
        prev = row;
      }
    },
    dispose() {},
  };
}

export function fieldRenderer(container: HTMLElement) {
  let canvas = document.createElement('canvas');
  const hardware = gpu(canvas);
  if (!hardware) canvas = document.createElement('canvas');
  const engine = hardware ?? ribbons(canvas);
  container.prepend(canvas);
  canvas.dataset.renderer = hardware ? 'webgl2' : 'canvas';
  let fallback: ReturnType<typeof ribbons> | undefined;
  let last: Parameters<typeof draw> | undefined;
  let redraw = 0,
    previous = -Infinity;
  function draw(field: Field, camera: Camera, w: number, h: number) {
    const now = performance.now();
    const preview = now - previous < 300;
    previous = now;
    last = [field, camera, w, h];
    clearTimeout(redraw);
    render(preview);
    if (preview) redraw = window.setTimeout(() => render(false), 260);
  }
  function render(preview: boolean) {
    if (!last) return;
    const [field, camera, w, h] = last;
    canvas.dataset.detail = preview ? 'moving' : 'full';
    const dpr = preview
      ? Math.min(1.25, devicePixelRatio, Math.sqrt(380000 / (w * h)))
      : Math.min(2, Math.max(1.5, devicePixelRatio), Math.sqrt(2500000 / (w * h)));
    if (canvas.width !== Math.round(w * dpr)) canvas.width = Math.round(w * dpr);
    if (canvas.height !== Math.round(h * dpr)) canvas.height = Math.round(h * dpr);
    const lines = Math.min(255, Math.max(90, Math.round(w / 4.35)));
    (fallback ?? engine).draw(
      field,
      camera,
      dpr,
      preview && (!hardware || fallback) ? 90 : lines,
      preview,
    );
  }
  function recover() {
    const next = document.createElement('canvas');
    canvas.replaceWith(next);
    canvas = next;
    canvas.dataset.renderer = 'canvas';
    fallback = ribbons(canvas);
    render(false);
  }
  if (hardware) canvas.addEventListener('webglcontextlost', recover, { once: true });
  return {
    draw,
    dispose() {
      canvas.removeEventListener('webglcontextlost', recover);
      clearTimeout(redraw);
      last = undefined;
      engine.dispose();
      canvas.remove();
    },
  };
}
