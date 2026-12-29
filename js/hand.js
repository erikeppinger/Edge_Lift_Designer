// Hand data → edge height per finger and the layout of fingers along one edge. No DOM.
//
// Every hand has its own measurements (keys with an L or R suffix): one hand gives one stepped
// edge, both hands give two stepped edges opposite each other, each fitted to its own hand.

export const FINGERS = ["index", "middle", "ring", "little"];
export const SIDES = ["L", "R"];
export const cap = (f) => f[0].toUpperCase() + f.slice(1);
export const key = (kind, finger, side) => `${kind}${cap(finger)}${side}`; // e.g. p1IndexR

// Per finger: the proximal phalanx (MCP → PIP), the finger width at the DIP joint and the knuckle
// offset (MCP position along the hand, + = further towards the fingertips than the middle
// finger's). Published means per finger (index, middle, ring, little), each kind with its source
// and what was done to it. They only fill in until the user measures their own hand.
export const HAND_DATA = {
  p1: {
    men: [39.88, 44.36, 41.58, 32.43],
    women: [37.74, 42.12, 39.69, 30.65],
    source: "Santoso ARB, Mustamsir E, Huwae TECJ (2026). Radiological analysis of finger length ratio and " +
      "dimensional profile of finger anatomy morphology. J Musculoskelet Surg Res 10(4):402-409, " +
      "doi:10.25259/JMSR_36_2026. (Results, sex-stratified proximal phalanx length; 384 adults, Indonesia)",
    note: "Bone length on hand X-rays, taken as the knuckle-to-middle-joint distance the app asks for " +
      "(close, not measured to be equal). Cross-check: Ash & Unsworth, as quoted by Santoso, about 4 mm longer.",
  },
  w: {
    men: [20.1, 19.8, 18.5, 17.4],
    women: [17.3, 17.1, 15.8, 14.7],
    source: "Greiner TM (1991). Hand anthropometry of U.S. Army personnel. NATICK/TR-92/011 (1988 ANSUR, " +
      "1003 men, 1304 women): digit 2-5 distal interphalangeal breadth, as tabulated in McLain T (2010), " +
      "The use of factor analysis in the development of hand sizes for glove design, MS thesis, " +
      "University of Nebraska-Lincoln (Tables 4.1 men, 4.2 women).",
    note: "Read from the thesis tables (cm, converted to mm); Greiner's report itself not checked.",
  },
  k: {
    men: [0, 0, 0, 0],
    women: [0, 0, 0, 0],
    source: null,
    note: "Assumed 0 (all knuckles level): no published data on the knuckle offset as the app defines it.",
  },
};
const half = (x) => Math.round(x * 2) / 2; // the finger table steps in 0.5 mm
// Presets per kind: average (the mean of the men's and women's means), men, women; 0.5 mm steps.
export const HAND_PRESETS = Object.fromEntries(["average", "men", "women"].map((name) => [name,
  Object.fromEntries(Object.entries(HAND_DATA).map(([kind, d]) => [kind,
    d.men.map((m, i) => half(name === "men" ? m : name === "women" ? d.women[i] : (m + d.women[i]) / 2))]))]));
// The preset's values as parameter keys for one side.
export const presetValues = (name, side) => Object.fromEntries(Object.entries(HAND_PRESETS[name]).flatMap(([kind, vals]) =>
  FINGERS.map((f, i) => [key(kind, f, side), vals[i]])));
export const HAND_DEFAULTS = {
  ...presetValues("average", "L"),
  ...presetValues("average", "R"),
  unlevel: true,
  stepScale: 1, // share of the length differences turned into edge height
  hands: 1, // 1: one stepped edge, 2: one stepped edge per hand, opposite each other
  hand: "right", // one hand: which; both hands: the one on the top edge
  sideMargin: 6,
};

export const sideOf = (hand) => (hand === "left" ? "L" : "R");
export const otherHand = (hand) => (hand === "left" ? "right" : "left");

// Edge height per finger of one hand. In a half crimp the proximal phalanx hangs along the pull and
// the middle phalanx lies under the edge, so a finger whose PIP sits further from the knuckle line
// (longer P1, or a knuckle further out) needs a lower edge. Relative to the middle finger; + = higher.
export function fingerHeights(p, side) {
  const reach = (f) => p[key("p1", f, side)] + p[key("k", f, side)];
  const ref = reach("middle");
  return Object.fromEntries(FINGERS.map((f) => [f, p.unlevel ? (ref - reach(f)) * p.stepScale : 0]));
}

// Segments along one edge, from x = 0, each with its edge height h, for a hand holding that edge.
// x runs as the print sees it (pocket up). While lifting you look at the plate from the back,
// with the open side away from you, so x runs right to left for you: a right hand (index on your
// left, little finger on your right) puts its little finger first along x.
export function fingerLayout(p, side) {
  const h = fingerHeights(p, side);
  const segs = [];
  let x = 0;
  const add = (name, w, hh, finger) => { segs.push({ name, x0: x, x1: x + w, h: hh, finger }); x += w; };
  add("margin", p.sideMargin, null, false);
  for (const f of side === "R" ? FINGERS.slice().reverse() : FINGERS) add(f, p[key("w", f, side)], h[f], true);
  add("margin", p.sideMargin, null, false);
  // The margins take the neighbouring finger's edge height.
  segs[0].h = segs[1].h;
  segs[segs.length - 1].h = segs[segs.length - 2].h;
  return { segments: segs, width: x, heights: h };
}

// Stretches a layout to `width` by widening its end margins equally (the narrower hand's edge sits
// centred in the pocket).
export function fitLayout(layout, width) {
  const extra = (width - layout.width) / 2;
  if (extra <= 1e-9) return layout;
  const segs = layout.segments.map((s, i, all) => ({
    ...s,
    x0: i === 0 ? 0 : s.x0 + extra,
    x1: i === all.length - 1 ? width : s.x1 + extra,
  }));
  return { ...layout, segments: segs, width };
}
