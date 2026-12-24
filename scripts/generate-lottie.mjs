/**
 * Generates the small, self-contained Lottie animations used by the app.
 * Run with: node scripts/generate-lottie.mjs
 *
 * Outputs:
 *   assets/lottie/confetti.json  - falling travel-coloured confetti burst
 *   assets/lottie/loading.json   - compact ring spinner
 *   assets/lottie/travel.json    - bobbing location pin with pulse ring
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(rootDir, 'assets', 'lottie');
fs.mkdirSync(outDir, { recursive: true });

const VERSION = '5.7.4';

const EASE = {
  linear: { out: { x: 0.167, y: 0.167 }, in: { x: 0.833, y: 0.833 } },
  inOut: { out: { x: 0.42, y: 0 }, in: { x: 0.58, y: 1 } },
  out: { out: { x: 0.16, y: 1 }, in: { x: 0.3, y: 1 } },
};

const kColor = (hex) => {
  const value = parseInt(hex.replace('#', ''), 16);
  return [
    Number((((value >> 16) & 255) / 255).toFixed(4)),
    Number((((value >> 8) & 255) / 255).toFixed(4)),
    Number(((value & 255) / 255).toFixed(4)),
    1,
  ];
};

const st = (value, ix, l) => {
  const prop = { a: 0, k: value, ix };
  if (l) prop.l = l;
  return prop;
};

function scalarKeyframes(frames, ix) {
  return {
    a: 1,
    ix,
    k: frames.map((frame, index) => {
      const key = { t: frame.t, s: [frame.s] };
      if (index < frames.length - 1) {
        const ease = EASE[frame.ease ?? 'linear'];
        key.i = { x: [ease.in.x], y: [ease.in.y] };
        key.o = { x: [ease.out.x], y: [ease.out.y] };
      }
      return key;
    }),
  };
}

function vectorKeyframes(frames, ix) {
  const dims = frames[0].s.length;
  return {
    a: 1,
    ix,
    k: frames.map((frame, index) => {
      const key = { t: frame.t, s: frame.s };
      if (index < frames.length - 1) {
        const ease = EASE[frame.ease ?? 'linear'];
        key.i = { x: Array(dims).fill(ease.in.x), y: Array(dims).fill(ease.in.y) };
        key.o = { x: Array(dims).fill(ease.out.x), y: Array(dims).fill(ease.out.y) };
      }
      return key;
    }),
  };
}

function positionKeyframes(frames, ix = 2) {
  return {
    a: 1,
    ix,
    l: 2,
    k: frames.map((frame, index) => {
      const key = { t: frame.t, s: [frame.x, frame.y, 0] };
      if (index < frames.length - 1) {
        const ease = EASE[frame.ease ?? 'linear'];
        key.i = { x: ease.in.x, y: ease.in.y };
        key.o = { x: ease.out.x, y: ease.out.y };
        key.to = [0, 0, 0];
        key.ti = [0, 0, 0];
      }
      return key;
    }),
  };
}

function layerKs({ o, r, p, a, s } = {}) {
  return {
    o: o ?? st(100, 11),
    r: r ?? st(0, 10),
    p: p ?? st([0, 0, 0], 2, 2),
    a: a ?? st([0, 0, 0], 1, 2),
    s: s ?? st([100, 100, 100], 6, 2),
  };
}

function shapeTransform() {
  return {
    ty: 'tr',
    p: st([0, 0], 2),
    a: st([0, 0], 1),
    s: st([100, 100], 3),
    r: st(0, 6),
    o: st(100, 7),
    sk: st(0, 4),
    sa: st(0, 5),
    nm: 'Transform',
  };
}

function group(nm, items, ix = 1) {
  return {
    ty: 'gr',
    it: [...items, shapeTransform()],
    nm,
    np: items.length,
    cix: 2,
    bm: 0,
    ix,
    hd: false,
  };
}

function rectPath(width, height, radius, pos = [0, 0]) {
  return {
    ty: 'rc',
    d: 1,
    s: st([width, height], 2),
    p: st(pos, 3),
    r: st(radius, 4),
    nm: 'Rectangle Path',
    hd: false,
  };
}

function ellipsePath(width, height, pos = [0, 0]) {
  return {
    ty: 'el',
    d: 1,
    s: st([width, height], 2),
    p: st(pos, 3),
    nm: 'Ellipse Path',
    hd: false,
  };
}

function fillShape(hex, opacity = 100) {
  return {
    ty: 'fl',
    c: st(kColor(hex), 4),
    o: st(opacity, 5),
    r: 1,
    bm: 0,
    nm: 'Fill',
    hd: false,
  };
}

function strokeShape(hex, width, opacity = 100) {
  return {
    ty: 'st',
    c: st(kColor(hex), 3),
    o: st(opacity, 4),
    w: st(width, 5),
    lc: 2,
    lj: 2,
    ml: 4,
    bm: 0,
    nm: 'Stroke',
    hd: false,
  };
}

function trimShape(start, end, offset = 0) {
  return {
    ty: 'tm',
    s: st(start, 1),
    e: st(end, 2),
    o: st(offset, 3),
    m: 1,
    ix: 4,
    nm: 'Trim Paths',
    hd: false,
  };
}

function shapeLayer({ ind, nm, ks, shapes, ip = 0, op, st: start = 0 }) {
  return {
    ddd: 0,
    ind,
    ty: 4,
    nm,
    sr: 1,
    ks,
    ao: 0,
    shapes,
    ip,
    op,
    st: start,
    bm: 0,
  };
}

function composition({ nm, w, h, op, fr = 60, layers }) {
  return {
    v: VERSION,
    fr,
    ip: 0,
    op,
    w,
    h,
    nm,
    ddd: 0,
    assets: [],
    layers,
  };
}

/* --------------------------------------------------------------------------
 * loading.json - rotating arc spinner (60 frames = 1s loop)
 * ------------------------------------------------------------------------ */
function buildLoading() {
  const size = 120;
  const frames = 60;
  const shapes = [
    group(
      'Track',
      [ellipsePath(72, 72), strokeShape('#FFFFFF', 9, 22)],
      1,
    ),
    group(
      'Arc',
      [ellipsePath(72, 72), trimShape(0, 27, 0), strokeShape('#FFFFFF', 9, 100)],
      2,
    ),
  ];

  const layer = shapeLayer({
    ind: 1,
    nm: 'Spinner',
    op: frames,
    ks: layerKs({
      p: st([size / 2, size / 2, 0], 2, 2),
      r: scalarKeyframes(
        [
          { t: 0, s: 0, ease: 'linear' },
          { t: frames, s: 360 },
        ],
        10,
      ),
    }),
    shapes,
  });

  return composition({ nm: 'loading', w: size, h: size, op: frames, layers: [layer] });
}

/* --------------------------------------------------------------------------
 * travel.json - bobbing map pin + pulsing ground ring (90 frames = 1.5s loop)
 * ------------------------------------------------------------------------ */
function buildTravel() {
  const size = 160;
  const frames = 90;

  const pulseOne = shapeLayer({
    ind: 1,
    nm: 'Pulse 1',
    op: frames,
    ks: layerKs({
      p: st([80, 132, 0], 2, 2),
      o: scalarKeyframes(
        [
          { t: 0, s: 0, ease: 'out' },
          { t: 10, s: 45, ease: 'inOut' },
          { t: 64, s: 0, ease: 'linear' },
          { t: frames, s: 0 },
        ],
        11,
      ),
      s: vectorKeyframes(
        [
          { t: 0, s: [55, 55, 100], ease: 'out' },
          { t: 72, s: [155, 155, 100], ease: 'linear' },
          { t: frames, s: [155, 155, 100] },
        ],
        6,
      ),
    }),
    shapes: [group('Ring', [ellipsePath(52, 14), fillShape('#14B8A6')], 1)],
  });

  const pulseTwo = shapeLayer({
    ind: 2,
    nm: 'Pulse 2',
    op: frames,
    ks: layerKs({
      p: st([80, 132, 0], 2, 2),
      o: scalarKeyframes(
        [
          { t: 0, s: 0, ease: 'linear' },
          { t: 38, s: 0, ease: 'out' },
          { t: 48, s: 40, ease: 'inOut' },
          { t: 88, s: 0, ease: 'linear' },
          { t: frames, s: 0 },
        ],
        11,
      ),
      s: vectorKeyframes(
        [
          { t: 0, s: [55, 55, 100], ease: 'linear' },
          { t: 38, s: [55, 55, 100], ease: 'out' },
          { t: frames, s: [155, 155, 100] },
        ],
        6,
      ),
    }),
    shapes: [group('Ring', [ellipsePath(52, 14), fillShape('#14B8A6')], 1)],
  });

  // Teardrop pin outline, drawn around its own centre (0, 0).
  const pinPath = {
    ty: 'sh',
    ks: {
      a: 0,
      k: {
        i: [
          [-16, 0],
          [0, -19],
          [10, -14],
          [0, 26],
        ],
        o: [
          [16, 0],
          [0, 26],
          [-10, -14],
          [0, -19],
        ],
        v: [
          [0, -42],
          [30, -8],
          [0, 42],
          [-30, -8],
        ],
        c: true,
      },
      ix: 2,
    },
    nm: 'Pin Path',
    hd: false,
  };

  const pin = shapeLayer({
    ind: 3,
    nm: 'Pin',
    op: frames,
    ks: layerKs({
      p: positionKeyframes(
        [
          { t: 0, x: 80, y: 84, ease: 'inOut' },
          { t: 45, x: 80, y: 76, ease: 'inOut' },
          { t: frames, x: 80, y: 84 },
        ],
        2,
      ),
      s: st([86, 86, 100], 6, 2),
    }),
    shapes: [
      group(
        'Pin',
        [
          pinPath,
          fillShape('#14B8A6'),
          group(
            'Hole',
            [ellipsePath(21, 21, [0, -12]), fillShape('#F4E9D8')],
            2,
          ),
        ],
        1,
      ),
    ],
  });

  return composition({
    nm: 'travel',
    w: size,
    h: size,
    op: frames,
    layers: [pin, pulseOne, pulseTwo],
  });
}

/* --------------------------------------------------------------------------
 * confetti.json - 44 pieces drifting/falling over 3 seconds
 * ------------------------------------------------------------------------ */
function buildConfetti() {
  const width = 480;
  const height = 800;
  const frames = 180;
  const palette = ['#14B8A6', '#2DD4BF', '#F97316', '#FACC15', '#38BDF8', '#F472B6', '#F8FAFC'];

  let seed = 20261224;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const between = (min, max) => min + random() * (max - min);
  const pick = (list) => list[Math.floor(random() * list.length)];

  const layers = [];
  const count = 44;

  for (let i = 0; i < count; i += 1) {
    const start = Math.round(between(0, 20));
    const startX = between(10, width - 10);
    const drift = between(-80, 80);
    const midX = startX + drift * between(0.35, 0.75);
    const endX = Math.max(-30, Math.min(width + 30, startX + drift));
    const startY = between(-120, -20);
    const endY = height + between(40, 140);
    const midY = startY + (endY - startY) * between(0.45, 0.6);
    const rotation = between(0, 360);
    const spin = between(300, 900) * (random() > 0.5 ? 1 : -1);
    const color = pick(palette);
    const isCircle = random() > 0.68;
    const pieceW = isCircle ? between(8, 13) : between(8, 14);
    const pieceH = isCircle ? pieceW : between(14, 26);

    const shapes = [
      group(
        isCircle ? 'Circle' : 'Rectangle',
        [
          isCircle
            ? ellipsePath(pieceW, pieceH)
            : rectPath(pieceW, pieceH, 2.5),
          fillShape(color),
        ],
        1,
      ),
    ];

    layers.push(
      shapeLayer({
        ind: i + 1,
        nm: `Confetti ${i + 1}`,
        op: frames,
        ks: layerKs({
          p: positionKeyframes(
            [
              { t: start, x: startX, y: startY, ease: 'linear' },
              { t: Math.round((start + frames) / 2), x: midX, y: midY, ease: 'linear' },
              { t: frames, x: endX, y: endY },
            ],
            2,
          ),
          r: scalarKeyframes(
            [
              { t: start, s: rotation, ease: 'linear' },
              { t: frames, s: rotation + spin },
            ],
            10,
          ),
          s: st([100, 100, 100], 6, 2),
        }),
        shapes,
      }),
    );
  }

  return composition({ nm: 'confetti', w: width, h: height, op: frames, layers });
}

const files = {
  'loading.json': buildLoading(),
  'travel.json': buildTravel(),
  'confetti.json': buildConfetti(),
};

for (const [name, data] of Object.entries(files)) {
  const filePath = path.join(outDir, name);
  const serialized = JSON.stringify(data);
  fs.writeFileSync(filePath, serialized);
  const sizeKb = (Buffer.byteLength(serialized) / 1024).toFixed(1);
  console.log(`wrote ${path.relative(rootDir, filePath)} (${sizeKb} KB, ${data.layers.length} layers, ${data.op} frames)`);
}
