// The price trace lives at z = 0, where the projection is the identity.
// In front and behind it are sections through filtered copies of the visible
// close history. Height off the zero plane is sculptural, never used for a quote.
export interface Surface {
  points: Float32Array;
  indices: Uint32Array;
  nx: number;
  nz: number;
  bands: number;
}

const { min, max, abs, sin, cos, exp, PI } = Math;
const clamp = (v: number) => max(0, min(1, v));
const smooth = (t: number) => clamp(t) ** 2 * (3 - 2 * clamp(t));
const square = (t: number) => t * t;
function series(xs: number[], blur: number) {
  // Three box passes give successively softer spatial profiles. All
  // samples come from the already truncated chart, including in replay.
  let values = xs;
  const n = xs.length;
  if (blur > 0)
    for (let k = 0; k < 3; k++) {
      const span = max(1, Math.round(blur * n));
      let sum = 0;
      for (let j = -span; j <= span; j++) sum += values[max(0, min(n - 1, j))];
      const next = [];
      for (let j = 0; j < n; j++) {
        next.push(sum / (span * 2 + 1));
        sum += values[min(n - 1, j + span + 1)] - values[max(0, j - span)];
      }
      values = next;
    }
  // Reflect the end of a section into the unlabeled margin, so the
  // surface can leave the viewport without extending the plotted series.
  return (u: number) => {
    const f = abs(((u + 1) % 2) - 1) * (n - 1);
    const i = Math.floor(f),
      t = f - i;
    const p = values[max(0, i - 1)],
      a = values[i],
      b = values[min(n - 1, i + 1)],
      q = values[min(n - 1, i + 2)];
    return a + 0.5 * t * (b - p + t * (2 * p - 5 * a + 4 * b - q + t * (3 * (a - b) + q - p)));
  };
}

export function buildSurface(
  heights: number[],
  width: number,
  height: number,
  lightweight = false,
  lastFraction = 0.884,
  margin = 0,
): Surface {
  const nx = Math.min(700, Math.max(184, Math.round(width / (lightweight ? 4 : 2.45))));
  const nz = lightweight ? 92 : 164;
  const points = new Float32Array((nx + 1) * (nz + 1) * 4);
  const indices = new Uint32Array(nz * (nx + 1) * 2 + (nz - 1) * 2);
  const detail = series(heights, 0),
    fine = series(heights, 0.012),
    middle = series(heights, 0.033),
    broad = series(heights, 0.087);
  let index = 0,
    j = 0;
  for (let k = 0; k <= nz; k++) {
    const v = (2 * k) / nz - 1;
    const z = v * (0.72 + 0.28 * abs(v));
    const depth = abs(z),
      front = z > 0;
    const blend = smooth(depth * 1.68);
    const center = exp(-depth * 12),
      near = exp(-depth * 4.8);
    const pleat = sin(6.3 * z + 0.45),
      angle = cos(5.9 * z - 0.5);
    const drift = 0.045 * pleat + 0.024 * sin(12.6 * z) - 0.032;
    const ridge = exp(-square((z - 0.39) * 12.5));
    const swell = exp(-square((z - 0.72) * 14.4));
    const far = exp(-square((z + 0.43) * 5.4));
    const profile = (0.35 + 0.65 * sin(PI * clamp(depth))) * (1 - center);
    const grain = 0.75 * exp(-depth * (front ? 9 : 4.2)) + 0.36 * far;
    const falloff = front ? smooth(depth * 2.9) * 0.65 : 0;
    for (let i = 0; i <= nx; i++) {
      const x = (i / nx) * (1.51 + margin) - 0.28 - margin;
      const u = (x - 0.012) / (lastFraction - 0.012);
      const p = u + drift * (1 - center) * 0.78 + depth * 0.054 * sin(7 * u + 3 * z);
      const f = detail(p),
        g = fine(p),
        m = middle(p),
        b = broad(p);
      const low = m * 0.48 + b * 0.52;
      const ledge =
        0.51 +
        (f - 0.51) * center +
        (g - 0.51) * (near - center) +
        (m - 0.51) * (1 - near) * (1 - blend) +
        (low - 0.51) * blend;
      const tension = sin(7.6 * u + 3.1 * z + 2.7 * b);
      const fold = sin(11.7 * u - 5.4 * z + 1.55 * sin(5.8 * u + z * 3.4) + 1.8 * m);
      const seam = sin(16.4 * u + 5.1 * z + 2.4 * angle + 2.75 * m);
      const shoulder = 0.16 + 0.32 * fold + 0.17 * tension;
      const rib = 0.28 + max(0, seam) * 0.72;
      const wave = sin(7 * u - 8 * z + 2.7 * b + 1.34 * sin(3.7 * u + 6 * z));
      const displaced = front
        ? 0.123 * ridge * (0.57 + 0.51 * fold) +
          0.14 * swell * (0.57 + 0.28 * tension - 0.27 * fold) +
          0.073 * wave +
          0.045 * seam * ridge +
          0.044 * sin(3.3 * u - 8 * z + 3.7 * b + angle * 1.2) +
          0.07 * sin(22 * z - 6.6 * u + 4.5 * m) +
          0.05 * sin(33 * z + 5.1 * u + 1.4 * wave + 5.4 * b)
        : 0.21 * far * shoulder + 0.031 * seam + 0.031 * tension * pleat + 0.038 * fold;
      const bed = front ? -0.56 * z + 0.02 * blend : -0.112 * depth + 0.063 * (1 - near);
      const rough = (f - g) * grain + (g - m) * (0.46 * far + 0.14 * near);
      const height =
        ledge +
        falloff * (0.54 - ledge) +
        bed +
        profile * displaced +
        (1 - center) * rough +
        0.021 * profile * rib * sin(z * 21 + 3.1 * u + 13 * m);
      points[j++] = (x + margin) / (1 + margin);
      points[j++] = height;
      points[j++] = z;
      points[j++] = 0.54 + 0.24 * fold + 0.16 * seam + 0.25 * angle + 0.14 * tension;
    }
    if (k === nz) continue;
    const row = k * (nx + 1);
    if (k > 0) indices[index++] = row;
    for (let i = 0; i <= nx; i++) {
      indices[index++] = row + i;
      indices[index++] = row + i + nx + 1;
    }
    if (k < nz - 1) indices[index++] = row + 2 * nx + 1;
  }
  const bands = Math.max(68, Math.min(260, height * 0.306));
  return { points, indices, nx, nz, bands };
}

const vertex = `#version 300 es
precision highp float;
in vec4 point;
out vec4 local;
uniform vec3 pose;
void main(){
  local=point;
  float z=point.z;
  float distance=1.-.235*z;
  float side=z*(.102+pose.x*.078)+sin(z*5.4)*.044;
  float lift=z*(pose.y*.071+pose.z*.07);
  gl_Position=vec4((point.x-.5+side)*2.,(point.y-.5+lift)*2.,-z*.68,distance);
}`;

// The lines are analytical cross sections of the surface. Pixel derivatives
// keep them antialiased when a surface turns almost edge on.
const fragment = `#version 300 es
precision highp float;
in vec4 local;
out vec4 color;
uniform float count;
uniform float scale;
uniform vec3 pose;
void main(){
  float x=local.x,z=local.z;
  float v=(z+.027*sin(6.8*z+2.3*x)+.011*sin(13.*z-7.2*x))*count;
  float cells=max(.0001,length(vec2(dFdx(v),dFdy(v))));
  float w=min(.49,.48*cells*scale);
  float d=abs(fract(v+.5)-.5);
  float ink=1.-smoothstep(w*.1,w*1.49,d);
  float dense=smoothstep(.37,1.15,cells);
  ink=mix(ink,.45,dense);
  vec3 a=dFdx(local.xyz),b=dFdy(local.xyz);
  vec3 N=normalize(cross(a,b));
  float edge=pow(1.-abs(N.z),3.);
  float grazing=smoothstep(.24,1.65,cells);
  float glint=pow(max(0.,1.-abs(N.x*.87+N.z*.52+N.y*.18)),7.);
  float scatter=clamp(.28+.63*local.w+.31*sin(15.*z-6.*x+pose.x*.3),0.,1.);
  float chord=sin(22.*z-4.6*x+3.9*local.y+pose.x*.2);
  float silver=pow(.5+.5*chord,10.);
  float silk=pow(.5+.5*sin(31.*z+7.5*x-6.*local.y),20.);
  float light=.13+.51*scatter+.51*glint+.90*silver+.48*silk;
  float lit=(ink*(.62+.55*silver+.32*silk)+.005)*light;
  lit+=grazing*(.13+edge*.57)*light;
  lit+=.085*silver*silver*light;
  lit+=exp(-abs(z)*12.)*(.045+ink*.20);
  lit+=.32*exp(-abs(z)*150.);
  float haze=1.-smoothstep(.47,.99,-z);
  float base=smoothstep(-.14,.17,local.y+.055*z);
  float l=lit*mix(.39,1.,smoothstep(-.68,-.04,z))*haze*base;
  l*=.80+.59*smoothstep(.2,.66,z);
  l=l/(1.+.24*l);
  color=vec4(vec3(.011,.018,.018)+l*vec3(.994,.996,1.),1.);
}`;

export function createSurface(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl2', {
    antialias: false,
    alpha: false,
    depth: true,
    powerPreference: 'low-power',
  });
  if (!gl) return;
  function shader(kind: number, src: string) {
    const s = gl!.createShader(kind)!;
    gl!.shaderSource(s, src);
    gl!.compileShader(s);
    if (!gl!.getShaderParameter(s, gl!.COMPILE_STATUS))
      throw new Error(gl!.getShaderInfoLog(s) ?? 'Relief shader');
    return s;
  }
  const program = gl.createProgram()!;
  const a = shader(gl.VERTEX_SHADER, vertex),
    b = shader(gl.FRAGMENT_SHADER, fragment);
  gl.attachShader(program, a);
  gl.attachShader(program, b);
  gl.linkProgram(program);
  gl.deleteShader(a);
  gl.deleteShader(b);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error('Relief projection unavailable');
  const pos = gl.getAttribLocation(program, 'point');
  const verts = gl.createBuffer(),
    elements = gl.createBuffer();
  const camera = gl.getUniformLocation(program, 'pose'),
    density = gl.getUniformLocation(program, 'count'),
    dpi = gl.getUniformLocation(program, 'scale');
  gl.useProgram(program);
  gl.enable(gl.DEPTH_TEST);
  gl.bindBuffer(gl.ARRAY_BUFFER, verts);
  gl.vertexAttribPointer(pos, 4, gl.FLOAT, false, 0, 0);
  gl.enableVertexAttribArray(pos);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, elements);
  gl.clearColor(0.011, 0.018, 0.018, 1);
  let length = 0;
  const software =
    !!gl.getExtension('WEBGL_debug_renderer_info') &&
    /SwiftShader|llvmpipe/i.test(gl.getParameter(0x9246));
  return {
    software,
    update(mesh: Surface, dpr: number) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform1f(density, mesh.bands);
      gl.uniform1f(dpi, dpr);
      gl.bufferData(gl.ARRAY_BUFFER, mesh.points, gl.DYNAMIC_DRAW);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW);
      length = mesh.indices.length;
    },
    render(x: number, y: number, z: number) {
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform3f(camera, x, y, z);
      gl.drawElements(gl.TRIANGLE_STRIP, length, gl.UNSIGNED_INT, 0);
    },
    dispose() {
      gl.deleteBuffer(verts);
      gl.deleteBuffer(elements);
      gl.deleteProgram(program);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}

// Canvas fallback. Draw from the rear of the landscape towards the
// viewer, retaining the silhouettes when two sections occlude each other.
export function flatSurface(canvas: HTMLCanvasElement, s: Surface, ratio: number) {
  const c = canvas.getContext('2d');
  if (!c) return;
  const { points, nx, nz } = s,
    w = canvas.width,
    h = canvas.height;
  c.clearRect(0, 0, w, h);
  c.fillStyle = '#030505';
  // Interleave adjacent sections to keep the line density close to
  // the shader without constructing another mesh on low-power devices.
  const steps = Math.min(4, Math.max(2, Math.round((2 * s.bands) / nz)));
  const row = (nx + 1) * 4;
  for (let k = 0; k <= nz * steps; k++) {
    const lo = Math.min(nz - 1, Math.floor(k / steps)),
      t = k / steps - lo;
    const start = lo * row;
    const depth = points[start + 2] * (1 - t) + points[start + row + 2] * t;
    const f = 1 - 0.235 * depth;
    const offset = 0.102 * depth + sin(depth * 5.4) * 0.044;
    c.beginPath();
    const light = c.createLinearGradient(0, 0, w, 0);
    for (let i = 0; i <= nx; i++) {
      const j = start + 4 * i;
      const x = (0.5 + (points[j] - 0.5 + offset) / f) * w;
      const section = (1 - t) * points[j + 1] + t * points[j + row + 1];
      const y = (0.5 - (section - 0.5) / f) * h;
      if (i % 12 === 0) {
        const crest = (0.5 + 0.5 * sin(22 * depth - (4.6 * x) / w + 3.9 * section)) ** 8;
        const strength = clamp(0.15 + 0.4 * points[j + 3] + 0.63 * crest + 0.11 * cos(29 * depth));
        light.addColorStop(clamp(x / w), `rgba(243,248,248,${strength})`);
      }
      c.lineTo(x, y);
    }
    c.lineTo(w * 2, h * 2);
    c.lineTo(-w, h * 2);
    c.fill();
    c.strokeStyle = light;
    c.lineWidth = ratio * 0.85;
    c.stroke();
  }
}
