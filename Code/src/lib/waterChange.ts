export const MAX_FRACTION = 0.9;
export const SPLIT_THRESHOLD = 0.5;

export function afterChange(current: number, tap: number, fraction: number): number {
  return current * (1 - fraction) + tap * fraction;
}

export function fractionForTarget(current: number, target: number, tap: number): number | null {
  if (current <= target) return 0; // already at or below target: no change needed
  if (target <= tap) return null; // tap water can never bring the tank down to the target
  const raw = (current - target) / (current - tap);
  return Math.min(MAX_FRACTION, Math.max(0, raw));
}

export interface WaterChangeInput {
  current: number; // current tank nitrate, ppm
  tap: number; // tap water nitrate, ppm
  target: number; // desired nitrate, ppm
  litres: number; // tank volume
}

export interface WaterChangePlan {
  fraction: number; // clamped to [0, MAX_FRACTION]
  litres: number; // litres of tap water to add (fraction * tank volume)
  postNitrate: number; // nitrate after the change, ppm
  split: boolean; // true when the single change would exceed SPLIT_THRESHOLD
  splitFraction: number | null; // fraction for each of two equal passes, when split
}

export function planWaterChange(input: WaterChangeInput): WaterChangePlan | null {
  const { current, tap, target, litres } = input;
  const fraction = fractionForTarget(current, target, tap);
  if (fraction == null) return null;

  const split = fraction > SPLIT_THRESHOLD;
  const splitFraction = split ? 1 - Math.sqrt(1 - fraction) : null;

  return {
    fraction,
    litres: fraction * litres,
    postNitrate: afterChange(current, tap, fraction),
    split,
    splitFraction,
  };
}
