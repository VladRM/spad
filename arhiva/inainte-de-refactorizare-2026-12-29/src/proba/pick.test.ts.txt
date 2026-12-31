import { expect, test } from 'vitest';
import { contain, pageAt, sceneAt } from './pick.ts';

const A = 16 / 9;
test('corners and middle: x as the player sees it, y up, unit = image height', () => {
  const b = { left: 100, top: 50, width: 1600, height: 900 };
  expect(sceneAt(100, 50, b, A)).toEqual({ x: 0, y: 1 });
  const v = sceneAt(1700, 950, b, A)!; expect(v.x).toBeCloseTo(A); expect(v.y).toBeCloseTo(0);
  const m = sceneAt(900, 500, b, A)!; expect(m.x).toBeCloseTo(A / 2); expect(m.y).toBeCloseTo(0.5);
});
test('bars at the sides, and above and below, are not picture', () => {
  const wide = { left: 0, top: 0, width: 1280, height: 480 }; // 4:3 inside: 640 wide, 320 px bars
  expect(contain(wide, 4 / 3)).toEqual({ left: 320, top: 0, width: 640, height: 480 });
  expect(sceneAt(319, 200, wide, 4 / 3)).toBeNull(); expect(sceneAt(961, 200, wide, 4 / 3)).toBeNull();
  expect(sceneAt(320, 240, wide, 4 / 3)).toEqual({ x: 0, y: 0.5 });
  const tall = { left: 10, top: 20, width: 400, height: 900 }; // 300 high, 300 px bars
  expect(sceneAt(200, 319, tall, 4 / 3)).toBeNull(); expect(sceneAt(200, 621, tall, 4 / 3)).toBeNull();
  const v = sceneAt(110, 395, tall, 4 / 3)!; expect(v.x).toBeCloseTo(1 / 3); expect(v.y).toBeCloseTo(0.75);
});
test('agrees with the raw, unmirrored pixel of the camera frame', () => {
  // Raw pixel (300, 180) of 1280x720 is seen mirrored, at 980 from the left.
  const b = { left: 37, top: 11, width: 803, height: 655 }, p = contain(b, A);
  const v = sceneAt(p.left + (1280 - 300) / 1280 * p.width, p.top + 180 / 720 * p.height, b, A)!;
  expect((1 - v.x / A) * 1280).toBeCloseTo(300); expect((1 - v.y) * 720).toBeCloseTo(180);
});
test('there and back at any size', () => {
  for (const [w, h] of [[1280, 720], [760, 900], [333, 1000]]) for (const a of [4 / 3, 16 / 9, 3 / 4]) {
    const b = { left: 5, top: 9, width: w, height: h }, p = pageAt({ x: 0.31, y: 0.77 }, b, a), v = sceneAt(p.x, p.y, b, a)!;
    expect(v.x).toBeCloseTo(0.31); expect(v.y).toBeCloseTo(0.77);
  }
  expect(sceneAt(1, 1, { left: 0, top: 0, width: 0, height: 0 }, A)).toBeNull();
});
