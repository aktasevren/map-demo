// scripts/osm/clip.test.js
import { describe, it, expect } from 'vitest';
import { insideCircle, clipPolylineCircle, clipPolygonCircle } from './clip.js';

const R = 100;
const onCircle = (p) => Math.abs(Math.hypot(p[0], p[1]) - R) < 1e-6;

describe('insideCircle', () => {
  it('merkez içeride, uzak nokta dışarıda', () => {
    expect(insideCircle([0, 0], R)).toBe(true);
    expect(insideCircle([99, 0], R)).toBe(true);
    expect(insideCircle([101, 0], R)).toBe(false);
  });
});

describe('clipPolylineCircle', () => {
  it('tamamen içerideki yol aynen kalır', () => {
    const runs = clipPolylineCircle([[-10, 0], [10, 0]], R);
    expect(runs).toHaveLength(1);
    expect(runs[0]).toHaveLength(2);
  });

  it('içeriden dışarı çıkan yol sınırda kesilir', () => {
    const runs = clipPolylineCircle([[0, 0], [200, 0]], R);
    expect(runs).toHaveLength(1);
    expect(runs[0][0]).toEqual([0, 0]);
    expect(onCircle(runs[0][1])).toBe(true);
  });

  it('daireyi kiriş gibi kesen (iki uç dışarıda) yol bir parça verir', () => {
    const runs = clipPolylineCircle([[-200, 0], [200, 0]], R);
    expect(runs).toHaveLength(1);
    expect(onCircle(runs[0][0])).toBe(true);
    expect(onCircle(runs[0][1])).toBe(true);
  });

  it('tamamen dışarıdaki yol elenir', () => {
    expect(clipPolylineCircle([[200, 200], [300, 300]], R)).toHaveLength(0);
  });
});

describe('clipPolygonCircle', () => {
  it('küçük iç çokgen korunur', () => {
    const poly = [[-10, -10], [10, -10], [10, 10], [-10, 10]];
    const out = clipPolygonCircle(poly, R);
    expect(out.length).toBeGreaterThanOrEqual(4);
  });

  it('taşan çokgen daire içine kırpılır (tüm köşeler ≤ R)', () => {
    const poly = [[-200, -200], [200, -200], [200, 200], [-200, 200]];
    const out = clipPolygonCircle(poly, R);
    expect(out.length).toBeGreaterThan(3);
    for (const p of out) expect(Math.hypot(p[0], p[1])).toBeLessThanOrEqual(R + 1e-6);
  });

  it('tamamen dışarıdaki çokgen boş döner', () => {
    const poly = [[300, 300], [320, 300], [320, 320]];
    expect(clipPolygonCircle(poly, R)).toHaveLength(0);
  });
});
