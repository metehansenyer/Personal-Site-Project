/**
 * Hero scene of the home page.
 *
 * The wordmark stays flat, crisp type. Small and medium faceted crystals are scattered over
 * the whole view, drawn with plain WebGL2 (no library), and refract the type behind them:
 *  - Backdrop: background, then the star field, then the wordmark rasterised at device
 *    resolution. Stars are therefore always behind the type.
 *  - Crystals: the inner (back) faces are drawn first, refracting the backdrop; the outer
 *    faces are drawn on top, refracting that result. Reflections follow the pointer.
 *  - Hold: the crystals charge up and shatter. Every facet flies off behind the wordmark and
 *    becomes one star, leaving nothing but a star field. Holding again gathers them back.
 *  - Scroll, crystals intact: the camera travels through the crystal in the middle.
 *  - Scroll, crystals shattered: the camera rushes through the stars instead.
 *
 * The page works without this module: it only enhances the static markup.
 *
 * For analytics the scene only announces what happened, as DOM events on the root element
 * (`HomePage.astro` turns them into Umami events): `hero:shatter` / `hero:gather` with
 * `detail.method` (`hold` | `keyboard`), and `hero:complete` once the scroll reaches the quote.
 */

/** Wordmark lines when the heading carries no `data-hero-lines` (one line per `|`). */
const DEFAULT_LINES = ['BUYRUN', 'BENİM']
const FONT_FAMILY = '"Bricolage Grotesque Variable", "Inter Variable", system-ui, sans-serif'
const FONT_WEIGHT = 800
const FOV = (30 * Math.PI) / 180
const BACKGROUND: [number, number, number] = [0.032, 0.032, 0.036]
const INK: [number, number, number] = [0.925, 0.92, 0.9]
/** Half the height of the view at rest, in world units. Crystal tips are 1 unit from centre. */
const VIEW_HALF = 1.45
/** Depth of the star field in world units; stars wrap around inside it while travelling. */
const STAR_DEPTH = 42
/** Upper bound on drawn pixels (width x height of the canvas in device pixels). */
const MAX_PIXELS = 3_000_000
/** How far the star field travels over the whole scroll, in world units. */
const WARP_DEPTH = 130
/** How quickly star travel catches up with the scroll position (per second). */
const WARP_EASE = 7
/** Streak length per unit of star speed (world units per second), and its cap. */
const TRAIL_PER_SPEED = 0.05
const MAX_TRAIL = 5

/* ------------------------------------------------------------------ matrix */

type Mat4 = Float32Array
type Vec3 = [number, number, number]

function mul(a: Mat4, b: Mat4): Mat4 {
  const o = new Float32Array(16)
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 4; r++) {
      let s = 0
      for (let k = 0; k < 4; k++) s += a[k * 4 + r]! * b[c * 4 + k]!
      o[c * 4 + r] = s
    }
  }
  return o
}

function perspective(fovy: number, aspect: number, near: number, far: number): Mat4 {
  const f = 1 / Math.tan(fovy / 2)
  const o = new Float32Array(16)
  o[0] = f / aspect
  o[5] = f
  o[10] = (far + near) / (near - far)
  o[11] = -1
  o[14] = (2 * far * near) / (near - far)
  return o
}

function translation(x: number, y: number, z: number): Mat4 {
  const o = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1])
  o[12] = x
  o[13] = y
  o[14] = z
  return o
}

function scaling(s: number): Mat4 {
  return new Float32Array([s, 0, 0, 0, 0, s, 0, 0, 0, 0, s, 0, 0, 0, 0, 1])
}

function rotationX(a: number): Mat4 {
  const c = Math.cos(a)
  const s = Math.sin(a)
  return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1])
}

function rotationY(a: number): Mat4 {
  const c = Math.cos(a)
  const s = Math.sin(a)
  return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1])
}

function rotationZ(a: number): Mat4 {
  const c = Math.cos(a)
  const s = Math.sin(a)
  return new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1])
}

/* ---------------------------------------------------------------- geometry */

function mulberry32(seed: number): () => number {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

interface CrystalMesh {
  /**
   * Interleaved per vertex: position (3), face normal (3), distance to the face outline (1),
   * centroid of the piece it belongs to (3), that fragment's star (3) and seed (1), and the
   * shard's own seed (1; 0 on the intact mesh).
   */
  data: Float32Array
  /** One entry per fragment: star (3), seed (1), crystal position (2). The star field. */
  stars: Float32Array
  faces: number
  triangles: number
}

const STRIDE = 15

/** Shards never get smaller than this (crystal-local units), nor split more than SHARD_DEPTH times. */
const SHARD_AREA = 0.0035
const SHARD_DEPTH = 4

type ShardVertex = [number, number, number, number]

/**
 * Breaks one face triangle into irregular slivers, like broken glass: the longest edge is cut
 * at a random point, again and again, until the pieces are small.
 */
function splitShards(
  a: ShardVertex,
  b: ShardVertex,
  c: ShardVertex,
  depth: number,
  rand: () => number,
  emit: (a: ShardVertex, b: ShardVertex, c: ShardVertex) => void,
): void {
  const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
  const ac = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]
  const area =
    Math.hypot(
      ab[1]! * ac[2]! - ab[2]! * ac[1]!,
      ab[2]! * ac[0]! - ab[0]! * ac[2]!,
      ab[0]! * ac[1]! - ab[1]! * ac[0]!,
    ) / 2
  if (depth === 0 || area < SHARD_AREA) {
    emit(a, b, c)
    return
  }
  const length = (u: ShardVertex, v: ShardVertex): number =>
    Math.hypot(u[0] - v[0], u[1] - v[1], u[2] - v[2])
  const lerp = (u: ShardVertex, v: ShardVertex, t: number): ShardVertex => [
    u[0] + (v[0] - u[0]) * t,
    u[1] + (v[1] - u[1]) * t,
    u[2] + (v[2] - u[2]) * t,
    u[3] + (v[3] - u[3]) * t,
  ]
  // Rotate the corners so the longest edge is a-b, then cut it.
  const edges = [length(a, b), length(b, c), length(c, a)]
  const longest = edges.indexOf(Math.max(...edges))
  const [x, y, z] = longest === 0 ? [a, b, c] : longest === 1 ? [b, c, a] : [c, a, b]
  const m = lerp(x, y, 0.28 + rand() * 0.44)
  splitShards(x, m, z, depth - 1, rand, emit)
  splitShards(m, y, z, depth - 1, rand, emit)
}

/**
 * A double-terminated crystal: an irregular prism with a pointed cap at each end. Every face
 * is planar and is emitted as a fan around its centroid, so the "edge" attribute is 0 on the
 * face outline and 1 at the centre. Each fan triangle is one fragment when the crystal
 * shatters, and is assigned the star it turns into.
 */
function addCrystal(
  out: number[],
  shards: number[],
  stars: number[],
  sides: number,
  seed: number,
  starRand: () => number,
  crystal: number,
): number {
  const rand = mulberry32(seed)
  const ring: [number, number][] = []
  for (let i = 0; i < sides; i++) {
    const angle = ((i + (rand() - 0.5) * 0.45) / sides) * Math.PI * 2
    const radius = 0.3 * (0.8 + rand() * 0.45)
    ring.push([Math.cos(angle) * radius, Math.sin(angle) * radius])
  }
  const top = 0.42 + rand() * 0.12
  const bottom = -0.5 - rand() * 0.1
  const apexTop: Vec3 = [(rand() - 0.5) * 0.14, 1, (rand() - 0.5) * 0.14]
  const apexBottom: Vec3 = [(rand() - 0.5) * 0.1, -0.86, (rand() - 0.5) * 0.1]
  const polygons: Vec3[][] = []
  for (let i = 0; i < sides; i++) {
    const a = ring[i]!
    const b = ring[(i + 1) % sides]!
    polygons.push([
      [a[0], bottom, a[1]],
      [b[0], bottom, b[1]],
      [b[0], top, b[1]],
      [a[0], top, a[1]],
    ])
    polygons.push([[a[0], top, a[1]], [b[0], top, b[1]], apexTop])
    polygons.push([[b[0], bottom, b[1]], [a[0], bottom, a[1]], apexBottom])
  }
  for (const points of polygons) {
    const c: Vec3 = [0, 0, 0]
    for (const point of points) {
      c[0] += point[0] / points.length
      c[1] += point[1] / points.length
      c[2] += point[2] / points.length
    }
    const p0 = points[0]!
    const p1 = points[1]!
    const p2 = points[2]!
    const u: Vec3 = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]]
    const v: Vec3 = [p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]]
    let n: Vec3 = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
    const len = Math.hypot(n[0], n[1], n[2]) || 1
    n = [n[0] / len, n[1] / len, n[2] / len]
    // Make the normal point away from the crystal (its centre is the origin) and wind the
    // fan counter-clockwise.
    const outward = n[0] * c[0] + n[1] * c[1] + n[2] * c[2]
    const ordered = outward < 0 ? [...points].reverse() : points
    if (outward < 0) n = [-n[0], -n[1], -n[2]]
    for (let i = 0; i < ordered.length; i++) {
      const p = ordered[i]!
      const q = ordered[(i + 1) % ordered.length]!
      const centroid: Vec3 = [
        (c[0] + p[0] + q[0]) / 3,
        (c[1] + p[1] + q[1]) / 3,
        (c[2] + p[2] + q[2]) / 3,
      ]
      // The star: a position on screen (-1..1 each way), a depth and a seed.
      // The star: an offset from where the crystal sits on screen, a random depth and a seed.
      // Fragments therefore sink away more or less in place instead of crossing the view.
      const scatter = (): number => (starRand() + starRand() + starRand() - 1.5) / 1.5
      const star = [scatter() * 0.3, scatter() * 0.36, starRand() ** 1.4 * STAR_DEPTH, starRand()]
      // The last two values are the crystal's place on screen, filled in by `layoutCrystals`.
      stars.push(...star, crystal, 0)
      for (const [vertex, edge] of [
        [c, 1],
        [p, 0],
        [q, 0],
      ] as const) {
        out.push(vertex[0], vertex[1], vertex[2], n[0], n[1], n[2], edge, ...centroid, ...star, 0)
      }
      // The same triangle as shards. They all belong to this fragment's star, so the star
      // field is unchanged; each shard has its own centre and seed for its own path.
      splitShards(
        [c[0], c[1], c[2], 1],
        [p[0], p[1], p[2], 0],
        [q[0], q[1], q[2], 0],
        SHARD_DEPTH,
        rand,
        (sa, sb, sc) => {
          const own = [0, 1, 2].map((k) => (sa[k]! + sb[k]! + sc[k]!) / 3)
          const shardSeed = rand()
          for (const vertex of [sa, sb, sc]) {
            shards.push(
              vertex[0],
              vertex[1],
              vertex[2],
              n[0],
              n[1],
              n[2],
              vertex[3],
              ...own,
              ...star,
              shardSeed,
            )
          }
        },
      )
    }
  }
  return polygons.length
}

interface Placement {
  /** Position as a fraction of the view's half width and half height (0, 0 is the centre). */
  /** Depth towards the viewer, in world units. */
  z: number
  /** Size relative to the wordmark's half height. */
  size: number
  tiltZ: number
  tiltX: number
  /** Radians per second around the crystal's own axis. */
  spin: number
  sides: number
}

/** Look and motion of every crystal; where each one sits depends on the screen (see below). */
function makePlacements(count: number): Placement[] {
  const rand = mulberry32(5)
  const placements: Placement[] = [
    { z: 0.3, size: 0.48, tiltZ: -0.18, tiltX: 0.1, spin: 0.2, sides: 6 },
  ]
  while (placements.length < count) {
    placements.push({
      z: -0.45 + rand() * 1.0,
      size: 0.22 + rand() ** 1.8 * 0.24,
      tiltZ: (rand() - 0.5) * 2.4,
      tiltX: (rand() - 0.5) * 1.2,
      spin: (0.16 + rand() * 0.2) * (rand() < 0.5 ? -1 : 1),
      sides: rand() < 0.5 ? 5 : 6,
    })
  }
  return placements
}

/** Upper bound on crystals; the layout decides how many of them a screen shows. */
const PLACEMENTS = makePlacements(40)

interface Layout {
  /** Position of every crystal as a fraction of the view's half width and half height. */
  homes: Float32Array
  visible: number
}

/**
 * Spreads the crystals over a jittered grid shaped like the screen, so every edge gets its
 * share whatever the aspect ratio. The first crystal sits in the middle, in the camera's
 * path; grid cells too close to it are left out. Crystals beyond the visible count still get
 * a place, because their stars are part of the star field.
 */
function layoutCrystals(aspect: number): Layout {
  const target = aspect < 0.8 ? 22 : 34
  const rows = Math.max(2, Math.round(Math.sqrt(target / aspect)))
  const cols = Math.max(2, Math.round(target / rows))
  const homes = new Float32Array(PLACEMENTS.length * 2)
  homes[1] = -0.02
  const rand = mulberry32(17)
  let next = 1
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const cu = -1 + ((col + 0.5) * 2) / cols
      const cv = -1 + ((row + 0.5) * 2) / rows
      if (Math.abs(cu) < 0.25 && Math.abs(cv) < 0.25) continue
      if (next >= PLACEMENTS.length) continue
      homes[next * 2] = (cu + ((rand() - 0.5) * 1.3) / cols) * 0.96
      homes[next * 2 + 1] = (cv + ((rand() - 0.5) * 1.3) / rows) * 0.94
      next++
    }
  }
  const visible = next
  for (; next < PLACEMENTS.length; next++) {
    homes[next * 2] = (rand() * 2 - 1) * 0.96
    homes[next * 2 + 1] = (rand() * 2 - 1) * 0.94
  }
  return { homes, visible }
}

interface CrystalRange {
  first: number
  count: number
}

function buildCrystals(): CrystalMesh & {
  ranges: CrystalRange[]
  shards: Float32Array
  shardRanges: CrystalRange[]
} {
  const out: number[] = []
  const shards: number[] = []
  const stars: number[] = []
  const ranges: CrystalRange[] = []
  const shardRanges: CrystalRange[] = []
  const starRand = mulberry32(99)
  let faces = 0
  PLACEMENTS.forEach((placement, index) => {
    const first = out.length / STRIDE
    const firstShard = shards.length / STRIDE
    faces += addCrystal(out, shards, stars, placement.sides, 11 + index * 13, starRand, index)
    ranges.push({ first, count: out.length / STRIDE - first })
    shardRanges.push({ first: firstShard, count: shards.length / STRIDE - firstShard })
  })
  const data = new Float32Array(out)
  return {
    data,
    stars: new Float32Array(stars),
    faces,
    triangles: data.length / STRIDE / 3,
    ranges,
    shards: new Float32Array(shards),
    shardRanges,
  }
}

/* ----------------------------------------------------------------- shaders */

const FULLSCREEN_VERT = `#version 300 es
uniform float uZ;
out vec2 vUv;
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  vUv = p;
  gl_Position = vec4(p * 2.0 - 1.0, uZ, 1.0);
}`

const BACKDROP_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uText;
uniform vec2 uRes;
uniform vec3 uBase;
uniform vec3 uInk;
uniform float uTextScale;
uniform float uTextAlpha;
out vec4 outColor;
void main() {
  vec2 p = (vUv * 2.0 - 1.0) * vec2(uRes.x / uRes.y, 1.0);
  vec2 tuv = (vUv - 0.5) / uTextScale + 0.5;
  float inside = step(0.0, tuv.x) * step(tuv.x, 1.0) * step(0.0, tuv.y) * step(tuv.y, 1.0);
  float ink = texture(uText, tuv).r * inside * uTextAlpha;
  // A faint pool of light behind the crystal gives the glass something to bend on black.
  float glow = exp(-dot(p, p) * 1.1) * 0.045;
  outColor = vec4(mix(uBase + glow, uInk, ink), 1.0);
}`

/** Where a star is in the world. Shared by the star field and by the fragments flying to it. */
const STAR_GLSL = `
uniform mat4 uLean;
uniform float uAspect;
uniform float uRest;
uniform float uWarp;
float starDepth(vec3 star) {
  return mod(star.z - uWarp, ${STAR_DEPTH}.0);
}
// Distance from the resting camera. While travelling the field slides towards the camera
// until stars pass it, then keeps wrapping around.
float starDistance(float depth) {
  return depth + 1.5 + uRest - min(uWarp, uRest + 1.5);
}
vec3 starWorld(vec3 star, float depth) {
  // Sideways position is fixed per star (chosen so the field covers the screen evenly at
  // rest); only the depth changes while travelling, which makes the stars stream outwards.
  float k = (uRest + star.z + 1.5) / uRest;
  vec3 p = vec3(
    star.x * ${VIEW_HALF} * uAspect * 1.3 * k,
    star.y * ${VIEW_HALF} * 1.3 * k,
    uRest - starDistance(depth)
  );
  // The lean turns the scene about its centre. Applied to deep stars, even a slight turn
  // would sweep the whole field to one side, so it only acts near the crystals and fades out
  // with depth; fragments still land exactly on their star because both use this function.
  vec3 leaned = (uLean * vec4(p, 1.0)).xyz;
  return mix(leaned, p, smoothstep(0.0, 2.5, -p.z));
}
// A star's place: its crystal's place on screen plus its own offset, at its own depth.
vec3 starOf(vec3 star, vec2 home) {
  return vec3((home + star.xy) / 1.3, star.z);
}
float hash(float n) {
  return fract(sin(n * 127.1) * 43758.5453);
}
uniform vec2 uOrigin;
// Progress of one fragment or star. The break spreads as a shockwave from where the hold
// happened: crystals further from that point start later.
float progress(float shatter, float seed, vec2 home) {
  float d = length((home - uOrigin) * vec2(uAspect, 1.0)) / (2.0 * length(vec2(uAspect, 1.0)));
  return clamp(shatter * 1.75 - d * 0.6 - seed * 0.15, 0.0, 1.0);
}`

const TEXT_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uText;
uniform vec3 uInk;
uniform float uTextScale;
uniform float uTextAlpha;
out vec4 outColor;
void main() {
  vec2 tuv = (vUv - 0.5) / uTextScale + 0.5;
  float inside = step(0.0, tuv.x) * step(tuv.x, 1.0) * step(0.0, tuv.y) * step(tuv.y, 1.0);
  outColor = vec4(uInk, texture(uText, tuv).r * inside * uTextAlpha);
}`

const STAR_VERT = `#version 300 es
layout(location = 0) in vec3 aStar;
layout(location = 1) in float aSeed;
layout(location = 2) in vec2 aHome;
uniform mat4 uVP;
uniform float uShatter;
uniform float uTrail;
uniform float uLine;
uniform float uPixel;
uniform float uTime;
uniform float uFade;
${STAR_GLSL}
out float vAlpha;
void main() {
  vec3 star = starOf(aStar, aHome);
  float depth = starDepth(star);
  // Streaks: the second vertex of a line sits where the star was a moment ago.
  float tail = uLine > 0.5 ? float(gl_VertexID & 1) : 0.0;
  vec3 w = starWorld(star, depth + tail * uTrail);
  gl_Position = uVP * vec4(w, 1.0);
  float size = 1.1 + 3.2 * pow(hash(aSeed * 91.0), 4.0);
  float twinkle = 0.72 + 0.28 * sin(uTime * (0.6 + hash(aSeed * 13.0) * 2.4) + aSeed * 40.0);
  // A star appears as its fragment arrives; it also fades at both ends of the field.
  float born = smoothstep(0.8, 1.0, progress(uShatter, aSeed, aHome));
  float dist = starDistance(depth);
  float range = smoothstep(${STAR_DEPTH}.0, ${STAR_DEPTH}.0 - 6.0, depth) * smoothstep(0.1, 2.0, dist);
  gl_PointSize = max(1.0, size * uPixel * (1.0 + 5.0 / (1.0 + dist)));
  vAlpha = born * range * twinkle * uFade * (0.55 + 0.45 * hash(aSeed * 7.0)) * (uLine > 0.5 ? (1.0 - tail) * 1.3 : 1.0);
}`

const STAR_FRAG = `#version 300 es
precision highp float;
in float vAlpha;
uniform float uLine;
out vec4 outColor;
void main() {
  float shape = 1.0;
  if (uLine < 0.5) {
    float d = length(gl_PointCoord - 0.5);
    shape = smoothstep(0.5, 0.0, d);
    shape = shape * shape + smoothstep(0.18, 0.0, d);
  }
  outColor = vec4(vec3(0.95, 0.97, 1.0) * vAlpha * shape * 1.35, 1.0);
}`

const CRYSTAL_VERT = `#version 300 es
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in float aEdge;
layout(location = 3) in vec3 aCentroid;
layout(location = 4) in vec3 aStar;
layout(location = 5) in float aSeed;
layout(location = 6) in float aShard;
uniform mat4 uVP;
uniform mat4 uModel;
uniform vec2 uHome;
uniform float uShatter;
${STAR_GLSL}
out vec3 vWorld;
out vec3 vNormal;
out float vEdge;
out float vAlpha;
out float vGlint;
out vec3 vBary;
out float vCrack;

vec3 rotate(vec3 v, vec3 axis, float angle) {
  return mix(dot(axis, v) * axis, v, cos(angle)) + cross(axis, v) * sin(angle);
}

void main() {
  vec3 world = (uModel * vec4(aPos, 1.0)).xyz;
  vec3 centre = (uModel * vec4(aCentroid, 1.0)).xyz;
  vec3 normal = mat3(uModel) * aNormal;

  // Shatter: hairline cracks flash across the faces, the crystal bursts into slivers, and
  // the slivers sink into depth towards their star, converging on it as they shrink to a
  // point. Each sliver keeps its own timing, spin and path. With uShatter at 0 all of this is
  // the identity.
  float t = clamp(progress(uShatter, aSeed, uHome) * 1.18 - aShard * 0.18, 0.0, 1.0);
  float h = aShard * 61.3 + aSeed * 7.0;
  float size = length(uModel[0].xyz);
  float crack = smoothstep(0.0, 0.04, t);
  float away = 1.0 - pow(1.0 - smoothstep(0.03, 0.26, t), 3.0);
  float sink = smoothstep(0.2, 1.0, t);
  vec3 axis = normalize(vec3(hash(h + 1.0), hash(h + 2.0), hash(h + 3.0)) - 0.5 + 0.001);
  float spin = t * (3.0 + 8.0 * hash(h + 4.0)) * (hash(h + 5.0) < 0.5 ? -1.0 : 1.0);
  // Slivers shrink a touch the moment the crack opens, so gaps appear between them.
  vec3 offset = rotate(world - centre, axis, spin) * (1.0 - 0.18 * crack) * (1.0 - smoothstep(0.5, 1.0, t));
  vec3 push = normalize(centre - uModel[3].xyz + (vec3(hash(h + 6.0), hash(h + 7.0), hash(h + 8.0)) - 0.5) * 1.1);
  vec3 burst = centre + push * (0.2 + 1.2 * hash(h + 9.0) * hash(h + 10.0)) * size * away;
  vec3 starAt = starOf(aStar, uHome);
  vec3 star = starWorld(starAt, starDepth(starAt));
  vec3 p = mix(burst, star, sink * sink) + offset;

  vWorld = p;
  vNormal = rotate(normal, axis, spin);
  vEdge = aEdge;
  vAlpha = 1.0 - smoothstep(0.84, 0.98, t);
  vGlint = smoothstep(0.35, 0.9, t);
  int corner = gl_VertexID % 3;
  vBary = vec3(corner == 0 ? 1.0 : 0.0, corner == 1 ? 1.0 : 0.0, corner == 2 ? 1.0 : 0.0);
  vCrack = crack * (1.0 - smoothstep(0.08, 0.32, t));
  gl_Position = uVP * vec4(p, 1.0);
}`

const CRYSTAL_FRAG = `#version 300 es
precision highp float;
in vec3 vWorld;
in vec3 vNormal;
in float vEdge;
in float vAlpha;
in float vGlint;
in vec3 vBary;
in float vCrack;
uniform sampler2D uScene;
uniform vec3 uCam;
uniform vec2 uRes;
uniform vec2 uPtr;
uniform float uTime;
uniform float uCharge;
uniform float uShatter;
uniform float uFade;
uniform float uInner;
uniform float uTravel;
out vec4 outColor;

// Monochrome studio: a soft sky, a key light steered by the pointer and a low fill.
float studio(vec3 d) {
  vec3 key = normalize(vec3(uPtr.x * 0.9, uPtr.y * 0.9 + 0.35, 0.75));
  vec3 fill = normalize(vec3(-0.75, -0.35, 0.55));
  float sky = 0.07 + 0.3 * smoothstep(-0.4, 1.0, d.y);
  float a = pow(max(dot(d, key), 0.0), 28.0) * 1.9;
  float b = pow(max(dot(d, fill), 0.0), 10.0) * 0.4;
  float strip = smoothstep(0.07, 0.0, abs(d.y - 0.55 - 0.1 * sin(uTime * 0.2))) * smoothstep(-0.2, 0.7, d.z) * 0.8;
  return sky + a + b + strip;
}

void main() {
  vec3 n = normalize(vNormal);
  vec3 v = normalize(vWorld - uCam);
  if (uInner > 0.5) n = -n;
  // Tumbling fragments show either side; always shade the side that faces the camera.
  if (uShatter > 0.0 && dot(n, v) > 0.0) n = -n;
  vec2 suv = gl_FragCoord.xy / uRes;
  vec3 plain = texture(uScene, suv).rgb;

  // Each facet shifts what is behind it by its own tilt. At rest the shift is small enough
  // to keep the wordmark readable; it grows as the camera moves in.
  float strength = (uInner > 0.5 ? -0.13 : 0.2) * (1.0 + uTravel * 3.5);
  vec2 bend = n.xy * strength * vec2(uRes.y / uRes.x, 1.0) * 0.5;
  float split = 0.018 * (1.0 + uTravel * 0.8);
  vec3 through = vec3(
    texture(uScene, suv - bend * (1.0 - split)).r,
    texture(uScene, suv - bend).g,
    texture(uScene, suv - bend * (1.0 + split)).b
  );

  float facing = max(dot(-v, n), 0.0);
  float fres = 0.05 + 0.95 * pow(1.0 - facing, 4.0);
  float light = studio(reflect(v, n));
  float line = 1.0 - smoothstep(0.0, fwidth(vEdge) * 1.6, vEdge);

  vec3 col;
  if (uInner > 0.5) {
    col = through * 0.94 + vec3(light) * (0.16 + 0.55 * uTravel) + vec3(line) * (0.07 + 0.3 * uTravel);
  } else {
    col = through * (0.95 - 0.35 * fres) + vec3(light) * (0.32 + 0.68 * fres) + vec3(line * 0.3) + 0.012;
  }
  // Charging: the body lifts slightly before it breaks; the trembling does the rest.
  col += uCharge * uCharge * 0.08;
  // Fragments turn into light as they sink away.
  col += vec3(0.95) * vGlint;
  // The cracks: bright seams along every sliver edge, just as the crystal gives way.
  float seam = min(vBary.x, min(vBary.y, vBary.z));
  col += vec3(1.0) * (1.0 - smoothstep(0.0, fwidth(seam) * 1.4, seam)) * vCrack * 1.4;

  outColor = vec4(mix(plain, col, uFade * vAlpha), 1.0);
}`

const BRIGHT_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uTex;
uniform sampler2D uBackdrop;
uniform vec2 uTexel;
out vec4 outColor;
vec3 added(vec2 uv) {
  return max(texture(uTex, uv).rgb - texture(uBackdrop, uv).rgb, 0.0);
}
void main() {
  // Only light the crystal adds blooms; the flat type keeps a clean edge.
  vec3 c = added(vUv + uTexel * vec2(-1.0, -1.0));
  c += added(vUv + uTexel * vec2(1.0, -1.0));
  c += added(vUv + uTexel * vec2(-1.0, 1.0));
  c += added(vUv + uTexel * vec2(1.0, 1.0));
  c *= 0.25;
  float luma = max(c.r, max(c.g, c.b));
  outColor = vec4(c * smoothstep(0.35, 0.9, luma), 1.0);
}`

const BLUR_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uTex;
uniform vec2 uDir;
out vec4 outColor;
void main() {
  vec3 c = texture(uTex, vUv).rgb * 0.227;
  c += (texture(uTex, vUv + uDir * 1.385).rgb + texture(uTex, vUv - uDir * 1.385).rgb) * 0.316;
  c += (texture(uTex, vUv + uDir * 3.231).rgb + texture(uTex, vUv - uDir * 3.231).rgb) * 0.07;
  outColor = vec4(c, 1.0);
}`

const FINAL_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uTex;
uniform sampler2D uBloom;
uniform float uFlare;
out vec4 outColor;
void main() {
  vec2 d = vUv - 0.5;
  vec3 c = texture(uTex, vUv).rgb;
  vec3 bloom = texture(uBloom, vUv).rgb;
  c += bloom * (0.45 + uFlare * 1.6);
  // The flare when the camera breaks the crystal surface: a lift that is strongest in the centre.
  c += vec3(0.9, 0.93, 1.0) * uFlare * 0.22 * exp(-dot(d, d) * 5.0);
  c *= 1.0 - dot(d, d) * 0.7;
  outColor = vec4(c, 1.0);
}`

class Program {
  readonly handle: WebGLProgram
  private readonly locations = new Map<string, WebGLUniformLocation | null>()

  constructor(
    private readonly gl: WebGL2RenderingContext,
    vertex: string,
    fragment: string,
  ) {
    const handle = gl.createProgram()
    if (!handle) throw new Error('program allocation failed')
    for (const [type, source] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ] as const) {
      const shader = gl.createShader(type)
      if (!shader) throw new Error('shader allocation failed')
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        throw new Error(gl.getShaderInfoLog(shader) ?? 'shader compile failed')
      }
      gl.attachShader(handle, shader)
    }
    gl.linkProgram(handle)
    if (!gl.getProgramParameter(handle, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(handle) ?? 'program link failed')
    }
    this.handle = handle
  }

  use(): this {
    this.gl.useProgram(this.handle)
    return this
  }

  private loc(name: string): WebGLUniformLocation | null {
    if (!this.locations.has(name)) {
      this.locations.set(name, this.gl.getUniformLocation(this.handle, name))
    }
    return this.locations.get(name) ?? null
  }

  f(name: string, ...v: number[]): this {
    const gl = this.gl
    const l = this.loc(name)
    if (v.length === 1) gl.uniform1f(l, v[0]!)
    else if (v.length === 2) gl.uniform2f(l, v[0]!, v[1]!)
    else gl.uniform3f(l, v[0]!, v[1]!, v[2]!)
    return this
  }

  i(name: string, v: number): this {
    this.gl.uniform1i(this.loc(name), v)
    return this
  }

  m(name: string, v: Mat4): this {
    this.gl.uniformMatrix4fv(this.loc(name), false, v)
    return this
  }
}

interface Target {
  fbo: WebGLFramebuffer | null
  tex: WebGLTexture | null
  w: number
  h: number
}

/* -------------------------------------------------------------------- boot */

const clamp01 = (x: number): number => Math.min(Math.max(x, 0), 1)
const smooth = (a: number, b: number, x: number): number => {
  const t = clamp01((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
const mix = (a: number, b: number, t: number): number => a + (b - a) * t

/** Seconds of holding it takes to shatter (or gather) the crystals. */
const CHARGE_TIME = 0.9
/** Seconds the shatter animation runs once triggered. */
const SHATTER_TIME = 1.9
/** The wordmark sits this far behind the crystals; fragments sinking past it are hidden by it. */
const TEXT_PLANE = -0.75

export async function bootHero(root: HTMLElement): Promise<void> {
  const track = root.querySelector<HTMLElement>('[data-hero-track]')
  const stage = root.querySelector<HTMLElement>('[data-hero-stage]')
  const canvas = root.querySelector<HTMLCanvasElement>('canvas')
  const lines =
    root.querySelector<HTMLElement>('[data-hero-lines]')?.dataset.heroLines?.split('|') ??
    DEFAULT_LINES
  if (!track || !stage || !canvas) return
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false })
  if (!gl) return

  const coarse = matchMedia('(pointer: coarse)').matches
  await document.fonts.load(`${FONT_WEIGHT} 100px ${FONT_FAMILY}`, lines.join(''))
  const cluster = buildCrystals()

  const backdropProgram = new Program(gl, FULLSCREEN_VERT, BACKDROP_FRAG)
  const textProgram = new Program(gl, FULLSCREEN_VERT, TEXT_FRAG)
  const starProgram = new Program(gl, STAR_VERT, STAR_FRAG)
  const crystalProgram = new Program(gl, CRYSTAL_VERT, CRYSTAL_FRAG)
  const brightProgram = new Program(gl, FULLSCREEN_VERT, BRIGHT_FRAG)
  const blurProgram = new Program(gl, FULLSCREEN_VERT, BLUR_FRAG)
  const finalProgram = new Program(gl, FULLSCREEN_VERT, FINAL_FRAG)

  const emptyVao = gl.createVertexArray()
  const crystalVao = gl.createVertexArray()
  gl.bindVertexArray(crystalVao)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, cluster.data, gl.STATIC_DRAW)
  const layout: [number, number][] = [
    [3, 0],
    [3, 3],
    [1, 6],
    [3, 7],
    [3, 10],
    [1, 13],
    [1, 14],
  ]
  const crystalLayout = (): void =>
    layout.forEach(([size, offset], location) => {
      gl.enableVertexAttribArray(location)
      gl.vertexAttribPointer(location, size, gl.FLOAT, false, STRIDE * 4, offset * 4)
    })
  crystalLayout()
  // The same crystals cut into slivers; drawn instead of the intact mesh once they break.
  const shardVao = gl.createVertexArray()
  gl.bindVertexArray(shardVao)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, cluster.shards, gl.STATIC_DRAW)
  crystalLayout()

  // Stars: once as points, once doubled up as line segments for the streaks.
  const STAR_STRIDE = 6
  const starCount = cluster.stars.length / STAR_STRIDE
  const starVao = gl.createVertexArray()
  gl.bindVertexArray(starVao)
  const starBuffer = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, starBuffer)
  gl.bufferData(gl.ARRAY_BUFFER, cluster.stars, gl.DYNAMIC_DRAW)
  const starLayout = (): void => {
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, STAR_STRIDE * 4, 0)
    gl.enableVertexAttribArray(1)
    gl.vertexAttribPointer(1, 1, gl.FLOAT, false, STAR_STRIDE * 4, 12)
    gl.enableVertexAttribArray(2)
    gl.vertexAttribPointer(2, 2, gl.FLOAT, false, STAR_STRIDE * 4, 16)
  }
  starLayout()
  const streaks = new Float32Array(cluster.stars.length * 2)
  const streakVao = gl.createVertexArray()
  gl.bindVertexArray(streakVao)
  const streakBuffer = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, streakBuffer)
  gl.bufferData(gl.ARRAY_BUFFER, streaks, gl.DYNAMIC_DRAW)
  starLayout()
  // Each star record ends with the index of its crystal; keep it before overwriting the slot.
  const starCrystal = Array.from(
    { length: starCount },
    (_, i) => cluster.stars[i * STAR_STRIDE + 4]!,
  )
  let field = layoutCrystals(1)
  let layoutAspect = 0
  /** Places the crystals for this screen shape and moves every star along with its crystal. */
  const applyLayout = (aspect: number): void => {
    if (Math.abs(aspect - layoutAspect) < 0.02) return
    layoutAspect = aspect
    field = layoutCrystals(aspect)
    for (let i = 0; i < starCount; i++) {
      const crystal = starCrystal[i]!
      cluster.stars[i * STAR_STRIDE + 4] = field.homes[crystal * 2]!
      cluster.stars[i * STAR_STRIDE + 5] = field.homes[crystal * 2 + 1]!
      const star = cluster.stars.subarray(i * STAR_STRIDE, (i + 1) * STAR_STRIDE)
      streaks.set(star, i * STAR_STRIDE * 2)
      streaks.set(star, i * STAR_STRIDE * 2 + STAR_STRIDE)
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, starBuffer)
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, cluster.stars)
    gl.bindBuffer(gl.ARRAY_BUFFER, streakBuffer)
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, streaks)
  }

  const linear = (): void => {
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  }

  // Render targets: a multisampled buffer everything is drawn into, plus the textures it is
  // resolved to between passes (backdrop, backdrop + inner faces, full scene) and for bloom.
  const samples = Math.min(4, gl.getParameter(gl.MAX_SAMPLES) as number)
  const msaa = gl.createFramebuffer()
  const msaaColor = gl.createRenderbuffer()
  const msaaDepth = gl.createRenderbuffer()
  const makeTarget = (): Target => ({
    fbo: gl.createFramebuffer(),
    tex: gl.createTexture(),
    w: 1,
    h: 1,
  })
  const backdrop = makeTarget()
  const inner = makeTarget()
  const scene = makeTarget()
  const bloomA = makeTarget()
  const bloomB = makeTarget()
  const sizeTarget = (target: Target, w: number, h: number): void => {
    target.w = w
    target.h = h
    gl.bindTexture(gl.TEXTURE_2D, target.tex)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
    linear()
    gl.bindFramebuffer(gl.FRAMEBUFFER, target.fbo)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, target.tex, 0)
  }

  // The wordmark, drawn once per size at device resolution so it stays as sharp as HTML text.
  const textTexture = gl.createTexture()
  const textCanvas = document.createElement('canvas')
  // Half height of the wordmark in world units; crystal sizes are relative to it.
  let textHalfHeight = 0.5
  const drawText = (w: number, h: number): void => {
    textCanvas.width = w
    textCanvas.height = h
    const ctx = textCanvas.getContext('2d')
    if (!ctx) return
    // Fit the widest line to a share of the width: most of it on a phone held upright, about
    // two thirds on wider screens. The height cap keeps short, wide windows in check.
    const probe = 100
    ctx.font = `${FONT_WEIGHT} ${probe}px ${FONT_FAMILY}`
    if ('letterSpacing' in ctx) ctx.letterSpacing = `${-0.035 * probe}px`
    const em = Math.max(...lines.map((line) => ctx.measureText(line).width)) / probe
    const share = w / h < 0.8 ? 0.88 : 0.66
    const size = Math.min((share * w) / em, 0.27 * h)
    ctx.fillStyle = '#000'
    ctx.fillRect(0, 0, w, h)
    ctx.font = `${FONT_WEIGHT} ${size}px ${FONT_FAMILY}`
    if ('letterSpacing' in ctx) ctx.letterSpacing = `${-0.035 * size}px`
    ctx.textAlign = 'center'
    ctx.fillStyle = '#fff'
    const cap = ctx.measureText('B').actualBoundingBoxAscent
    const pitch = size * 0.92
    const first = h / 2 - pitch / 2 + cap / 2
    lines.forEach((line, index) => ctx.fillText(line, w / 2, first + index * pitch))
    textHalfHeight = ((pitch + cap) / 2) * ((2 * VIEW_HALF) / h)
    gl.bindTexture(gl.TEXTURE_2D, textTexture)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, textCanvas)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
    linear()
  }

  const holdButton = root.querySelector<HTMLButtonElement>('[data-hero-hold]')
  const holdLabel = root.querySelector<HTMLElement>('[data-hero-hold-label]')

  const pointer = { x: 0, y: 0, tx: 0, ty: 0 }
  let holding = false
  /** A completed hold must be released before the next one can start charging. */
  let armed = true
  let charge = 0
  /** 0 = crystals, 1 = stars. `shatter` follows `shattered` over SHATTER_TIME. */
  let shattered = 0
  let shatter = 0
  /** Whether the page is scrolled to the top, where holding is allowed. */
  let atTop = true
  /** Where the last hold happened, in view fractions; the break spreads from there. */
  const origin = { x: 0, y: 0 }
  // Development aid: `?shatter=0.4` freezes the animation at that point for inspection.
  const frozen = import.meta.env.DEV
    ? new URLSearchParams(window.location.search).get('shatter')
    : null
  let visible = true
  let width = 2
  let height = 2
  let pixelRatio = 1
  let last = performance.now()
  let raf = 0
  /**
   * Star travel follows the scroll position through a spring rather than directly: a wheel
   * notch moves the page ~100px at once, which would make the stars jump. `NaN` until the
   * first frame, which starts it where the page already is.
   */
  let warp = Number.NaN
  /** Streak length, from how fast the stars are moving. */
  let trail = 0
  /** Whether `hero:complete` has been announced. */
  let completed = false

  const toggle = (fromPointer: boolean): void => {
    origin.x = fromPointer ? press.x : 0
    origin.y = fromPointer ? press.y : 0
    shattered = shattered ? 0 : 1
    root.classList.toggle('is-shattered', shattered === 1)
    root.dispatchEvent(
      new CustomEvent(shattered ? 'hero:shatter' : 'hero:gather', {
        detail: { method: fromPointer ? 'hold' : 'keyboard' },
      }),
    )
    holdButton?.setAttribute('aria-pressed', String(shattered === 1))
    if (holdLabel) {
      holdLabel.textContent =
        (shattered ? holdLabel.dataset.gather : holdLabel.dataset.shatter) ?? ''
    }
  }

  const resize = (): void => {
    // Pixel budget: large high-density screens (a 2x desktop is 5-8 million pixels) would
    // draw every pass at full size and drop to 20-35 fps; capping the total keeps them at
    // 60. Never below 1x, so the type stays crisp.
    const cssPixels = Math.max(1, stage.clientWidth * stage.clientHeight)
    pixelRatio = Math.max(
      1,
      Math.min(window.devicePixelRatio || 1, coarse ? 1.5 : 2, Math.sqrt(MAX_PIXELS / cssPixels)),
    )
    width = Math.max(2, Math.round(stage.clientWidth * pixelRatio))
    height = Math.max(2, Math.round(stage.clientHeight * pixelRatio))
    canvas.width = width
    canvas.height = height
    gl.bindRenderbuffer(gl.RENDERBUFFER, msaaColor)
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.RGBA8, width, height)
    gl.bindRenderbuffer(gl.RENDERBUFFER, msaaDepth)
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.DEPTH_COMPONENT24, width, height)
    gl.bindFramebuffer(gl.FRAMEBUFFER, msaa)
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, msaaColor)
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, msaaDepth)
    sizeTarget(backdrop, width, height)
    sizeTarget(inner, width, height)
    sizeTarget(scene, width, height)
    sizeTarget(bloomA, Math.max(2, width >> 2), Math.max(2, height >> 2))
    sizeTarget(bloomB, Math.max(2, width >> 2), Math.max(2, height >> 2))
    drawText(width, height)
  }
  new ResizeObserver(resize).observe(stage)
  resize()

  /** Where the current press is, in view fractions; the break spreads from there. */
  const press = { x: 0, y: 0 }
  const trackPointer = (event: PointerEvent): void => {
    const rect = stage.getBoundingClientRect()
    press.x = ((event.clientX - rect.left) / rect.width) * 2 - 1
    press.y = -(((event.clientY - rect.top) / rect.height) * 2 - 1)
    // Only a hovering mouse steers the lean. A finger has no hover: it would leave the field
    // tilted towards wherever it last touched, and scrolling would leave it stuck mid-tilt.
    if (event.pointerType === 'mouse') {
      pointer.tx = press.x
      pointer.ty = press.y
    }
  }
  stage.addEventListener('pointermove', trackPointer)
  // A long press must charge the crystals, not open the phone's context menu.
  stage.addEventListener('contextmenu', (event) => event.preventDefault())
  stage.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return
    if ((event.target as HTMLElement).closest('a, button')) return
    trackPointer(event)
    holding = true
  })
  const release = (): void => {
    holding = false
    armed = true
  }
  window.addEventListener('pointerup', release)
  window.addEventListener('pointercancel', release)
  window.addEventListener('blur', release)
  // Keyboard and switch users get the same effect without having to hold.
  holdButton?.addEventListener('click', () => {
    if (shatter === shattered && atTop) toggle(false)
  })

  new IntersectionObserver((entries) => {
    visible = entries.some((entry) => entry.isIntersecting)
    if (visible && !raf) raf = requestAnimationFrame(frame)
  }).observe(stage)
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && visible && !raf) raf = requestAnimationFrame(frame)
  })

  const fullscreen = (): void => {
    gl.bindVertexArray(emptyVao)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
  /** Copies what has been drawn so far into a texture and keeps drawing into the same buffer. */
  const resolveTo = (target: Target): void => {
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, msaa)
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, target.fbo)
    gl.blitFramebuffer(0, 0, width, height, 0, 0, width, height, gl.COLOR_BUFFER_BIT, gl.NEAREST)
    gl.bindFramebuffer(gl.FRAMEBUFFER, msaa)
  }

  function frame(now: number): void {
    raf = 0
    if (!visible || document.hidden) return
    const dt = Math.min((now - last) / 1000, 0.05)
    last = now

    const scrollable = track!.offsetHeight - stage!.offsetHeight
    const scroll = scrollable > 0 ? clamp01(-track!.getBoundingClientRect().top / scrollable) : 0
    pointer.x += (pointer.tx - pointer.x) * Math.min(1, dt * 4)
    pointer.y += (pointer.ty - pointer.y) * Math.min(1, dt * 4)

    // Holding charges up; a full charge flips between crystals and stars. Nothing charges
    // while a break or a gather is still playing out.
    // Only from the top of the page: once the scroll transition has started, holding is part
    // of scrolling, not a request to break the crystals.
    atTop = scroll < 0.01
    const settled = shatter === shattered && atTop
    if (holding && armed && settled) {
      charge = Math.min(1, charge + dt / CHARGE_TIME)
      if (charge >= 1) {
        armed = false
        toggle(true)
      }
    } else {
      charge = Math.max(0, charge - dt * 2.5)
    }
    const step = dt / SHATTER_TIME
    shatter = shattered ? Math.min(1, shatter + step) : Math.max(0, shatter - step)
    if (frozen !== null) shatter = clamp01(Number(frozen))
    /** How much of the scroll behaviour is the star version rather than the crystal one. */
    const space = smooth(0, 1, shatter)

    const aspect = width / height
    const time = now / 1000
    const rest = VIEW_HALF / Math.tan(FOV / 2)
    const travel = smooth(0.04, 0.86, scroll)
    // Crystals: the camera flies through the field and through the crystal in the middle.
    // Stars: the camera stays put and the star field rushes past instead.
    const camZ = mix(rest * (1 - travel) - 0.6 * travel, rest, space)
    const fade = 1 - smooth(0.8, 0.95, scroll)
    const middle = PLACEMENTS[0]!
    const flare = Math.exp(-(((camZ - middle.z - 0.12) / 0.3) ** 2)) * fade * (1 - space)
    // Stars: the field travels with the scroll position, eased so that stepped scrolling
    // (mouse wheels, keyboard) still streams smoothly; streaks grow with the speed.
    const warpTarget = space * travel * travel * WARP_DEPTH
    const previousWarp = Number.isNaN(warp) ? warpTarget : warp
    warp = previousWarp + (warpTarget - previousWarp) * (1 - Math.exp(-dt * WARP_EASE))
    const speed = dt > 0 ? Math.abs(warp - previousWarp) / dt : 0
    trail += (Math.min(MAX_TRAIL, speed * TRAIL_PER_SPEED) - trail) * (1 - Math.exp(-dt * 10))
    const ptrX = pointer.x * aspect
    const ptrY = pointer.y

    const vp = mul(perspective(FOV, aspect, 0.02, 80), translation(0, 0, -camZ))
    const lean = mul(
      rotationX(-pointer.y * 0.16 + Math.sin(time * 0.21) * 0.025),
      rotationY(pointer.x * 0.26 + Math.sin(time * 0.17) * 0.04),
    )
    // Charging makes every crystal tremble harder and harder.
    const tremble = charge * charge * 0.035 * (1 - shatter)
    // Crystals follow the size of the type, but never shrink to specks on narrow screens.
    const crystalScale = Math.max(textHalfHeight, 0.4)
    applyLayout(aspect)
    const visibleCrystals = field.visible
    const models = PLACEMENTS.map((placement, index) => {
      const bob = Math.sin(time * 0.5 + index * 1.7) * 0.02 * (1 - travel)
      return mul(
        lean,
        mul(
          translation(
            field.homes[index * 2]! * VIEW_HALF * aspect +
              Math.sin(time * 71 + index * 3.1) * tremble,
            field.homes[index * 2 + 1]! * VIEW_HALF +
              bob +
              Math.sin(time * 83 + index * 5.3) * tremble,
            placement.z,
          ),
          mul(
            rotationZ(placement.tiltZ),
            mul(
              rotationX(placement.tiltX),
              mul(
                rotationY(time * placement.spin + index * 2.1 + pointer.x * 0.5),
                scaling(placement.size * crystalScale),
              ),
            ),
          ),
        ),
      )
    })
    const drawCrystals = (ranges: CrystalRange[]): void => {
      // The placements are spread progressively, so any prefix of them covers the view
      // evenly; narrow screens simply use fewer.
      ranges.slice(0, visibleCrystals).forEach((range, index) => {
        crystalProgram
          .m('uModel', models[index]!)
          .f('uHome', field.homes[index * 2]!, field.homes[index * 2 + 1]!)
        gl!.drawArrays(gl!.TRIANGLES, range.first, range.count)
      })
    }
    const starUniforms = (program: Program): Program =>
      program
        .m('uVP', vp)
        .m('uLean', lean)
        .f('uAspect', aspect)
        .f('uRest', rest)
        .f('uWarp', warp)
        .f('uShatter', shatter)
        .f('uOrigin', origin.x, origin.y)

    const drawWordmark = (z: number): void => {
      gl!.activeTexture(gl!.TEXTURE0)
      gl!.bindTexture(gl!.TEXTURE_2D, textTexture)
      gl!.blendFunc(gl!.SRC_ALPHA, gl!.ONE_MINUS_SRC_ALPHA)
      textProgram
        .use()
        .i('uText', 0)
        .f('uZ', z)
        .f('uInk', INK[0], INK[1], INK[2])
        // Crystals: the type swells a little and dissolves late. Stars: it rushes past early.
        .f('uTextScale', mix(1 + travel * 0.6, 1 + travel * travel * 9, space))
        .f('uTextAlpha', 1 - mix(smooth(0.4, 0.82, scroll), smooth(0.18, 0.5, scroll), space))
      fullscreen()
    }

    // --- Backdrop: background, stars, then the flat wordmark in front of them ---
    gl!.bindFramebuffer(gl!.FRAMEBUFFER, msaa)
    gl!.viewport(0, 0, width, height)
    gl!.disable(gl!.BLEND)
    gl!.disable(gl!.DEPTH_TEST)
    gl!.disable(gl!.CULL_FACE)
    gl!.activeTexture(gl!.TEXTURE0)
    gl!.bindTexture(gl!.TEXTURE_2D, textTexture)
    backdropProgram
      .use()
      .i('uText', 0)
      .f('uRes', width, height)
      .f('uBase', BACKGROUND[0], BACKGROUND[1], BACKGROUND[2])
      .f('uInk', INK[0], INK[1], INK[2])
      .f('uTextScale', 1)
      .f('uTextAlpha', 0)
    fullscreen()

    gl!.enable(gl!.BLEND)
    if (shatter > 0.001) {
      gl!.blendFunc(gl!.ONE, gl!.ONE)
      starUniforms(starProgram.use())
        .f('uTime', time)
        .f('uPixel', pixelRatio)
        .f('uTrail', trail)
        .f('uFade', 1 - smooth(0.86, 1, scroll))
        .f('uLine', 0)
      gl!.bindVertexArray(starVao)
      gl!.drawArrays(gl!.POINTS, 0, starCount)
      if (trail > 0.01) {
        starProgram.f('uLine', 1)
        gl!.bindVertexArray(streakVao)
        gl!.drawArrays(gl!.LINES, 0, starCount * 2)
      }
    }
    gl!.blendFunc(gl!.SRC_ALPHA, gl!.ONE_MINUS_SRC_ALPHA)
    drawWordmark(0)
    gl!.disable(gl!.BLEND)
    resolveTo(backdrop)

    // --- Crystals: inner faces first, then the outer faces refract that result ---
    if (fade > 0.001 && shatter < 0.999) {
      gl!.enable(gl!.DEPTH_TEST)
      starUniforms(crystalProgram.use())
        .i('uScene', 0)
        .f('uCam', 0, 0, camZ)
        .f('uRes', width, height)
        .f('uPtr', ptrX, ptrY)
        .f('uTime', time)
        .f('uCharge', charge * (1 - shatter))
        .f('uFade', fade)
        .f('uTravel', travel * (1 - space))

      // Flying fragments tumble, so face culling only applies while the crystals are whole.
      const whole = shatter <= 0
      gl!.bindVertexArray(whole ? crystalVao : shardVao)
      if (whole) {
        gl!.enable(gl!.CULL_FACE)
        gl!.clear(gl!.DEPTH_BUFFER_BIT)
        gl!.cullFace(gl!.FRONT)
        gl!.bindTexture(gl!.TEXTURE_2D, backdrop.tex)
        crystalProgram.f('uInner', 1)
        drawCrystals(cluster.ranges)
        resolveTo(inner)
        gl!.cullFace(gl!.BACK)
      }
      gl!.clear(gl!.DEPTH_BUFFER_BIT)
      gl!.bindTexture(gl!.TEXTURE_2D, whole ? inner.tex : backdrop.tex)
      crystalProgram.f('uInner', 0)
      drawCrystals(whole ? cluster.ranges : cluster.shardRanges)
      gl!.disable(gl!.CULL_FACE)
      if (!whole) {
        // Draw the wordmark again at its own depth: fragments that have sunk behind it are
        // covered, the ones still in front stay visible.
        const clipZ = vp[10]! * TEXT_PLANE + vp[14]!
        const clipW = vp[11]! * TEXT_PLANE + vp[15]!
        gl!.enable(gl!.BLEND)
        gl!.depthMask(false)
        drawWordmark(clipZ / clipW)
        gl!.depthMask(true)
        gl!.disable(gl!.BLEND)
      }
      gl!.disable(gl!.DEPTH_TEST)
    }
    resolveTo(scene)

    // --- Bloom and composite ---
    gl!.bindFramebuffer(gl!.FRAMEBUFFER, bloomA.fbo)
    gl!.viewport(0, 0, bloomA.w, bloomA.h)
    gl!.bindTexture(gl!.TEXTURE_2D, scene.tex)
    gl!.activeTexture(gl!.TEXTURE1)
    gl!.bindTexture(gl!.TEXTURE_2D, backdrop.tex)
    gl!.activeTexture(gl!.TEXTURE0)
    brightProgram
      .use()
      .i('uTex', 0)
      .i('uBackdrop', 1)
      .f('uTexel', 1 / width, 1 / height)
    fullscreen()
    blurProgram.use().i('uTex', 0)
    for (const spread of [1, 2.2]) {
      gl!.bindFramebuffer(gl!.FRAMEBUFFER, bloomB.fbo)
      gl!.bindTexture(gl!.TEXTURE_2D, bloomA.tex)
      blurProgram.f('uDir', spread / bloomA.w, 0)
      fullscreen()
      gl!.bindFramebuffer(gl!.FRAMEBUFFER, bloomA.fbo)
      gl!.bindTexture(gl!.TEXTURE_2D, bloomB.tex)
      blurProgram.f('uDir', 0, spread / bloomA.h)
      fullscreen()
    }
    gl!.bindFramebuffer(gl!.FRAMEBUFFER, null)
    gl!.viewport(0, 0, width, height)
    gl!.bindTexture(gl!.TEXTURE_2D, scene.tex)
    gl!.activeTexture(gl!.TEXTURE1)
    gl!.bindTexture(gl!.TEXTURE_2D, bloomA.tex)
    // The break itself flares too: strongest in the first moments of the shatter.
    const burst = Math.sin(Math.PI * clamp01(shatter * 3)) * (shattered ? 1 : 0.4)
    finalProgram
      .use()
      .i('uTex', 0)
      .i('uBloom', 1)
      .f('uFlare', Math.max(flare, burst * 0.7))
    fullscreen()
    gl!.activeTexture(gl!.TEXTURE0)

    root.style.setProperty('--hero-scroll', scroll.toFixed(4))
    root.style.setProperty('--hero-hold', charge.toFixed(4))
    root.style.setProperty('--hero-shatter', shatter.toFixed(4))
    const enter = smooth(0.72, 0.96, scroll)
    root.style.setProperty('--hero-enter', enter.toFixed(4))
    if (!completed && enter > 0.99) {
      completed = true
      root.dispatchEvent(new CustomEvent('hero:complete'))
    }
    raf = requestAnimationFrame(frame)
  }

  root.classList.add('is-live')
  raf = requestAnimationFrame(frame)
}
