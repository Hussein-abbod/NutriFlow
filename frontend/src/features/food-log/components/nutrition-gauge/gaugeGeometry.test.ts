import { describe, expect, it } from 'vitest';
import { angleAt, arcPath, polarPoint, tickPath } from './gaugeGeometry';

describe('gaugeGeometry', () => {
  it('measures angles clockwise from 12 o’clock', () => {
    expect(polarPoint(50, 50, 10, 0)).toEqual({ x: 50, y: 40 });
    expect(polarPoint(50, 50, 10, 90)).toEqual({ x: 60, y: 50 });
    expect(polarPoint(50, 50, 10, 180)).toEqual({ x: 50, y: 60 });
  });

  it('maps progress onto the 270° sweep and clamps it', () => {
    expect(angleAt(0)).toBe(-135);
    expect(angleAt(0.5)).toBe(0);
    expect(angleAt(1)).toBe(135);
    expect(angleAt(-1)).toBe(-135);
    expect(angleAt(2)).toBe(135);
  });

  it('draws arcs, using the large-arc flag past 180°', () => {
    expect(arcPath(50, 50, 10, -90, 0)).toBe('M40 50A10 10 0 0 1 50 40');
    expect(arcPath(50, 50, 10, -135, 135)).toContain(' 0 1 1 ');
  });

  it('draws nothing for an empty arc', () => {
    expect(arcPath(50, 50, 10, 20, 20)).toBe('');
  });

  it('draws only the requested ticks', () => {
    const allTicks = tickPath(50, 50, 8, 10, 4, 0, 4);
    expect(allTicks.match(/M/g)).toHaveLength(5);
    expect(tickPath(50, 50, 8, 10, 4, 3, 4).match(/M/g)).toHaveLength(2);
    expect(tickPath(50, 50, 8, 10, 4, 5, 4)).toBe('');
  });
});
