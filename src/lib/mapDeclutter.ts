// Screen-space (2D) decluttering for the world map — the map counterpart of the
// timeline's density LOD. Higher-priority marks claim their spot; lower ones fade
// as they crowd a kept neighbour. As the map zooms in, marks spread apart in pixels
// so more of them clear the gap and reveal themselves. Grid-bucketed → O(n).

export interface MapMark {
  id: number;
  x: number; // screen px
  y: number; // screen px
  priority: number; // higher wins space first (importance)
  forced?: boolean; // selected / story / search — always fully visible
}

function smoothstep(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

/**
 * Alpha per mark id in [0,1]: 1 when it's ≥ minGap px from every higher-priority
 * kept mark, fading to 0 as the gap closes to 60% of minGap. Forced marks are
 * always 1 and always claim their space. Only solidly-visible marks (α>0.6) block.
 */
export function declutterMarks(marks: MapMark[], minGap = 15): Map<number, number> {
  const cell = minGap;
  const grid = new Map<number, { x: number; y: number }[]>();
  const key = (cx: number, cy: number) => cx * 100000 + cy; // marks live in a bounded canvas
  const out = new Map<number, number>();

  const add = (x: number, y: number) => {
    const k = key(Math.floor(x / cell), Math.floor(y / cell));
    const arr = grid.get(k);
    if (arr) arr.push({ x, y });
    else grid.set(k, [{ x, y }]);
  };

  const order = [...marks].sort(
    (a, b) =>
      Number(b.forced ?? false) - Number(a.forced ?? false) ||
      b.priority - a.priority ||
      a.id - b.id,
  );

  for (const m of order) {
    if (m.forced) {
      out.set(m.id, 1);
      add(m.x, m.y);
      continue;
    }
    const gx = Math.floor(m.x / cell);
    const gy = Math.floor(m.y / cell);
    let d2min = Infinity;
    for (let ix = gx - 1; ix <= gx + 1; ix++) {
      for (let iy = gy - 1; iy <= gy + 1; iy++) {
        const arr = grid.get(key(ix, iy));
        if (!arr) continue;
        for (const b of arr) {
          const dx = m.x - b.x;
          const dy = m.y - b.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < d2min) d2min = d2;
        }
      }
    }
    const d = Math.sqrt(d2min);
    const a = smoothstep((d - minGap * 0.6) / (minGap * 0.4));
    out.set(m.id, a);
    if (a > 0.6) add(m.x, m.y);
  }
  return out;
}
