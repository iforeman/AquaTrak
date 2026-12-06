import type { ReactNode } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { bubbleEstimate, co2Advice, CO2_CAVEAT } from "../lib/co2";

const ADVICE_TEXT = {
  low: "Below the 20–30 ppm target",
  target: "In the 20–30 ppm target",
  high: "Above target: watch your fish",
  danger: "Too high: reduce CO₂ and add air now",
} as const;

const Row = ({ label, value }: { label: string; value: ReactNode }) => (
  <>
    <dt className="text-[var(--neu-text-muted)]">{label}</dt>
    <dd className="text-right font-semibold tabular-nums text-[var(--neu-text)]">
      {value}
    </dd>
  </>
);

export function Co2EstimatorView({
  litres,
  volumeText,
  ppm,
}: {
  litres: number;
  volumeText: string;
  ppm: number | null;
}) {
  const est = bubbleEstimate(litres);
  const advice = co2Advice(ppm);

  return (
    <Card>
      <CardHeader>
        <CardTitle>CO₂ estimator</CardTitle>
      </CardHeader>
      <CardContent>
        {est ? (
          <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-sm">
            <Row label="Tank capacity" value={volumeText} />
            <Row label="Start at" value={`${est.startBpm} bubbles/min`} />
            <Row label="Guide ceiling" value={`${est.guideBpm} bubbles/min`} />
            {ppm !== null && (
              <Row
                label="Estimated CO₂ from pH and KH"
                value={
                  <>
                    {ppm} ppm
                    {advice && (
                      <span className="font-normal text-[var(--neu-text-muted)]">
                        {` — ${ADVICE_TEXT[advice]}`}
                      </span>
                    )}
                  </>
                }
              />
            )}
          </dl>
        ) : (
          <p className="text-sm text-[var(--neu-text-muted)]">
            Set this tank's size to get an estimate.
          </p>
        )}
        {ppm !== null && (
          <p className="text-sm text-[var(--neu-text-muted)]">{CO2_CAVEAT}</p>
        )}
        <p className="text-sm text-[var(--neu-text-muted)]">
          Bubble size varies with your equipment. Start low, raise slowly, and
          confirm with a drop checker.
        </p>
      </CardContent>
    </Card>
  );
}

export default Co2EstimatorView;
