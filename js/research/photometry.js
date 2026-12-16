import { cosinePowerIntensity, SYNTHETIC_DOWN_EXPONENT } from '../model/ground-photometry.js';
// Adapted from Night Atlas archive/js/study-type-c.js and study-ies.js.
// Native Type C angular interpolation. theta is radians from local nadir;
// phi is counterclockwise from local +x. Installation orientation is explicit.
const TAU = 2 * Math.PI;
const rad = degrees => degrees * Math.PI / 180;
const interval = (axis, value) => {
  let lo = 0, hi = axis.length - 2;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (axis[mid] <= value) lo = mid;
    else hi = mid - 1;
  }
  return lo;
};

export function typeCPhotometry(table) {
  const { verticalDeg, azimuthDeg, values } = table;
  const validAxis = (axis, min, max) => Array.isArray(axis) && axis.length >= 2 &&
    axis.every((v, i) => Number.isFinite(v) && v >= min && v <= max && (!i || v > axis[i - 1]));
  if (!validAxis(verticalDeg, 0, 180) || !validAxis(azimuthDeg, 0, 360) ||
      azimuthDeg[0] !== 0 || azimuthDeg.at(-1) !== 360 ||
      !Array.isArray(values) || values.length !== azimuthDeg.length ||
      values.some(row => !Array.isArray(row) || row.length !== verticalDeg.length ||
        row.some(v => !Number.isFinite(v) || v < 0)) ||
      values[0].some((v, i) => Math.abs(v - values.at(-1)[i]) > 1e-6 * Math.max(1, v, values.at(-1)[i]))) {
    throw new RangeError('Invalid native Type C angular table or azimuth seam');
  }
  const theta = verticalDeg.map(rad), phi = azimuthDeg.map(rad);

  let integral = 0;
  for (let h = 0; h < phi.length - 1; h++) {
    for (let v = 0; v < theta.length - 1; v++) {
      const a = theta[v], b = theta[v + 1], d = b - a;
      // Analytic linear-basis integrals, evaluated without subtracting nearly
      // equal cosines at a narrow nadir beam. sinc(h)-cos(h) uses its series.
      const half = d / 2, middle = (a + b) / 2;
      const solid = 2 * Math.sin(middle) * Math.sin(half);
      const skew = Math.cos(middle) * (half < 0.01 ?
        half ** 2 / 3 - half ** 4 / 30 + half ** 6 / 840 : Math.sin(half) / half - Math.cos(half));
      const right = solid / 2 + skew;
      const left = solid / 2 - skew;
      const corners = [values[h][v], values[h][v + 1], values[h + 1][v], values[h + 1][v + 1]];
      const flux = (phi[h + 1] - phi[h]) *
        ((corners[0] + corners[2]) * left + (corners[1] + corners[3]) * right) / 2;
      if (flux > 0) {
        if (!(Math.cos(a) > Math.cos(b))) {
          throw new RangeError('Type C patch is narrower than floating-point solid-angle sampling precision');
        }
        integral += flux;

      }
    }
  }
  if (!(integral > 0 && Number.isFinite(integral))) throw new RangeError('Type C table must integrate to positive finite flux');
  const interpolate = (h, v, t, p) => {
    const ft = (t - theta[v]) / (theta[v + 1] - theta[v]);
    const fp = (p - phi[h]) / (phi[h + 1] - phi[h]);
    const first = values[h][v] * (1 - ft) + values[h][v + 1] * ft;
    const second = values[h + 1][v] * (1 - ft) + values[h + 1][v + 1] * ft;
    return first * (1 - fp) + second * fp;
  };
  return {
    integral,
    intensity(mu, azimuth) {
      const t = Math.acos(Math.max(-1, Math.min(1, -mu)));
      if (t < theta[0] || t > theta.at(-1)) return 0;
      return interpolate(interval(phi, azimuth), interval(theta, t), t, azimuth) / integral;
    },
  };
}

// Type C vertical angles are measured from nadir. The solver uses sin(elevation).

function requireIes(condition, message) {
  if (!condition) throw new RangeError(message);
}

export function parseIes(text) {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/);
  const edition = lines[0].trim();
  requireIes(/^(?:IESNA91|IESNA:LM-63-(?:1995|2002)|IES:LM-63-(?:1995|2002|2019))$/i.test(edition),
    'Unsupported LM-63 header; export LM-63-1991, 1995, 2002 or 2019 photometry.');
  const tilt = lines.findIndex(line => /^\s*TILT\s*=/i.test(line));
  requireIes(tilt > 0 && /^\s*TILT\s*=\s*NONE\s*$/i.test(lines[tilt]),
    'Only TILT=NONE is supported; supply a Type C photometry file without a tilt table.');
  const tokens = lines.slice(tilt + 1).join(' ').trim().split(/[\s,]+/);
  requireIes(tokens.every(token => /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(token)),
    'LM-63 contains a malformed numeric token.');
  const values = tokens.map(Number);
  requireIes(values.length >= 13 && values.every(Number.isFinite), 'LM-63 numeric data are missing or non-finite.');
  const [lamps, ratedLumens, multiplier, nv, nh, type, units] = values;
  requireIes(type === 1, 'Only Type C LM-63 photometry is supported; export Type C data.');
  requireIes(Number.isInteger(lamps) && lamps > 0 && (ratedLumens === -1 || ratedLumens >= 0) &&
    multiplier > 0 && [1, 2].includes(units), 'Invalid LM-63 lamp count, lumens, multiplier, or units.');
  requireIes(Number.isInteger(nv) && nv >= 2 && Number.isInteger(nh) && nh >= 1 &&
    nv * nh <= 1000000 && values.length === 13 + nv + nh + nv * nh, 'LM-63 angle counts do not match its candela table.');
  const vertical = values.slice(13, 13 + nv);
  const horizontal = values.slice(13 + nv, 13 + nv + nh);
  const increasing = axis => axis.every((value, i) => i === 0 || value > axis[i - 1]);
  requireIes(increasing(vertical) && [[0, 180], [0, 90], [90, 180]]
    .some(([first, last]) => vertical[0] === first && vertical.at(-1) === last),
  'Type C vertical angles must increase and cover 0–180°, 0–90°, or 90–180°.');
  const last = horizontal.at(-1);
  requireIes(increasing(horizontal) && horizontal[0] === 0 && (nh === 1 || [90, 180, 360].includes(last)),
    'Type C horizontal angles must start at 0° and end at 0°, 90°, 180°, or 360°.');
  const source = Array.from({ length: nh }, (_, i) => values.slice(13 + nv + nh + i * nv, 13 + nv + nh + (i + 1) * nv)
    .map(value => value * multiplier));
  requireIes(source.every(row => row.every(value => Number.isFinite(value) && value >= 0)),
    'Candela values must be finite and nonnegative.');
  requireIes(last !== 360 || source[0].every((value, i) =>
    Math.abs(value - source.at(-1)[i]) <= 1e-6 * Math.max(1, value, source.at(-1)[i])),
  'The 0° and 360° candela columns must agree at the seam.');

  const columns = horizontal.map((angle, index) => ({ angle, index }));
  if (last === 90) {
    for (let i = nh - 2; i >= 0; i--) columns.push({ angle: 180 - horizontal[i], index: i });
  }
  if (last === 90 || last === 180) {
    for (const column of columns.slice(0, -1).reverse()) columns.push({ angle: 360 - column.angle, index: column.index });
  }
  if (nh === 1) columns.push({ angle: 360, index: 0 });
  const typeC = { verticalDeg: vertical, azimuthDeg: columns.map(column => column.angle),
    values: columns.map(column => source[column.index]) };
  const integratedLumens = typeCPhotometry(typeC).integral;
  return { photometry: { typeC }, metadata: { edition, multiplier, ratedLumens, integratedLumens,
    interpolation: 'Bilinear in native Type C angles, integrated with sin(theta) dtheta dphi',
    orientation: 'C0 is local +x; positive C angle is counterclockwise. Verify mounting axes before use.' } };
}

// EULUMDAT, one standard lamp set, equal C-plane spacing. Intensities in cd/klm.
export function parseLdt(text) {
  const lines = text.trimEnd().split(/\r?\n/);
  const number = i => lines[i]?.trim() ? Number(lines[i]) : NaN;
  const symmetry = number(2), n = number(3), m = number(5);
  requireIes(Number.isInteger(n) && n > 0 && Number.isInteger(m) && m >= 2 && n*m <= 1e6 &&
    [0,1,2,3,4].includes(symmetry) && number(25) === 1 && number(26) > 0 && number(24) === 0,
    'Expected a single relative EULUMDAT lamp set without photometric tilt.');
  const count = [n,1,n/2+1,n/2+1,n/4+1][symmetry];
  const scale = number(23)*number(28)/1000;
  requireIes(Number.isInteger(count) && (symmetry !== 3 || n%4 === 0) && lines.length === 42+n+m+count*m &&
    number(23)>0 && number(28)>0, 'Invalid LDT flux, symmetry or table size.');
  const axis = Array.from({length:n}, (_,i)=>number(42+i));
  requireIes(axis.every((v,i)=>Math.abs(v-360*i/n)<1e-4),'Expected uniformly spaced LDT planes starting at 0.');
  const verticalDeg = Array.from({length:m}, (_,i)=>number(42+n+i));
  const rows = Array.from({length:count}, (_,j)=>verticalDeg.map((_,i)=>number(42+n+m+j*m+i)*scale));
  const values = axis.map((_,i)=>{
    const k = symmetry === 3 ? (i+n/4)%n : i;
    const folded = Math.min(k,n-k);
    return rows[[i,0,folded,folded,Math.min(folded,n/2-folded)][symmetry]];
  });
  const typeC = {verticalDeg,azimuthDeg:[...axis,360],values:[...values,values[0]]};
  return {photometry:{typeC},metadata:{edition:'EULUMDAT',ratedLumens:number(28),integratedLumens:typeCPhotometry(typeC).integral}};
}

export function intensityProfile(lamp, diagnostics=true) {
  const { photometry, yawDeg=0, tiltDeg=0 } = lamp;
  const exponent = lamp.downExponent ?? SYNTHETIC_DOWN_EXPONENT;
  requireIes(Number.isFinite(exponent) && exponent>=0, 'Invalid emission exponent.');
  if (!photometry) return {flux: lamp.wattage*lamp.efficacyLmW, upward:lamp.ufr,
    intensity: ([,,z]) => z>=0 ? lamp.ufr/TAU : cosinePowerIntensity(1-lamp.ufr,exponent,-z)};
  const {typeC} = photometry;
  const table = typeCPhotometry(typeC);
  const a=rad(yawDeg), b=rad(tiltDeg);
  const intensity = ([x,y,z]) => {
    const east = x*Math.cos(a)+y*Math.sin(a), north = y*Math.cos(a)-x*Math.sin(a);
    const localX = east*Math.cos(b)+z*Math.sin(b);
    const localZ = z*Math.cos(b)-east*Math.sin(b);
    return table.intensity(localZ,(Math.atan2(north,localX)+TAU)%TAU);
  };
  if(!diagnostics) return {flux:table.integral,intensity};
  let upward=0, total=0;
  for(let i=0;i<90;i++) for(let j=0;j<180;j++){
    const z=(i+.5)/45-1, r=Math.sqrt(1-z*z), p=TAU*(j+.5)/180;
    const value=intensity([r*Math.cos(p),r*Math.sin(p),z]);
    if(z>0) upward+=value;
    total+=value;
  }
  requireIes(total>0,'Unresolved photometry beam.');
  return {flux:table.integral,intensity,upward:upward/total,quadratureRatio:total*2*TAU/(90*180)};
}
