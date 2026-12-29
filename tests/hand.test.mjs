import { test } from "node:test";
import assert from "node:assert/strict";
import { HAND_DEFAULTS, HAND_DATA, HAND_PRESETS, FINGERS, SIDES, key, fingerHeights, fingerLayout, fitLayout } from "../js/hand.js";

const hand = (side, p1, k = [0, 0, 0, 0]) => Object.fromEntries(["Index", "Middle", "Ring", "Little"].flatMap((f, i) => [
  [`p1${f}${side}`, p1[i]], [`k${f}${side}`, k[i]]]));

test("edge heights per hand follow P1 + knuckle offset, relative to the middle finger", () => {
  const p = { ...HAND_DEFAULTS, ...hand("R", [40, 45, 43, 33], [0, 0, 0, -5]), ...hand("L", [41, 46.5, 43, 33.5]), stepScale: 1 };
  assert.deepEqual(fingerHeights(p, "R"), { index: 5, middle: 0, ring: 2, little: 17 });
  assert.deepEqual(fingerHeights(p, "L"), { index: 5.5, middle: 0, ring: 3.5, little: 13 });
  assert.deepEqual(fingerHeights({ ...p, unlevel: false }, "R"), { index: 0, middle: 0, ring: 0, little: 0 });
  assert.deepEqual(fingerHeights({ ...p, stepScale: 0.5 }, "R"), { index: 2.5, middle: 0, ring: 1, little: 8.5 });
});

test("finger order along x: right hand little finger first (seen from the back while lifting), left hand mirrored", () => {
  const names = (side) => fingerLayout(HAND_DEFAULTS, side).segments.map((s) => s.name);
  assert.deepEqual(names("R"), ["margin", "little", "ring", "middle", "index", "margin"]);
  assert.deepEqual(names("L"), ["margin", "index", "middle", "ring", "little", "margin"]);
});

test("width: the hand's finger widths + margins; a narrower hand is centred by wider margins", () => {
  const p = { ...HAND_DEFAULTS, sideMargin: 6, wIndexR: 19.5, wMiddleR: 19.5, wRingR: 19, wLittleR: 17,
    wIndexL: 18, wMiddleL: 18, wRingL: 17, wLittleL: 15 };
  const R = fingerLayout(p, "R"), L = fingerLayout(p, "L");
  assert.equal(R.width, 19.5 + 19.5 + 19 + 17 + 12);
  assert.equal(L.width, 18 + 18 + 17 + 15 + 12);
  const fit = fitLayout(L, R.width);
  assert.equal(fit.segments[0].x1 - fit.segments[0].x0, 6 + (R.width - L.width) / 2);
  assert.equal(fit.segments.at(-1).x1, R.width);
});

test("hand data: every published value has its source and a note; a value without a source is all zero", () => {
  const kinds = new Set(Object.keys(HAND_DEFAULTS).filter((k) => /^[a-z0-9]+[A-Z]\w*[LR]$/.test(k)).map((k) => k.match(/^[a-z0-9]+/)[0]));
  assert.deepEqual([...kinds].sort(), Object.keys(HAND_DATA).sort(), "every per-finger kind has an entry in HAND_DATA, and no more");
  for (const [kind, d] of Object.entries(HAND_DATA)) {
    assert.ok(d.note && d.note.length > 20, `${kind}: note`);
    assert.equal(d.men.length, FINGERS.length); assert.equal(d.women.length, FINGERS.length);
    if (!d.source) assert.ok([...d.men, ...d.women].every((v) => v === 0) && /assumed/i.test(d.note), `${kind}: unsourced values must be 0 and say "assumed"`);
  }
});

test("presets: average lies between men and women, defaults are the average, middle finger longest", () => {
  for (const kind of Object.keys(HAND_DATA)) FINGERS.forEach((f, i) => {
    const { average, men, women } = Object.fromEntries(Object.entries(HAND_PRESETS).map(([n, v]) => [n, v[kind][i]]));
    assert.ok(average >= Math.min(men, women) && average <= Math.max(men, women), `${kind} ${f}`);
    for (const s of SIDES) assert.equal(HAND_DEFAULTS[key(kind, f, s)], average);
  });
  for (const name of Object.keys(HAND_PRESETS)) {
    const p1 = HAND_PRESETS[name].p1;
    assert.equal(Math.max(...p1), p1[1], `${name}: middle finger has the longest P1`);
  }
});
