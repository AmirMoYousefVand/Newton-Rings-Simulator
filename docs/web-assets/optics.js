export const clamp = (v, low, high) => Math.min(high, Math.max(low, v));
const tau = 2 * Math.PI;
const rad = Math.PI / 180;
const sinc = (x) => Math.abs(x) < 1e-10 ? 1 : Math.sin(x) / x;

export function youngPaths(x, { distance, separation, sourceOffset, index, slab, slabArm, slabIndex, slabThickness }) {
  const L = distance * 1000;
  const first = Math.hypot(L, x - separation / 2);
  const second = Math.hypot(L, x + separation / 2);
  const geometric = 2 * x * separation / (first + second);
  const glass = slab === 'on' ? (.001 * slabThickness * (slabIndex - index)) : 0;
  const optical = index * (geometric - separation * Math.sin(sourceOffset * rad)) + (slabArm === 'upper' ? -glass : glass);
  return { first, second, geometric, optical };
}

export function youngIntensity(xMm, params) {
  const { wavelength, index, slitWidth, distance, phase, coherence } = params;
  const theta = Math.atan2(xMm * .001, distance);
  const wave = wavelength * 1e-6 / index;
  const envelope = sinc(Math.PI * slitWidth * Math.sin(theta) / wave) ** 2;
  return envelope * (1 + coherence * Math.cos(tau * youngPaths(xMm, params).optical / (wavelength * 1e-6) + phase * rad)) / 2;
}

export function tableOffsets(angle, pitch, roll) {
  return { drift: pitch * Math.sin(angle * rad) - roll * Math.cos(angle * rad),
    slant: pitch * Math.cos(angle * rad) + roll * Math.sin(angle * rad) };
}

export function youngSpacing({ wavelength, distance, separation, index }) {
  return wavelength * .001 * distance / (separation * index);
}

export function gratingAngle(wavelength, order, density, incidence = 0) {
  const value = Math.sin(incidence * rad) + order * density * wavelength * 1e-6;
  return Math.abs(value) > 1 ? null : Math.asin(value) / rad;
}

export function gratingIntensity(order, opening) {
  return sinc(Math.PI * order * opening) ** 2;
}

export function prismAngle(wavelength, apex, incidence, material) {
  const [a, b] = material === 'flint' ? [1.614, .009] : material === 'quartz' ? [1.448, .004] : [1.5046, .0042];
  const index = a + b / (wavelength * .001) ** 2;
  const r1 = Math.asin(Math.sin(incidence * rad) / index);
  const sine = index * Math.sin(apex * rad - r1);
  return Math.abs(sine) > 1 ? null : (incidence + Math.asin(sine) / rad - apex);
}

export const referenceWavelength = (p) => p.lamp === 'white' ? 550 : p.wavelength;

export function filmThickness(kind, x, y, p) {
  if (kind === 'rings') {
    const radius = p.radius * 1000;
    const q = x * x + y * y;
    return p.gap + 1e6 * q / (radius + Math.sqrt(radius * radius - q));
  }
  const distance = clamp(x + 4, 0, p.length);
  return Math.max(0, p.spacer * 1000 * distance / p.length +
    p.defect * 420 * Math.exp(-(x * x + y * y) / (2 * 1.05 ** 2)));
}

export function filmIntensity(kind, x, y, p, wavelength = referenceWavelength(p)) {
  const reflected = Math.sin(Math.PI * 2 * p.index * filmThickness(kind, x, y, p) / wavelength) ** 2;
  return p.mode === 'transmitted' ? 1 - .78 * reflected : reflected;
}

export function wedgeSpacing(p) {
  return referenceWavelength(p) * .001 * p.length / (2 * p.index * p.spacer);
}

export function darkPosition(kind, order, side, p) {
  const effective = order - (p.mode === 'transmitted' ? .5 : 0);
  if (effective < 0) return null;
  const target = effective * referenceWavelength(p) / (2 * p.index);
  if (kind === 'rings') {
    const sag = (target - p.gap) * 1e-6;
    return sag < 0 ? null : side * Math.sqrt(sag * (2 * p.radius * 1000 - sag));
  }
  const ideal = effective * wedgeSpacing(p) - 4;
  if (p.defect === 0) return ideal <= p.length - 4 ? ideal : null;
  const roots = [];
  let prev = filmThickness(kind, -4, 0, p) - target;
  for (let i = 1; i <= 2048; i++) {
    const x = -4 + i / 256;
    const current = filmThickness(kind, x, 0, p) - target;
    if (Math.abs(prev) < 1e-8) roots.push(x - 1 / 256);
    if (prev * current < 0) roots.push(x - current / ((current - prev) * 256));
    prev = current;
  }
  const last = filmThickness(kind, 4, 0, p) - target;
  if (Math.abs(last) < 1e-8) roots.push(4);
  return roots.length ? roots.reduce((a, b) => Math.abs(a - ideal) < Math.abs(b - ideal) ? a : b) : null;
}

export function linearFit(points) {
  if (points.length < 2) return null;
  const mean = (i) => points.reduce((sum, p) => sum + p[i], 0) / points.length;
  const mx = mean(0), my = mean(1);
  let xy = 0, xx = 0, yy = 0;
  for (const [x, y] of points) {
    xx += (x - mx) ** 2;
    yy += (y - my) ** 2;
    xy += (x - mx) * (y - my);
  }
  if (!xx) return null;
  const slope = xy / xx;
  return { slope, offset: my - slope * mx, r2: yy ? clamp(xy ** 2 / (xx * yy), 0, 1) : 1 };
}

export function color(wave) {
  const channel = (center, spread) => Math.max(0, 1 - Math.abs(wave - center) / spread);
  const red = Math.max(channel(660, 120), .45 * channel(415, 40));
  return [red, channel(540, 92), channel(455, 92)].map((v) => Math.round(235 * v + 15));
}
