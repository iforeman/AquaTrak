import { Link, useParams } from "react-router-dom";
import SosRunner from "../components/SosRunner";
import { FluidContainer, PageHeader } from "../components/ui/page";
import type { Bundle } from "../lib/sos";
import tankJson from "../data/vendor/sos-tank.json";
import axoJson from "../data/vendor/sos-axolotl.json";
import { GuideButton } from '../components/guides/GuideButton';

const BUNDLES: Record<string, Bundle> = {
  tank: tankJson as unknown as Bundle,
  axolotl: axoJson as unknown as Bundle,
};

const TITLES: Record<string, string> = {
  tank: "Tank SOS",
  axolotl: "Axolotl SOS",
};

export const Sos = () => {
  const { kind } = useParams<{ kind: string }>();
  const bundle = kind ? BUNDLES[kind] : undefined;

  if (!bundle) {
    return (
      <FluidContainer>
        <PageHeader title="SOS" />
        <div className="neu-raised p-4">
          <p className="text-sm text-muted-foreground">
            No SOS tree for “{kind ?? ""}”.
          </p>
        </div>
      </FluidContainer>
    );
  }

  return (
    <FluidContainer>
      <PageHeader
        title={TITLES[kind!] ?? "SOS"}
        actions={kind === "tank" ? <GuideButton guide="disease" /> : undefined}
        toolbar={
          <div className="flex gap-2">
            {Object.entries(TITLES).map(([k, title]) => (
              <Link
                key={k}
                to={`/sos/${k}`}
                aria-current={k === kind ? "page" : undefined}
                className="neu-btn text-sm font-medium"
              >
                {title}
              </Link>
            ))}
          </div>
        }
      />
      <SosRunner key={kind} bundle={bundle} />
    </FluidContainer>
  );
};
