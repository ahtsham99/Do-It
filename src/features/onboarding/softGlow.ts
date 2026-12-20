/**
 * Soft, natural light for the welcome screens, built the same way as the
 * Focus ring glow: no single blurred stroke or hard ring, just a Gaussian
 * falloff, peak · exp(-(d / sigma)²), so the light fades with no edge.
 */

/**
 * Widths and opacities for nested copies of a line (widest first) that add up
 * to a Gaussian glow `reach` points either side of a `stroke`-wide line.
 */
export function glowLayers(stroke: number, reach: number, count: number, peak: number) {
  const sigma = reach / 2.4;
  const target = (d: number) => peak * Math.exp(-((d / sigma) ** 2));
  const layers: { width: number; opacity: number }[] = [];
  for (let i = count; i >= 1; i--) {
    const half = stroke / 2 + (reach * i) / count;
    const outer = stroke / 2 + (reach * (i + 1)) / count;
    const have = i === count ? 0 : target(outer - stroke / 2);
    const want = target(half - stroke / 2 - reach / count / 2);
    const opacity = have >= 1 ? 0 : Math.max(0, (want - have) / (1 - have));
    layers.push({ width: half * 2, opacity });
  }
  return layers;
}

/** Radial gradient stops (offset, opacity) that fall off like a Gaussian and reach 0 at the edge. */
export function gaussianStops(peak: number, count = 14, sigma = 0.42): [number, number][] {
  const out: [number, number][] = [];
  const edge = Math.exp(-((1 / sigma) ** 2));
  for (let i = 0; i <= count; i++) {
    const o = i / count;
    // Subtract the tail so the light is exactly 0 at the edge: no visible rim.
    const a = (Math.exp(-((o / sigma) ** 2)) - edge) / (1 - edge);
    out.push([+o.toFixed(3), +(peak * a).toFixed(4)]);
  }
  return out;
}
