import { Stethoscope, Siren, Sprout, Ruler, Sparkles, Handshake, Droplets, TestTube, FlaskConical, Calculator } from 'lucide-react';
import HubPage from '../components/HubPage';

export default function ToolsHub() {
  return (
    <HubPage
      title="Tools & Calculators"
      sections={[
        {
          title: 'Health & Diagnostics',
          tools: [
            { to: '/diagnose', label: 'Diagnose', Icon: Stethoscope, subtitle: 'Diagnose from a fish photo', description: 'Upload a photo of a sick fish and get the likely disease, parasite or injury, with what to do next.' },
            { to: '/sos/tank', label: 'SOS', Icon: Siren, iconClass: 'text-[var(--neu-bad)]', subtitle: 'Emergency step-by-step help', description: 'Answer a few quick questions about what you are seeing (fish dying, what changed, when you last tested ammonia and nitrite) and get the likely cause and what to do right now. Separate guides for tanks and axolotls.' },
            { to: '/algae', label: 'Algae', Icon: Sprout, subtitle: 'Identify and remove algae', description: 'Identify your algae with a short question guide, then read the full guide for each type, with photos and how to get rid of it.' },
          ],
        },
        {
          title: 'Water & Dosing',
          tools: [
            { to: '/tools/fertiliser', label: 'Fertiliser', Icon: FlaskConical, subtitle: 'Plant fertiliser dosing', description: 'Work out macro and micro fertiliser doses for a planted aquarium from its water volume, the compound you use and your dosing method.' },
            { to: '/water/tap', label: 'Tap water', Icon: Droplets, subtitle: 'Tap water vs your tank', description: 'Record your tap water\'s ammonia, nitrite, nitrate, pH, KH and GH, fresh and after standing 24 hours, and compare it side by side with your tank.' },
            { to: '/water/kits', label: 'Test kits', Icon: TestTube, subtitle: 'Your test strip colours', description: 'Choose the test strip kit you use and fine-tune each pad\'s colour steps, so a scanned strip in Water test reads correctly.' },
            { to: '/tools/calculators', label: 'Calculators', Icon: Calculator, subtitle: 'Heater, flow, CO2 and units', description: 'Quick calculators: heater wattage for your tank, filter flow, CO2 from pH and KH (or either from the other two), and a converter for length, volume, mass, temperature and hardness.' },
          ],
        },
        {
          title: 'Tank & Stocking Planning',
          tools: [
            { to: '/tools/tank-size', label: 'Tank size', Icon: Ruler, subtitle: 'How much more stock fits', description: 'Pick or enter a tank and see how much more stock it can take, from its volume, your planting level and the fish already in it, with a clean-up crew suggestion.' },
            { to: '/tools/help-me-choose', label: 'Help me choose', Icon: Sparkles, subtitle: 'A setup matched to you', description: 'Answer a few questions, starting with your tank size, and get a matched setup: what to keep, the equipment you will need, a 6-month timeline and why it matched.' },
            { to: '/tools/compat', label: 'Compatibility', Icon: Handshake, subtitle: 'Who can live together', description: 'Check whether fish and invertebrates can live together: temperament, the overlap of their water parameters and their adult size side by side.' },
          ],
        },
      ]}
    />
  );
}
