import { GROUND_GRID } from '../model/atlas-preview-physics.js?v=c8aca36d0f94';
import { METRES_PER_DEGREE_LAT } from '../model/atlas-utils.js?v=c8aca36d0f94';
import { dotGrid, luxStops } from './lux-palette.js?v=c8aca36d0f94';
import { lightGroups, lightingMesh, packWallFields } from './lighting-mesh.js?v=c8aca36d0f94';

const vertex = `#version 300 es
layout(location = 0) in vec3 point;
layout(location = 1) in vec3 surface;
uniform mat4 view;
out vec3 positionM;
flat out vec3 wall;
flat out int face;
out float along;
void main() {
  positionM = point;
  wall = surface;
  // First quad is the ground. Each wall uses the vertices A B C A C D.
  face = gl_VertexID / 6 - 1;
  int corner = gl_VertexID % 6;
  along = (corner == 1 || corner == 2 || corner == 4) ? 1. : 0.;
  gl_Position = view * vec4(point, 1.);
}`;

const fragment = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
in vec3 positionM;
flat in vec3 wall;
flat in int face;
in float along;
uniform sampler2D lights;
uniform sampler2D solids;
uniform sampler2D bounce;
uniform sampler2D wallFields;
uniform int wallCount;
uniform int solidEnd;
uniform int mode;
out vec4 color;
const float PI = 3.14159265359;
const int rings = ${GROUND_GRID.rings};
const int sectors = ${GROUND_GRID.azimuths};

vec4 item(int i) {
  return texelFetch(solids, ivec2(i % 256, i / 256), 0);
}
float cross2(vec2 a, vec2 b) { return a.x*b.y - a.y*b.x; }

// Clip the open lamp-to-receiver segment to each building's vertical
// slab. A wall crossing or a start point inside the ring blocks light.
// This also catches paths entering via a roof or a raised base.
bool occluded(vec3 lamp, vec3 ray) {
  vec2 low = min(lamp.xy, positionM.xy), high = max(lamp.xy, positionM.xy);
  float limit = 1. - 0.0005 / max(0.001, length(ray));
  int k = 0;
  while (k < solidEnd) {
    vec4 box = item(k++);
    vec4 bounds = item(k++);
    int first = k;
    k += int(bounds.z);
    if (any(lessThan(high, box.xy)) || any(greaterThan(low, box.zw))) continue;
    float start = 0., stop = limit;
    if (abs(ray.z) < 1e-6) {
      if (lamp.z < bounds.x || lamp.z > bounds.y) continue;
    } else {
      vec2 t = (bounds.xy - lamp.z) / ray.z;
      start = max(start, min(t.x, t.y));
      stop = min(stop, max(t.x, t.y));
      if (start >= stop) continue;
    }
    vec2 p = lamp.xy + ray.xy * start;
    bool inside = false;
    for (int j = first; j < k; ++j) {
      vec4 edge = item(j);
      vec2 a = edge.xy - lamp.xy, b = edge.zw - lamp.xy;
      float left = cross2(ray.xy, a), right = cross2(ray.xy, b);
      if ((left > 0.) != (right > 0.)) {
        float t = cross2(a, b) / (right - left);
        if (t >= start && t <= stop) return true;
      }
      if ((edge.y > p.y) != (edge.w > p.y) &&
          p.x < edge.x + (edge.z - edge.x) * (p.y - edge.y) / (edge.w - edge.y)) inside = !inside;
    }
    if (inside) return true;
  }
  return false;
}

// Indirect luminous exitance per emitted lumen. Interpolate only inside
// the struck wall. Reflectance has already been applied at every hit.
float field(int k) {
  return texelFetch(wallFields, ivec2(k % 256, k / 256), 0).r;
}
float indirectWall(int lamp) {
  int k = int(field(lamp * wallCount + face));
  float sum = 0.;
  while (k != 0) {
    float v = (positionM.z - field(k+1)) / field(k+2);
    if (v >= 0. && v <= 1.) {
      vec2 size = vec2(field(k+3), field(k+4));
      vec2 p = clamp(vec2(along, v) * size - .5, vec2(0.), size - 1.);
      ivec2 a = ivec2(floor(p)), b = ivec2(ceil(p));
      vec2 f = fract(p);
      int lo = k + 5 + a.y * int(size.x), hi = k + 5 + b.y * int(size.x);
      sum += mix(mix(field(lo+a.x), field(lo+b.x), f.x),
                 mix(field(hi+a.x), field(hi+b.x), f.x), f.y);
    }
    k = int(field(k));
  }
  return sum;
}

// Polar grids of reflected illuminance per emitted lumen. Interpolate
// between cell centres for display, wrapping north/south of the +x axis.
float cell(int i, int r, int a) {
  int n = (i * sectors + (a + sectors) % sectors) * rings + clamp(r, 0, rings - 1);
  return texelFetch(bounce, ivec2(n % 256, n / 256), 0).r;
}
float reflected(int i, vec2 xy, float r) {
  i = i * 2 + (mode == 3 ? 1 : 0);
  float angle = r < 1e-7 ? 0. : atan(xy.y, xy.x);
  vec2 v = vec2(r * float(rings), angle * float(sectors) / (2.*PI)) - .5;
  ivec2 p = ivec2(floor(v));
  vec2 f = fract(v);
  return mix(mix(cell(i,p.x,p.y), cell(i,p.x+1,p.y), f.x),
             mix(cell(i,p.x,p.y+1), cell(i,p.x+1,p.y+1), f.x), f.y);
}

vec4 streetColor(float lux) {
  float value = lux * (mode == 3 ? 100. : mode == 2 ? 10. : 1.);
  float x = min(4., 4. * log(1. + .8 * value) / log(81.));
  vec3 rgb = mix(vec3(${luxStops[0]}), vec3(${luxStops[1]}), min(1.,x));
  rgb = mix(rgb, vec3(${luxStops[2]}), clamp(x-1.,0.,1.));
  rgb = mix(rgb, vec3(${luxStops[3]}), clamp(x-2.,0.,1.));
  rgb = mix(rgb, vec3(${luxStops[4]}), max(0.,x-3.));
  float alpha = 1. - exp(-value / 4.);
  return vec4(rgb * (alpha / 255.), alpha);
}

// Stagger alternate rows on the ground plane. Overlapping lamps share
// one pattern, so adding a lamp changes the light without doubling dots.
float dots(vec2 grid, float pixel) {
  grid.x -= .5 * mod(floor(grid.y + .5), 2.);
  float d = length(fract(grid + .5) - .5);
  float aa = max(.001, .55 * pixel);
  return 1. - smoothstep(${dotGrid.radius} - aa, ${dotGrid.radius} + aa, d);
}
float streetMask() {
  float spacing = texelFetch(lights, ivec2(1,0), 0).x / ${dotGrid.steps.toFixed(1)};
  vec2 grid = positionM.xy / spacing;
  float pixel = max(length(dFdx(grid)), length(dFdy(grid)));
  // Fade between fixed metre grids before the dots become subpixel.
  float level = clamp(log2(max(1., pixel * 4.)), 0., 3.);
  float scale = exp2(-floor(level));
  float fine = dots(grid * scale, pixel * scale);
  float coarse = dots(grid * scale * .5, pixel * scale * .5);
  return mix(fine, coarse, smoothstep(.2, .8, fract(level)));
}

void main() {
  bool street = wall.z < 0.;
  float coverage = street ? streetMask() : 1.;
  if (coverage <= 0.) discard;
  float lux = 0.;
  float exitance = 0.;
  float edge = 0.;
  int count = textureSize(lights, 0).y;
  for (int i = 0; i < count; ++i) {
    vec4 lamp = texelFetch(lights, ivec2(0,i), 0);
    vec4 beam = texelFetch(lights, ivec2(1,i), 0);
    vec3 ray = positionM - lamp.xyz;
    float r = length(ray.xy) / beam.x;
    if (r >= 1. || lamp.w <= 0.) continue;
    float e = 0.;
    if (!street && beam.w > 0.) exitance += lamp.w * beam.w * indirectWall(i);
    if (street && mode != 1 && beam.w > 0.) e = beam.w * reflected(i, ray.xy, r);
    if (!street || mode < 2) {
      float d2 = dot(ray, ray);
      if (d2 < 1e-8) continue;
      vec3 dir = ray * inversesqrt(d2);
      float incidence = street ? -dir.z : -dot(dir.xy, wall.xy);
      if (incidence > 0. && !occluded(lamp.xyz, ray)) {
        float angular = beam.z == 0. ? 1. : pow(max(0., -dir.z), beam.z);
        float cdPerLm = (dir.z > 0. ? beam.y : (1.-beam.y)*(beam.z+1.)*angular) / (2.*PI);
        e += cdPerLm * incidence / d2;
      }
    }
    lux += lamp.w * e;
    if (street) edge += lamp.w * e * (1. - smoothstep(.8, 1., r));
  }
  if (lux <= 0. && exitance <= 0.) discard;
  if (street) {
    color = streetColor(lux) * (coverage * edge / lux);
  } else {
    // Lambertian luminance (cd/m²). Warm false colour and exposure
    // are display-only and never enter the transport calculation.
    float luminance = (wall.z * lux + exitance) / PI;
    float alpha = luminance / (.32 + luminance);
    vec3 rgb = mix(vec3(1.,.51,.19), vec3(1.,.93,.77), luminance / (2. + luminance));
    color = vec4(rgb * alpha, alpha);
  }
}`;

function compile(gl) {
  const program = gl.createProgram();
  try {
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    return program;
  } catch (error) {
    gl.deleteProgram(program);
    throw error;
  }
}

// Multiply the map's Mercator camera by the local metre transform in
// double precision before the GPU sees it. Avoids jitter at street zoom.
function localMatrix(matrix, origin, center) {
  const p = maplibregl.MercatorCoordinate.fromLngLat([origin.lon, origin.lat]);
  const x = p.x + Math.round((center.lng - origin.lon) / 360);
  const m = 1 / (360 * METRES_PER_DEGREE_LAT * Math.cos(origin.lat * Math.PI / 180));
  const z = maplibregl.MercatorCoordinate.fromLngLat(center).meterInMercatorCoordinateUnits();
  const result = new Float32Array(16);
  for (let i = 0; i < 4; i++) {
    result[i] = matrix[i] * m;
    result[4+i] = -matrix[4+i] * m;
    result[8+i] = matrix[8+i] * z;
    result[12+i] = matrix[12+i] + matrix[i] * x + matrix[4+i] * p.y;
  }
  return result;
}

const gridSize = GROUND_GRID.rings * GROUND_GRID.azimuths;
function createBatch(gl, group, buildings) {
  const mesh = lightingMesh(group, buildings);
  const vao = gl.createVertexArray(), buffer = gl.createBuffer();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, mesh.vertices, gl.STATIC_DRAW);
  for (const slot of [0,1]) {
    gl.enableVertexAttribArray(slot);
    gl.vertexAttribPointer(slot, 3, gl.FLOAT, false, 24, 12 * slot);
  }
  const textures = [];
  function bind(unit) {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, textures[unit]);
  }
  function texture(unit, width, height, format, pixels) {
    textures[unit] = gl.createTexture();
    bind(unit);
    for (const param of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, param, gl.NEAREST);
    gl.texImage2D(gl.TEXTURE_2D, 0, format === gl.RED ? gl.R32F : gl.RGBA32F,
      width, height, 0, format, gl.FLOAT, pixels);
  }
  const rows = Math.max(1, Math.ceil(mesh.blockers.length / 1024));
  const packed = new Float32Array(rows * 1024);
  packed.set(mesh.blockers);
  texture(0, 2, group.length, gl.RGBA, null);
  texture(1, 256, rows, gl.RGBA, packed);
  const gridRows = gridSize / 256;
  texture(2, 256, group.length * gridRows * 2, gl.RED, null);
  texture(3, 256, 1, gl.RED, null);
  const previous = [];
  const revealStart = [];
  let revealing = false;
  let wallSources;
  let uploaded;
  return {
    draw(matrix, center, uniforms, scene) {
      gl.bindVertexArray(vao);
      for (const unit of [0,1,3,2]) bind(unit);
      if (uploaded !== scene || revealing) {
        const { inputs, traces, revealMs } = scene;
        const now = performance.now();
        revealing = false;
        for (const [i, { index }] of group.entries()) {
          const cells = traces[index]?.reflectedCells;
          if (cells && cells !== previous[i]) {
            // Ease in the newly solved component after a pending frame.
            // A dimmer change reuses the texture and never restarts it.
            revealStart[i] = uploaded && !previous[i] ? now : -Infinity;
            gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 2*i*gridRows, 256, gridRows, gl.RED, gl.FLOAT, cells);
            gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, (2*i+1)*gridRows, 256, gridRows, gl.RED, gl.FLOAT,
              traces[index].multiBounceCells);
          }
          previous[i] = cells;
          mesh.lights[i * 8 + 3] = inputs[index].flux;
          const progress = cells && revealMs ? Math.min(1, (now - revealStart[i]) / revealMs) : 1;
          if (progress < 1) revealing = true;
          mesh.lights[i * 8 + 7] = cells ? progress * progress * (3 - 2 * progress) : 0;
        }
        // Dimming affects only flux. Keep the spatial fields resident.
        const fields = group.map(({index}) => traces[index]?.wallExitance);
        if (!wallSources || fields.some((s,i) => s !== wallSources[i])) {
          const data = packWallFields(mesh.wallKeys, fields);
          bind(3);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, 256, data.length/256, 0, gl.RED, gl.FLOAT, data);
          wallSources = fields;
        }
        bind(0);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 2, group.length, gl.RGBA, gl.FLOAT, mesh.lights);
        uploaded = scene;
      }
      gl.uniform1i(uniforms.solidEnd, mesh.blockers.length / 4);
      gl.uniform1i(uniforms.wallCount, mesh.wallKeys.length);
      gl.uniformMatrix4fv(uniforms.view, false, localMatrix(matrix, mesh.origin, center));
      gl.drawArrays(gl.TRIANGLES, 0, mesh.vertices.length / 6);
      return revealing;
    },
    remove() {
      gl.deleteVertexArray(vao);
      gl.deleteBuffer(buffer);
      for (const t of textures) gl.deleteTexture(t);
    }
  };
}

export function createFacadeLayer() {
  let map, program, uniforms, scene, layout, geometry;
  let batches = [];
  function clear() {
    for (const batch of batches) batch.remove();
    batches = [];
    geometry = layout = undefined;
  }
  return {
    id: 'street-and-facade-light', type: 'custom', renderingMode: '3d',
    get available() { return Boolean(program); },
    update(next) { scene = next; map?.triggerRepaint(); },
    onAdd(owner, gl) {
      map = owner;
      if (!gl.createVertexArray || !gl.R32F) return;
      try {
        program = compile(gl);
        uniforms = Object.fromEntries(['view','lights','solids','bounce','wallFields','wallCount','solidEnd','mode']
          .map(name => [name, gl.getUniformLocation(program, name)]));
      } catch (error) {
        console.warn('Street shader unavailable', error);
      }
    },
    render(gl, matrix) {
      if (!program || !scene) return;
      const { inputs, buildings, mode, visible } = scene;
      if (!inputs.length) { clear(); return; }
      if (!visible || !inputs.some(input => input.flux > 0)) return;
      gl.useProgram(program);
      gl.uniform1i(uniforms.lights, 0);
      gl.uniform1i(uniforms.solids, 1);
      gl.uniform1i(uniforms.bounce, 2);
      gl.uniform1i(uniforms.wallFields, 3);
      gl.uniform1i(uniforms.mode, mode);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LESS);
      gl.enable(gl.POLYGON_OFFSET_FILL);
      // Separate the overlays from MapLibre's coplanar extrusions.
      gl.polygonOffset(-1.25, -8);
      try {
        const keys = inputs.map(input => input.key).join('|');
        if (buildings !== geometry || keys !== layout) {
          clear();
          for (const group of lightGroups(inputs)) batches.push(createBatch(gl, group, buildings));
          layout = keys;
          geometry = buildings;
        }
        const center = map.getCenter();
        for (const batch of batches) {
          if (batch.draw(matrix, center, uniforms, scene)) map.triggerRepaint();
        }
      } finally {
        gl.disable(gl.POLYGON_OFFSET_FILL);
        gl.bindVertexArray(null);
        for (const unit of [3,2,1,0]) {
          gl.activeTexture(gl.TEXTURE0 + unit);
          gl.bindTexture(gl.TEXTURE_2D, null);
        }
      }
    },
    onRemove(_, gl) {
      clear();
      if (program) gl.deleteProgram(program);
      program = map = null;
    }
  };
}
