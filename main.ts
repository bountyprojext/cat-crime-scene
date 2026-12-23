// Cat Crime Scene — a wordless gag drawn entirely in code.
// A proud tabby, an overturned terracotta pot, and the paw-print evidence.
// No text anywhere: the contrast does the talking.
import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync, existsSync } from "node:fs";

const OUT = 1024, SS = 2, W = OUT * SS, H = OUT * SS;
const px = new Uint8Array(W * H * 3);
type RGB = [number, number, number];
const C = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

function set(x: number, y: number, c: RGB) {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3; px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2];
}
function blend(x: number, y: number, c: RGB, a: number) {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  px[i] += (c[0] - px[i]) * a; px[i + 1] += (c[1] - px[i + 1]) * a; px[i + 2] += (c[2] - px[i + 2]) * a;
}
// coordinates below are in final-image units; helpers scale by SS
function rect(x: number, y: number, w: number, h: number, c: RGB) {
  for (let j = Math.floor(y * SS); j < (y + h) * SS; j++)
    for (let i = Math.floor(x * SS); i < (x + w) * SS; i++) set(i, j, c);
}
function ellipse(cx: number, cy: number, rx: number, ry: number, c: RGB, rot = 0, a = 1) {
  const R = Math.max(rx, ry), cs = Math.cos(rot), sn = Math.sin(rot);
  for (let y = Math.floor((cy - R) * SS); y <= (cy + R) * SS; y++)
    for (let x = Math.floor((cx - R) * SS); x <= (cx + R) * SS; x++) {
      const dx = x / SS - cx, dy = y / SS - cy;
      const u = (dx * cs + dy * sn) / rx, v = (-dx * sn + dy * cs) / ry;
      if (u * u + v * v <= 1) a >= 1 ? set(x, y, c) : blend(x, y, c, a);
    }
}
function poly(pts: [number, number][], c: RGB, a = 1) {
  let mn = 1e9, mx = -1e9;
  for (const p of pts) { mn = Math.min(mn, p[1]); mx = Math.max(mx, p[1]); }
  for (let y = Math.floor(mn * SS); y <= mx * SS; y++) {
    const yy = y / SS, xs: number[] = [];
    for (let i = 0; i < pts.length; i++) {
      const [x1, y1] = pts[i], [x2, y2] = pts[(i + 1) % pts.length];
      if ((y1 <= yy && y2 > yy) || (y2 <= yy && y1 > yy)) xs.push(x1 + (yy - y1) / (y2 - y1) * (x2 - x1));
    }
    xs.sort((p, q) => p - q);
    for (let k = 0; k + 1 < xs.length; k += 2)
      for (let x = Math.floor(xs[k] * SS); x <= xs[k + 1] * SS; x++) a >= 1 ? set(x, y, c) : blend(x, y, c, a);
  }
}
function bez(p: [number, number][]): [number, number][] {
  // cubic chain through control triples, sampled
  const out: [number, number][] = [p[0]];
  for (let i = 1; i + 2 < p.length + 1 && i + 2 <= p.length - 1; i += 3) {
    const [x0, y0] = out[out.length - 1], [x1, y1] = p[i], [x2, y2] = p[i + 1], [x3, y3] = p[i + 2];
    for (let t = 1; t <= 28; t++) {
      const s = t / 28, m = 1 - s;
      out.push([m*m*m*x0 + 3*m*m*s*x1 + 3*m*s*s*x2 + s*s*s*x3,
                m*m*m*y0 + 3*m*m*s*y1 + 3*m*s*s*y2 + s*s*s*y3]);
    }
  }
  return out;
}
function stroke(pts: [number, number][], w: number, c: RGB, a = 1) {
  for (let i = 0; i + 1 < pts.length; i++) {
    const [x1, y1] = pts[i], [x2, y2] = pts[i + 1];
    const n = Math.max(2, Math.ceil(Math.hypot(x2 - x1, y2 - y1) * 2));
    for (let k = 0; k <= n; k++) ellipse(x1 + (x2 - x1) * k / n, y1 + (y2 - y1) * k / n, w / 2, w / 2, c, 0, a);
  }
}
const INK = C("#3a2418");
function shape(pts: [number, number][], fill: RGB, lw = 7) {
  poly(pts, fill);
  stroke([...pts, pts[0]], lw, INK);
}
function blob(cx: number, cy: number, rx: number, ry: number, fill: RGB, lw = 7, rot = 0) {
  ellipse(cx, cy, rx, ry, INK, rot);
  ellipse(cx, cy, rx - lw * 0.55, ry - lw * 0.55, fill, rot);
}
function leaf(x: number, y: number, len: number, ang: number, fill: RGB, wid = 0.34) {
  const cs = Math.cos(ang), sn = Math.sin(ang);
  const tip: [number, number] = [x + cs * len, y + sn * len];
  const pxn = -sn, pyn = cs;
  const pts = bez([[x, y],
    [x + cs * len * 0.3 + pxn * len * wid, y + sn * len * 0.3 + pyn * len * wid],
    [x + cs * len * 0.75 + pxn * len * wid * 0.55, y + sn * len * 0.75 + pyn * len * wid * 0.55], tip,
    [x + cs * len * 0.75 - pxn * len * wid * 0.55, y + sn * len * 0.75 - pyn * len * wid * 0.55],
    [x + cs * len * 0.3 - pxn * len * wid, y + sn * len * 0.3 - pyn * len * wid], [x, y]]);
  shape(pts, fill, 5);
  stroke([[x, y], tip], 3.5, C("#2e6b34"));
}
let seed = 987654321;
const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;

// ---------- room ----------
rect(0, 0, 1024, 1024, C("#f3ddba"));
for (let y = 0; y < 730; y += 6) rect(0, y, 1024, 6, C(y % 12 ? "#f5e0bd" : "#f1d9b2"));
// soft arch backdrop behind the suspect
ellipse(512, 330, 395, 300, C("#cfe0c8"));
rect(117, 330, 790, 400, C("#cfe0c8"));
ellipse(512, 330, 355, 262, C("#dcebcf"));
rect(157, 330, 710, 400, C("#dcebcf"));
// baseboard + floor
rect(0, 700, 1024, 34, C("#fff3dd"));
rect(0, 700, 1024, 7, INK); rect(0, 728, 1024, 6, INK);
rect(0, 734, 1024, 290, C("#c08552"));
for (let i = 0; i < 5; i++) { const y = 792 + i * 58; rect(0, y, 1024, 5, C("#9a6538")); }
for (let i = 0; i < 9; i++) rect(60 + i * 118 + (i % 2) * 34, 734 + (i % 3) * 58, 5, 58, C("#9a6538"));
for (let i = 0; i < 260; i++) ellipse(rnd() * 1024, 745 + rnd() * 270, 14 + rnd() * 30, 2.2, C("#a96f40"), 0, 0.35);
// rug
ellipse(512, 892, 452, 118, INK);
ellipse(512, 892, 440, 108, C("#b8503f"));
ellipse(512, 892, 392, 88, C("#cd6a4e"));
ellipse(512, 892, 330, 66, C("#e0a05c"));

// ---------- evidence: paw prints leading away from the pot ----------
function pawPrint(x: number, y: number, s: number, rot: number, c: RGB, a = 0.92) {
  ellipse(x, y, 17 * s, 13 * s, c, rot, a);
  const offs: [number, number][] = [[-20, -13], [-7, -20], [7, -20], [20, -13]];
  for (const [ox, oy] of offs) {
    const cs = Math.cos(rot), sn = Math.sin(rot);
    ellipse(x + (ox * cs - oy * sn) * s, y + (ox * sn + oy * cs) * s, 6.4 * s, 8 * s, c, rot, a);
  }
}
const SOIL = C("#4a2c17"), SOIL2 = C("#65401f");
pawPrint(648, 918, 1.0, -1.25, SOIL);
pawPrint(568, 952, 0.95, -1.65, SOIL, 0.85);
pawPrint(492, 916, 0.9, -1.3, SOIL, 0.75);

// ---------- spilled soil (back layer) ----------
ellipse(800, 878, 235, 62, SOIL);
ellipse(735, 862, 150, 48, SOIL2);
ellipse(890, 866, 130, 44, SOIL2);
for (let i = 0; i < 90; i++) {
  const x = 585 + rnd() * 410, y = 822 + rnd() * 118;
  ellipse(x, y, 3 + rnd() * 9, 2.5 + rnd() * 6, rnd() > 0.5 ? SOIL : SOIL2, rnd() * 3, 0.9);
}

// ---------- the fallen plant, sprawled on the floor ----------
stroke(bez([[838, 712], [905, 760], [930, 830], [905, 892]]), 11, C("#3d7a3c"));
stroke(bez([[830, 730], [880, 815], [830, 880], [748, 905]]), 10, C("#356e35"));
stroke(bez([[845, 690], [925, 690], [968, 745], [955, 810]]), 9, C("#478a42"));
leaf(905, 892, 105, 0.5, C("#4c9a4a")); leaf(905, 892, 88, -0.25, C("#3d8540"));
leaf(748, 905, 96, 2.75, C("#55a24e")); leaf(790, 888, 78, 3.5, C("#3d8540"));
leaf(955, 810, 82, 0.95, C("#4c9a4a")); leaf(955, 810, 70, 0.1, C("#5cab54"));
leaf(930, 745, 74, -0.5, C("#478a42")); leaf(700, 918, 66, 3.0, C("#4c9a4a"));

// ---------- overturned terracotta pot ----------
ellipse(765, 868, 190, 34, C("#000000"), 0, 0.18);
const potBody = bez([[648, 648], [742, 618], [838, 606], [862, 612],
  [884, 700], [884, 790], [866, 838], [838, 842],
  [742, 836], [672, 826], [650, 818], [636, 760], [636, 700], [648, 648]]);
shape(potBody, C("#c96a3d"), 8);
// shading + belly highlight
poly(bez([[660, 800], [760, 828], [850, 832], [866, 838], [838, 842], [742, 836], [672, 826], [650, 818], [660, 800]]), C("#a94f28"));
stroke(bez([[668, 668], [752, 640], [828, 632], [848, 636]]), 17, C("#e08a54"), 0.85);
// base ring (the end that used to sit on the floor, now facing us-left)
ellipse(646, 733, 26, 86, INK, 0.06);
ellipse(646, 733, 17, 74, C("#b55730"), 0.06);
ellipse(646, 733, 8, 46, C("#9c4525"), 0.06);
// rim band + dark mouth full of soil
poly(bez([[806, 610], [838, 606], [862, 612], [884, 700], [884, 790], [866, 838], [838, 842], [812, 840],
  [828, 760], [828, 680], [806, 610]]), C("#d97c48"));
stroke(bez([[812, 616], [830, 700], [830, 770], [814, 836]]), 6, INK);
ellipse(862, 725, 34, 112, INK, -0.04);
ellipse(862, 725, 25, 100, SOIL, -0.04);
ellipse(856, 690, 15, 52, SOIL2, -0.04);
for (let i = 0; i < 26; i++) ellipse(842 + rnd() * 38, 640 + rnd() * 170, 3 + rnd() * 6, 3 + rnd() * 5, rnd() > 0.5 ? SOIL2 : C("#7a5228"));
// crack + a chipped shard on the floor
stroke([[700, 660], [728, 706], [712, 748], [742, 792]], 5, C("#8a3d1e"));
shape([[596, 862], [652, 846], [640, 890], [602, 892]], C("#c96a3d"), 6);
shape([[922, 918], [962, 904], [954, 936], [924, 938]], C("#d97c48"), 5);

// ---------- second read: the real culprit, peeking from the door jamb ----------
// Small brown dog, muddy nose, guilty eye — hiding at the left frame edge.
blob(88, 818, 80, 72, C("#c98d54"), 7);                       // head
ellipse(54, 806, 32, 62, C("#7a4a26"), 0.25);                  // floppy ear
ellipse(132, 850, 44, 32, C("#fff1d6"));                       // muzzle
blob(104, 796, 19, 22, C("#ffffff"), 5);                       // guilty eye
ellipse(111, 798, 9, 12, C("#1c1410"));                        // pupil glancing at the cat
ellipse(108, 789, 4, 5, C("#ffffff"));
stroke(bez([[82, 764], [100, 753], [122, 755], [131, 764]]), 6, INK); // raised brow
ellipse(170, 838, 16, 13, C("#2e1c10"));                       // nose…
ellipse(164, 847, 12, 8, SOIL, 0.3, 0.9);                      // …caked in soil
ellipse(144, 866, 9, 6, SOIL2, 0, 0.85);
ellipse(126, 874, 6, 5, SOIL, 0, 0.8);
stroke(bez([[120, 876], [135, 882], [152, 880], [160, 871]]), 4.5, INK); // sheepish mouth
// foreground door jamb the dog hides behind
rect(0, 0, 40, 1024, C("#fff3dd"));
rect(30, 0, 10, 1024, C("#e8d3ac"));
rect(11, 0, 4, 1024, C("#d9bd8f"));
rect(40, 0, 6, 1024, INK);
// one muddy paw gripping the jamb edge
ellipse(46, 910, 26, 20, C("#c98d54"), 0.15);
ellipse(46, 910, 26, 20, SOIL, 0.15, 0.45);
for (const tx of [33, 46, 59]) stroke([[tx, 897], [tx, 912]], 4, INK);

// ---------- the suspect ----------
const FUR = C("#f2a33c"), FUR_D = C("#dd8430"), CREAM = C("#fff1d6");
ellipse(392, 878, 215, 40, C("#000000"), 0, 0.18);
// tail curled neatly around the front, tip flicked up — very composed
stroke(bez([[528, 790], [585, 845], [520, 895], [408, 898], [300, 895], [232, 862], [228, 812]]), 52, INK);
stroke(bez([[528, 790], [585, 845], [520, 895], [408, 898], [300, 895], [232, 862], [228, 812]]), 40, FUR);
for (const [tx, ty, ta] of [[548, 838, 0.7], [478, 882, 1.35], [392, 890, 1.57], [300, 876, 2.0]] as [number, number, number][])
  stroke([[tx - Math.cos(ta) * 4, ty - 19], [tx + Math.cos(ta) * 4, ty + 19]], 13, FUR_D);
// tail tip flicked up at the side, betraying the composure
stroke(bez([[252, 852], [188, 830], [168, 752], [196, 688]]), 54, INK);
stroke(bez([[252, 852], [188, 830], [168, 752], [196, 688]]), 42, FUR);
stroke([[176, 782], [208, 774]], 13, FUR_D);
stroke([[180, 736], [210, 726]], 13, FUR_D);
ellipse(198, 686, 22, 26, CREAM, 0.35);
// haunches
blob(272, 782, 92, 98, FUR, 8, 0.35);
blob(512, 782, 92, 98, FUR, 8, -0.35);
// proud upright body, chest out
shape(bez([[392, 428], [492, 438], [548, 560], [552, 700], [540, 812], [500, 858],
  [392, 872], [284, 858], [244, 812], [232, 700], [236, 560], [292, 438], [392, 428]]), FUR, 8);
ellipse(392, 648, 104, 178, CREAM);                       // cream chest
for (const sx of [262, 522]) for (let i = 0; i < 3; i++)  // flank stripes
  stroke(bez([[sx, 560 + i * 62], [sx + (sx < 392 ? 34 : -34), 578 + i * 62], [sx + (sx < 392 ? 40 : -40), 600 + i * 62], [sx + (sx < 392 ? 30 : -30), 618 + i * 62]]), 13, FUR_D);
// front legs: two straight pillars, paws placed just so
for (const lx of [338, 446]) {
  shape(bez([[lx - 31, 640], [lx + 31, 640], [lx + 30, 790], [lx + 34, 838], [lx, 852], [lx - 34, 838], [lx - 30, 790], [lx - 31, 640]]), FUR, 7);
  ellipse(lx, 842, 37, 20, CREAM);
  stroke([[lx - 13, 830], [lx - 13, 848]], 4.5, INK);
  stroke([[lx + 13, 830], [lx + 13, 848]], 4.5, INK);
}
// …except one paw is filthy
ellipse(452, 838, 30, 17, SOIL, 0.2, 0.88);
ellipse(438, 824, 15, 11, SOIL2, 0, 0.85);
ellipse(466, 826, 11, 9, SOIL, 0, 0.8);
// collar + bell
stroke(bez([[300, 452], [392, 492], [484, 452], [484, 452]]), 30, C("#2e7d7b"));
stroke(bez([[300, 452], [392, 492], [484, 452], [484, 452]]), 30, C("#2e7d7b"));
blob(392, 500, 21, 21, C("#f6c945"), 5);
ellipse(392, 508, 5, 5, INK); stroke([[380, 514], [404, 514]], 4, INK);

// ears (one slightly cocked)
shape(bez([[272, 262], [262, 150], [278, 104], [306, 112], [372, 196], [386, 238], [330, 262], [272, 262]]), FUR, 8);
shape(bez([[512, 262], [528, 158], [520, 108], [492, 104], [420, 192], [402, 238], [458, 262], [512, 262]]), FUR, 8);
poly(bez([[292, 232], [290, 158], [302, 140], [348, 202], [330, 232], [292, 232]]), C("#f6a8a0"));
poly(bez([[494, 232], [500, 156], [490, 138], [446, 200], [460, 232], [494, 232]]), C("#f6a8a0"));
// head held high
blob(392, 330, 172, 150, FUR, 8);
// forehead + cheek stripes
for (const [sx, sy] of [[340, 208], [392, 196], [444, 208]] as [number, number][])
  stroke(bez([[sx, sy], [sx, sy + 30], [sx, sy + 48], [sx, sy + 62]]), 13, FUR_D);
for (const s of [-1, 1]) for (let i = 0; i < 2; i++)
  stroke(bez([[392 + s * 150, 330 + i * 44], [392 + s * 118, 342 + i * 44], [392 + s * 104, 356 + i * 44], [392 + s * 100, 366 + i * 44]]), 11, FUR_D);
// muzzle, chin up
ellipse(392, 408, 92, 58, CREAM);
ellipse(392, 452, 44, 22, CREAM);
// wide innocent eyes, staring straight at the viewer
for (const ex of [318, 466]) {
  blob(ex, 322, 40, 46, C("#ffffff"), 6);
  ellipse(ex, 318, 25, 32, C("#3f9e57"));
  ellipse(ex, 316, 12, 21, C("#1c1410"));
  ellipse(ex - 9, 300, 8, 10, C("#ffffff"));
  ellipse(ex + 10, 334, 4.5, 5.5, C("#ffffff"), 0, 0.9);
  stroke(bez([[ex - 44, 262], [ex - 14, 244], [ex + 22, 244], [ex + 46, 260]]), 8, INK); // raised brows
}
// nose + tiny flat "who, me?" mouth
shape([[372, 388], [412, 388], [392, 410]], C("#e56b7a"), 5);
stroke([[392, 410], [392, 424]], 5, INK);
stroke(bez([[362, 428], [378, 434], [406, 434], [422, 428]]), 5.5, INK);
// whiskers
for (const s of [-1, 1]) for (let i = 0; i < 3; i++)
  stroke(bez([[392 + s * 62, 398 + i * 16], [392 + s * 140, 388 + i * 22], [392 + s * 205, 384 + i * 26], [392 + s * 238, 386 + i * 28]]), 4, C("#7a5a3a"));
// a leaf stuck to the head + soil speck on the cheek: the smoking gun
leaf(468, 196, 92, -0.85, C("#4c9a4a"), 0.3);
ellipse(500, 404, 13, 9, SOIL, 0.4, 0.85);
ellipse(518, 420, 8, 6, SOIL2, 0, 0.8);
ellipse(486, 422, 6, 5, SOIL, 0, 0.75);

// foreground clumps + one last print beside the clean paw
for (let i = 0; i < 40; i++) ellipse(560 + rnd() * 430, 872 + rnd() * 96, 3 + rnd() * 8, 2.5 + rnd() * 5, rnd() > 0.5 ? SOIL : SOIL2, rnd() * 3, 0.95);
pawPrint(596, 884, 0.8, -1.5, SOIL, 0.9);
// the getaway trail, marching across the rug straight to the suspect
pawPrint(668, 942, 1.15, -0.95, SOIL, 0.95);
pawPrint(582, 972, 1.05, -1.15, SOIL, 0.9);
pawPrint(502, 940, 0.95, -0.9, SOIL, 0.85);
// …but it doesn't stop at the cat. Past the suspect the prints grow:
// bigger pad, claw marks — a dog's trail, fleeing left to the door jamb.
function dogPrint(x: number, y: number, s: number, a: number) {
  pawPrint(x, y, s * 1.35, -1.5, SOIL, a);
  for (const oy of [-26, -9, 9, 26]) ellipse(x - 44 * s, y + oy * s, 5 * s, 3.2 * s, SOIL, 0, a * 0.85);
}
dogPrint(408, 972, 1.0, 0.9);
dogPrint(312, 942, 0.95, 0.85);
dogPrint(222, 968, 0.9, 0.8);

function png(): Buffer {
  const raw = Buffer.alloc(OUT * (1 + OUT * 3));
  for (let y = 0; y < OUT; y++) {
    raw[y * (1 + OUT * 3)] = 0;
    for (let x = 0; x < OUT; x++) {
      const o = y * (1 + OUT * 3) + 1 + x * 3;
      for (let ch = 0; ch < 3; ch++) {
        let s = 0;
        for (let dy = 0; dy < SS; dy++) for (let dx = 0; dx < SS; dx++)
          s += px[((y * SS + dy) * W + x * SS + dx) * 3 + ch];
        raw[o + ch] = Math.round(s / (SS * SS));
      }
    }
  }
  const crcTable = new Int32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crcTable[n] = c; }
  const crc = (b: Buffer) => { let c = -1; for (const v of b) c = crcTable[(c ^ v) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
  const chunk = (type: string, data: Buffer) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type), data]);
    const tail = Buffer.alloc(4); tail.writeUInt32BE(crc(body));
    return Buffer.concat([len, body, tail]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(OUT, 0); ihdr.writeUInt32BE(OUT, 4);
  ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0))]);
}
const data = png();
mkdirSync("output", { recursive: true });
writeFileSync("output/entry.png", data);
if (existsSync("/output")) writeFileSync("/output/entry.png", data);
console.log("entry.png", data.length, "bytes");
