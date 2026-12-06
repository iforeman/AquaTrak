export const PI =3.141592653589793;

export const CONVERSIONS = {
  CM3_TO_LITRE: 0.001,
  CM3_TO_GALLON: 0.000264172,
  IN3_TO_LITRE: 0.0163871,
  IN3_TO_GALLON: 0.004329,
  LITRE_TO_GALLON: 0.264172,
  GALLON_TO_LITRE: 3.78541,
};

export const DENSITIES = {
  FRESHWATER: 1.0,
  SALTWATER: 1.025,
  SUBSTRATE: 1.5, // kg/L
  FILTER_MEDIA: 0.68, // kg/L
};

export const DISPLACEMENT = {
  INTERNAL_MULTIPLIER: 0.87, // 13% reduction for glass/silicone/basic gear
  HARDWARE_DEFAULT: 0.0,
  DECOR_DEFAULT: 0.0,
  LIVESTOCK_DEFAULT: 0.0,
};

export type Shape =
  | "Rectangle"
  | "Cube"
  | "Hexagon"
  | "Octagon"
  | "Flat-Back-Hexagon"
  | "Cylinder"
  | "Flat-Back-Cylinder"
  | "Corner-Cylinder"
  | "Corner-Pentagon"
  | "L-Shaped"
  | "Corner-Prism"
  | "Bow-Front";

export interface Dimensions {
  length?: number;
  width?: number;
  straight_depth?: number;
  height?: number;
  side?: number;
  radius?: number;
  radius2?: number;
  f_pane?: number;
  e_pane?: number;
  s_side?: number;
  l_side?: number;
  length2?: number;
  width2?: number;
  e_width?: number;
  c_width?: number;
  substrate_depth?: number;
  hardware_displacement?: number;
  decor_displacement?: number;
  livestock_displacement?: number;
}

export type DimKey = keyof Dimensions;
export type LenUnit = "cm" | "inch";
export type VolUnit = "L" | "US Gal";

export interface CalcResults {
  volumeL: number;       // Gross Volume
  realL: number;         // Volume after internal displacement (0.87)
  usefulL: number;       // Volume after internal displacement AND substrate
  netWaterL: number;     // Final volume after all displacements (Hardware, Decor, Livestock)
  volumeGal: number;
  weightEmptyKg: number;
  weightEmptyLbs: number;
  weightFullKg: number;
  weightFullLbs: number;
  glassThicknessMm: number;
  glassThicknessIn: number;
  substrateKg: number;
  substrateLbs: number;
  heaterWatts: number;
  heaterRecommendation: string;
  flowLph: number;
  flowGph: number;
  filterMediaKg: number;
  filterMediaLbs: number;
  lumens: number;
  airPumpLph: number;
  alerts: { type: "warning" | "error" | "info"; message: string; messageImperial: string }[];
}

export function calculateVolume(shape: Shape, dims: Dimensions): number {
  const L = Math.max(0, Number(dims.length || 0));
  const W = Math.max(0, Number(dims.width || 0));
  const H = Math.max(0, Number(dims.height || 0));
  const S = Math.max(0, Number(dims.side || 0));
  const R = Math.max(0, Number(dims.radius || 0));
  const F = Math.max(0, Number(dims.f_pane || 0));
  const SS = Math.max(0, Number(dims.s_side || 0));
  const LS = Math.max(0, Number(dims.l_side || 0));
  const L2 = Math.max(0, Number(dims.length2 || 0));
  const W2 = Math.max(0, Number(dims.width2 || 0));
  const EW = Math.max(0, Number(dims.e_width || 0));
  const CW = Math.max(0, Number(dims.c_width || 0));
  const SD = Math.max(0, Number(dims.straight_depth || 0));

  let vol = 0;

  switch (shape) {
    case "Rectangle":
      vol = L * W * H;
      break;
    case "Cube":
      vol = Math.pow(S || L || 0, 3);
      break;
    case "Hexagon":
      vol = (3 / 2) * Math.sqrt(3) * Math.pow(S, 2) * H;
      break;
    case "Octagon":
      vol = 2 * (1 + Math.sqrt(2)) * Math.pow(S, 2) * H;
      break;
    case "Cylinder":
      vol = PI * Math.pow(R, 2) * H;
      break;
    case "Flat-Back-Cylinder":
      vol = (0.5 * PI * Math.pow(R, 2) + 2 * R * SD) * H; // Half circle + optional rectangle
      break;
    case "Corner-Cylinder":
      vol = (0.25 * PI * Math.pow(R, 2)) * H;
      break;
    case "Corner-Pentagon":
      vol = (LS * LS - 0.5 * Math.pow(LS - SS, 2)) * H;
      break;
    case "L-Shaped":
      if (L2 > L || W > W2) return 0; // An arm cannot exceed the overall size
      vol = (L * W + L2 * (W2 - W)) * H;
      break;
    case "Flat-Back-Hexagon": {
      const inset = (L - F) / 2;
      if (inset < 0 || S < inset) return 0; // Front wider than back, or panes cannot span the inset
      const cornerDepth = Math.sqrt(S * S - inset * inset);
      if (cornerDepth > W) return 0; // Angled panes deeper than the tank
      vol = (L * W - inset * cornerDepth) * H;
      break;
    }
    case "Corner-Prism":
      vol = 0.5 * L * W * H;
      break;
    case "Bow-Front": {
      const ae = L / 2;
      const ed = CW - EW;
      if (ed <= 0) return 0; // MUST have a bow to be a bow-front
      const ce = Math.pow(ae, 2) / ed;
      const ao = (ed + ce) / 2;
      const oe = ao - ed;
      const aob = 2 * Math.atan2(ae, oe);
      const area_segment = (aob * Math.pow(ao, 2)) / 2 - oe * ae;
      vol = (L * EW + area_segment) * H;
      break;
    }
  }

  return vol;
}

export function getGlassThickness(volumeL: number): { mm: number; inches: number } {
  let mm = 3;
  if (volumeL <= 56) mm = 3;
  else if (volumeL <= 113) mm = 4;
  else if (volumeL <= 246) mm = 6;
  else if (volumeL <= 454) mm = 8;
  else if (volumeL <= 832) mm = 10;
  else mm = 12;

  return { mm, inches: mm / 25.4 };
}

export function calculateAll(
  shape: Shape,
  dims: Dimensions,
  units: "cm" | "in" = "cm",
  waterType: "freshwater" | "saltwater" = "freshwater",
  stockingLevel: "low" | "medium" | "high" = "medium",
  roomTemp: "normal" | "cold" = "normal"
): CalcResults | null {
  const rawVol = calculateVolume(shape, dims);
  if (rawVol <= 0) return null;
  
  const conversionFactor = units === "cm" ? CONVERSIONS.CM3_TO_LITRE : CONVERSIONS.IN3_TO_LITRE;
  const volumeL = rawVol * conversionFactor;
  const volumeGal = volumeL * CONVERSIONS.LITRE_TO_GALLON;

  const glass = getGlassThickness(volumeL);
  const density = waterType === "saltwater" ? DENSITIES.SALTWATER : DENSITIES.FRESHWATER;

  const realL = volumeL * DISPLACEMENT.INTERNAL_MULTIPLIER;

  const subD = Math.max(0, Number(dims.substrate_depth || 0));
  const H_ref = shape === "Cube"
    ? Math.max(1, Number(dims.side || dims.length || 1)) // Cube volume is S³; `height` plays no part
    : Math.max(1, Number(dims.height || dims.side || 1));
  const footprintArea = rawVol / H_ref; 
  const substrateVolL = (footprintArea * subD) * conversionFactor;
  
  const usefulL = Math.max(0, realL - substrateVolL);

  const hardwareL = Math.max(0, Number(dims.hardware_displacement || 0));
  const decorL = Math.max(0, Number(dims.decor_displacement || 0));
  const livestockL = Math.max(0, Number(dims.livestock_displacement || 0));
  
  const netWaterL = Math.max(0, usefulL - hardwareL - decorL - livestockL);

  const weightEmptyKg = parseFloat((volumeL * 0.129).toFixed(2));
  const weightEmptyLbs = parseFloat((weightEmptyKg * 2.20462).toFixed(2));
  
  const waterWeightKg = netWaterL * density;
  const substrateKg = parseFloat((substrateVolL * DENSITIES.SUBSTRATE).toFixed(2));
  const substrateLbs = parseFloat((substrateKg * 2.20462).toFixed(2));

  const ratioMap = { low: 75, medium: 50, high: 25 };
  const mediaRatio = ratioMap[stockingLevel];
  const requiredMediaVolumeL = volumeL / mediaRatio;
  const filterMediaKg = parseFloat((requiredMediaVolumeL * DENSITIES.FILTER_MEDIA).toFixed(2));
  const filterMediaLbs = parseFloat((filterMediaKg * 2.20462).toFixed(2));

  const weightFullKg = parseFloat((weightEmptyKg + waterWeightKg + substrateKg + filterMediaKg).toFixed(2));
  const weightFullLbs = parseFloat((weightFullKg * 2.20462).toFixed(2));

  let heaterRatio = volumeL > 380 ? 0.8 : 1.0;
  if (roomTemp === "cold") heaterRatio = 2.0;
  const heaterWatts = Math.round(volumeL * 1.5 * heaterRatio);
  const heaterRecommendation = heaterWatts > 150 
    ? `2 x ${Math.round(heaterWatts / 2)}W (${heaterWatts}W total)`
    : `${heaterWatts}W`;

  const turnoverMap = { low: 5, medium: 7, high: 10 };
  const turnoverMultiplier = turnoverMap[stockingLevel];
  const recommendedFlowRateLPH = (volumeL * turnoverMultiplier) * 1.20;
  
  const flowLph = parseFloat(recommendedFlowRateLPH.toFixed(2));
  const flowGph = parseFloat((flowLph * CONVERSIONS.LITRE_TO_GALLON).toFixed(2));

  const lumens = Math.round(volumeL * 10);
  const airPumpLph = parseFloat(volumeL.toFixed(2));

  const inBothUnits = (text: (weight: string) => string) => ({
    message: text(`${Math.round(weightFullKg)}kg`),
    messageImperial: text(`${Math.round(weightFullLbs)}lbs`),
  });

  const alerts: CalcResults["alerts"] = [];
  if (weightFullKg > 150) {
    alerts.push({
      type: "warning",
      ...inBothUnits(weight => `Weight Warning: ~${weight}. Verify stand rating.`),
    });
  }
  if (weightFullKg > 250) {
    alerts.push({
      type: "error",
      ...inBothUnits(weight => `Critical Load: ${weight} exceeds typical floor rating.`),
    });
  }

  return {
    volumeL,
    realL,
    usefulL,
    netWaterL,
    volumeGal,
    weightEmptyKg,
    weightEmptyLbs,
    weightFullKg,
    weightFullLbs,
    glassThicknessMm: glass.mm,
    glassThicknessIn: glass.inches,
    substrateKg,
    substrateLbs,
    heaterWatts,
    heaterRecommendation,
    flowLph,
    flowGph,
    filterMediaKg,
    filterMediaLbs,
    lumens,
    airPumpLph,
    alerts,
  };
}

export function parseDims(raw: Partial<Record<DimKey, string>>, volUnit: VolUnit = "L"): Dimensions {
  const dims: Dimensions = {};
  for (const [key, value] of Object.entries(raw)) {
    const n = parseFloat(value) || 0;
    dims[key as DimKey] = key.endsWith("_displacement") && volUnit === "US Gal" ? n * CONVERSIONS.GALLON_TO_LITRE : n;
  }
  return dims;
}

const SPEC_DELIMITER = "\n\n--- Engineering Specifications (Overwrites Below) ---";

export function buildSpecNotes(results: CalcResults, notes = ""): string {
  const stats = `\n\u2022 Gross Volume: ${results.volumeL.toFixed(1)} L
\u2022 Useful Volume: ${results.usefulL.toFixed(1)} L
\u2022 Net Water Volume: ${results.netWaterL.toFixed(1)} L
\u2022 Recommended Flow: ${results.flowLph.toFixed(0)} LPH
\u2022 Required Bio-Media: ${results.filterMediaKg}kg
\u2022 Recommended Heater: ${results.heaterRecommendation}`;
  const alerts = results.alerts.length > 0 ? "\n\n" + results.alerts.map(a => a.message).join("\n") : "";
  return `${(notes.split(SPEC_DELIMITER)[0] ?? '').trim()}${SPEC_DELIMITER}${stats}${alerts}`;
}
