import { describe, expect, it } from 'vitest';
import { leads, wayOut } from '../src/interactions/wayOut.ts';
import { Vector3 } from 'three';

describe('getting up from a seat', () => {
  const room = (x: number, z: number): boolean => Math.abs(x) < 4 && Math.abs(z) < 4;
  /** A desk with a chair pushed up to it: there is a hole between them that one fits in and cannot get out of. */
  const desk = (x: number, z: number): boolean => room(x, z) && !(Math.hypot(x, z) > 0.3 && Math.hypot(x, z) < 0.9);
  it('lets nobody stay in a hole among the furniture', () => {
    expect(leads(0, 0, desk)).toBe(false);
    const out = wayOut(new Vector3(0, 0, 0), desk, () => true)!;
    expect(Math.hypot(out.x, out.z)).toBeGreaterThan(0.85);
    expect(leads(out.x, out.z, desk)).toBe(true);
  });
  it('leaves them where they were when that is as good as anywhere', () => { expect(wayOut(new Vector3(1, 0, 1), room, () => true)).toEqual({ x: 1, z: 1 }); });
  it('says so when there is nowhere', () => { expect(wayOut(new Vector3(0, 0, 0), () => false, () => true)).toBeNull(); });
});
