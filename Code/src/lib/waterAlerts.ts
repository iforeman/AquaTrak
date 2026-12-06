import { freeAmmonia, nh3Level, NH3_LABEL } from "./ammonia";
import { rangeFor } from "./waterRanges";

const NITRITE_DANGER = rangeFor("nitrite")?.cautionMax ?? 0.25;

export const COPPER_TOXIC = 0.072;

export interface WaterAlert {
  key: string;
  level: "caution" | "danger";
  text: string;
}

export function redfield(
  nitrate: number | null,
  phosphate: number | null,
): number | null {
  if (
    nitrate == null ||
    phosphate == null ||
    nitrate <= 0 ||
    phosphate <= 0
  ) {
    return null;
  }
  return Math.round(((nitrate * 0.625) / phosphate) * 10) / 10;
}

export type Co2Grade = "very_low" | "low" | "ok" | "high" | "toxic";

export function co2Grade(ppm: number): Co2Grade {
  if (ppm < 12) return "very_low";
  if (ppm < 20) return "low";
  if (ppm < 30) return "ok";
  if (ppm < 40) return "high";
  return "toxic";
}

export interface WaterReadingLike {
  nitrite?: number | null;
  nitrate?: number | null;
  phosphate?: number | null;
  co2?: number | null;
  ph?: number | null;
  iron?: number | null;
  copper?: number | null;
  ammonia?: number | null;
  temperature?: number | null;
}

const N = (x: number) => x.toFixed(4);
const RR = (x: number) => x.toFixed(1);

export function waterAlerts(r: WaterReadingLike): WaterAlert[] {
  const out: WaterAlert[] = [];

  if (r.nitrite != null && r.nitrite > NITRITE_DANGER) {
    out.push({
      key: "nitrite",
      level: "danger",
      text: `Nitrite over ${NITRITE_DANGER} ppm may be dangerous for your fish.`,
    });
  }

  if (r.nitrate != null && r.nitrate > 20) {
    out.push({
      key: "nitrate",
      level: "caution",
      text: "Nitrate over 20 ppm may be dangerous for your fish.",
    });
  }

  if (r.co2 != null) {
    if (r.co2 > 30) {
      out.push({
        key: "co2_high",
        level: "danger",
        text: "CO2 over 30 ppm may be dangerous for your fish.",
      });
    } else if (r.co2 < 12) {
      out.push({
        key: "co2_low",
        level: "caution",
        text: "CO2 under 12 ppm may be too low for plants.",
      });
    } else if (r.co2 < 20) {
      out.push({
        key: "co2_too_low",
        level: "caution",
        text: "CO2 under 20 ppm may be too low for some plants.",
      });
    }
  }

  const nh3 = freeAmmonia(r.ammonia ?? null, r.ph ?? null, r.temperature ?? null);
  if (nh3 != null) {
    const lvl = nh3Level(nh3);
    if (lvl === "alert" || lvl === "alarm") {
      out.push({
        key: "nh3",
        level: "caution",
        text: `Free ammonia ${N(nh3)} ppm: ${NH3_LABEL[lvl]}.`,
      });
    } else if (lvl === "toxic" || lvl === "deadly") {
      out.push({
        key: "nh3",
        level: "danger",
        text: `Free ammonia ${N(nh3)} ppm: ${NH3_LABEL[lvl]}.`,
      });
    }
  }

  if (r.ph != null) {
    if (r.ph < 4.5 || r.ph > 9) {
      out.push({
        key: "ph_extreme",
        level: "danger",
        text: "pH outside 4.5-9 is very dangerous for your fish.",
      });
    } else if (r.ph > 8.5) {
      out.push({
        key: "ph_high",
        level: "caution",
        text: "pH over 8.5 suits only marine or special biotope tanks.",
      });
    } else if (r.ph < 5) {
      out.push({
        key: "ph_low",
        level: "caution",
        text: "pH under 5 suits only some species.",
      });
    }
  }

  if (r.iron != null && r.iron > 0.2) {
    out.push({
      key: "iron",
      level: "caution",
      text: "Iron over 0.2 ppm may be dangerous for some fish.",
    });
  }

  if (r.copper != null && r.copper > COPPER_TOXIC) {
    out.push({
      key: "copper",
      level: "danger",
      text: "Copper over 0.072 ppm is toxic to shrimp and snails.",
    });
  }

  const rr = redfield(r.nitrate ?? null, r.phosphate ?? null);
  if (rr != null) {
    if (rr > 22) {
      out.push({
        key: "redfield_high",
        level: "caution",
        text: `Redfield ratio ${RR(rr)}: over 22 can lead to green algae.`,
      });
    }
    if (rr < 10) {
      out.push({
        key: "redfield_low",
        level: "caution",
        text: `Redfield ratio ${RR(rr)}: under 10 can lead to blue-green algae.`,
      });
    }
  }

  return out;
}
