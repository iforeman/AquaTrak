export const TANK_CAPS = [
  { maxLitres: 40, multiplier: 1.15 },
  { maxLitres: 100, multiplier: 1.25 },
  { maxLitres: 250, multiplier: 1.30 },
  { maxLitres: Infinity, multiplier: 1.35 }
];

export const FLOW_DERATE = {
  sponge: 0.50,
  internal: 0.55,
  hob: 0.55,
  canister: 0.65,
  sump: 0.70,
  unknown: 0.60
};

export const MEDIA_LEVEL = {
  stock: 1.00,
  someExtra: 1.04,
  highBio: 1.08
};

export const MATURITY = {
  newOrUnsure: 0.90,
  mature: 1.00
};

export const FILTERS_COUNT = {
  one: 1.00,
  two: 1.12,
  threePlus: 1.18
};

export const FILTER_TYPE = {
  sponge: 0.98,
  internal: 1.00,
  hob: 1.03,
  canister: 1.10,
  sump: 1.15,
  unknown: 1.00
};

export const TURNOVER_BANDS = [
  { min: 0, max: 4, multiplier: 1.00 },
  { min: 4, max: 6, multiplier: 1.08 },
  { min: 6, max: 8, multiplier: 1.15 },
  { min: 8, max: 10, multiplier: 1.20 },
  { min: 10, max: Infinity, multiplier: 1.22 }
];

export const OVERRIDE_CAP = 3.0;

export function lookupTankCapMax(litres: number): number {
  for (const cap of TANK_CAPS) {
    if (litres < cap.maxLitres) {
      return cap.multiplier;
    }
  }
  return TANK_CAPS[TANK_CAPS.length - 1]!.multiplier; // in range: TANK_CAPS is a fixed non-empty table
}

export function lookupTurnoverBand(turnoverXph: number): number {
  for (const band of TURNOVER_BANDS) {
    if (turnoverXph >= band.min && turnoverXph < band.max) {
      return band.multiplier;
    }
  }
  return TURNOVER_BANDS[TURNOVER_BANDS.length - 1]!.multiplier; // in range: TURNOVER_BANDS is a fixed non-empty table
}

export function computeFiltrationMultiplier(litres: number, config: {
  simpleMode?: boolean;
  filterType?: keyof typeof FLOW_DERATE;
  ratedFlowLph?: number;
  filters?: Array<{
    ratedFlowLph?: number;
    filterType?: keyof typeof FLOW_DERATE;
  }>;
  mediaLevel?: keyof typeof MEDIA_LEVEL;
  maturity?: keyof typeof MATURITY;
  filtersCount?: keyof typeof FILTERS_COUNT;
}): number {
  const {
    simpleMode = true,
    filterType,
    ratedFlowLph,
    filters,
    mediaLevel = 'stock',
    maturity = 'newOrUnsure',
    filtersCount = 'one',
  } = config;

  let capMax = lookupTankCapMax(litres);

  if (capMax > OVERRIDE_CAP) {
    capMax = OVERRIDE_CAP;
  }

  if (simpleMode) {
    const mCount = FILTERS_COUNT[filtersCount] ?? 1.00;
    const mType = (filterType ? FILTER_TYPE[filterType] : undefined) ?? 1.00; // Default to 'unknown'
    const mMedia = MEDIA_LEVEL[mediaLevel] ?? 1.00;
    const mMaturity = MATURITY[maturity] ?? 1.00;

    const mRaw = mCount * mType * mMedia * mMaturity;
    return Math.min(Math.max(mRaw, 1.0), capMax);
  }

  const useFilters = Array.isArray(filters) && filters.length > 0;
  let effectiveFlowLph = 0;
  if (useFilters) {
    for (const f of filters) {
      effectiveFlowLph += (Number(f.ratedFlowLph) || 0) * (FLOW_DERATE[f.filterType || 'unknown'] ?? 0.60);
    }
  } else {
    if (typeof ratedFlowLph !== 'number') {
      throw new Error("ratedFlowLph is required in advanced mode");
    }
    effectiveFlowLph = ratedFlowLph * (FLOW_DERATE[filterType || 'unknown'] ?? 0.60);
  }

  const turnoverXph = litres > 0 ? effectiveFlowLph / litres : 0;
  const turnoverMult = lookupTurnoverBand(turnoverXph);
  const mMedia = MEDIA_LEVEL[mediaLevel] ?? 1.00;
  const mMaturity = MATURITY[maturity] ?? 1.00;

  let mRaw = turnoverMult * mMedia * mMaturity;
  return Math.min(Math.max(mRaw, 1.0), capMax);
}

export type MediaLevel = keyof typeof MEDIA_LEVEL;
export type Maturity = keyof typeof MATURITY;
export type FilterType = keyof typeof FLOW_DERATE;
export type FiltersCount = keyof typeof FILTERS_COUNT;

export interface OverrideSpec {
  enabled: boolean;
  multiplier: number;
}

export interface FiltrationConfig {
  simpleMode: boolean;
  filterType: FilterType;
  mediaLevel: MediaLevel;
  maturity: Maturity;
  ratedFlowLph: number;
  watts?: number;
  override: OverrideSpec;
}

export function defaultFiltrationConfig(): FiltrationConfig {
  return {
    simpleMode: true,
    filterType: 'unknown',
    mediaLevel: 'stock',
    maturity: 'newOrUnsure',
    ratedFlowLph: 0,
    override: { enabled: false, multiplier: 1.0 },
  };
}

export function resolveFiltrationMultiplier(
  litres: number,
  config: FiltrationConfig | null,
): number {
  if (!config) return 1.0;
  if (config.override?.enabled) {
    return Math.min(Math.max(config.override.multiplier, 1.0), OVERRIDE_CAP);
  }
  const advanced = config.simpleMode === false && Number.isFinite(config.ratedFlowLph);
  return computeFiltrationMultiplier(litres, {
    simpleMode: !advanced,
    filterType: config.filterType,
    ratedFlowLph: advanced ? config.ratedFlowLph : undefined,
    mediaLevel: config.mediaLevel,
    maturity: config.maturity,
  });
}

export interface VendorFiltrationSimpleInput {
  filtersCount: keyof typeof FILTERS_COUNT;
  mainFilterType: keyof typeof FILTER_TYPE;
  mediaLevel: keyof typeof MEDIA_LEVEL;
  maturity: keyof typeof MATURITY;
}

export interface VendorFiltrationAdvancedInput {
  filters: Array<{
    ratedFlowLph?: number;
    filterType?: keyof typeof FLOW_DERATE;
  }>;
  mediaLevel?: keyof typeof MEDIA_LEVEL;
  maturity?: keyof typeof MATURITY;
}

export interface VendorFiltrationConfig {
  isSimpleMode?: boolean;
  simpleInput?: VendorFiltrationSimpleInput | null;
  advancedInput?: VendorFiltrationAdvancedInput | null;
  overrideEnabled?: boolean;
  overrideMultiplier?: number | null;
}

export function vendorFiltrationMultiplier(
  tankVolumeLitres: number,
  _baseAllowedBioload: number,
  config: VendorFiltrationConfig | null,
): number {
  if (!config) return 1.0;

  if (config.overrideEnabled && config.overrideMultiplier != null) {
    return Math.min(Math.max(Number(config.overrideMultiplier), 1.0), OVERRIDE_CAP);
  }

  if (config.isSimpleMode && config.simpleInput) {
    const si = config.simpleInput;
    return computeFiltrationMultiplier(tankVolumeLitres, {
      simpleMode: true,
      filtersCount: si.filtersCount,
      filterType: si.mainFilterType,
      mediaLevel: si.mediaLevel,
      maturity: si.maturity,
    });
  }

  if (!config.isSimpleMode && config.advancedInput) {
    const ai = config.advancedInput;
    return computeFiltrationMultiplier(tankVolumeLitres, {
      simpleMode: false,
      filters: ai.filters ?? [],
      ratedFlowLph: 0,
      mediaLevel: ai.mediaLevel,
      maturity: ai.maturity,
    });
  }

  return 1.0;
}