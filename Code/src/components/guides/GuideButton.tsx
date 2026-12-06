import { useState } from 'react';
import * as dialog from '../ui/dialog';
import { Button } from '../ui/button';

export const GUIDES = {
  filter: { label: 'Filter guide', alt: 'Aquarium filter guide: how filters work (mechanical, biological, chemical), the types of filter, and tips for choosing and maintaining one.' },
  oxygen: { label: 'Oxygen guide', alt: 'Aquarium oxygen guide: how oxygen gets into the water, when a tank needs an air pump or air stone, choosing a pump by tank size, and signs of low oxygen.' },
  'tap-water': { label: 'Tap water guide', alt: 'Using tap water in an aquarium: treat chlorine and chloramine with conditioner, never use hot or softened water, remineralise RO water, and top up slowly.' },
  stocking: { label: 'Stocking guide', alt: 'Aquarium stocking limits: why they matter, stocking by adult size and shoal size, and example stocking for 20, 40 and 75 litre tanks, adding fish 2–3 weeks apart.' },
  disease: { label: 'Disease guide', alt: 'Disease prevention and treatment: maintenance, quarantining new fish for 2–4 weeks, signs of white spot, fin rot and velvet, and treatment rules.' },
  'healthy-tank': { label: 'Healthy tank guide', alt: 'Maintaining a healthy aquarium: filtration and circulation, regular water testing, the nitrogen cycle, and controlling algae.' },
  'fish-types': { label: 'Fish types guide', alt: 'Types of tropical fish: community fish, schooling fish in groups of 6 or more, bottom dwellers, and semi-aggressive fish.' },
  feeding: { label: 'Feeding guide', alt: 'Feeding tropical fish: nutrition, food types, feeding once or twice a day with a fasting day, portion size, and the needs of herbivores, omnivores and carnivores.' },
  setup: { label: 'Setup guide', alt: 'Setting up a tropical aquarium: tank size and shape, equipment, water parameters, and substrate, decoration and lighting.' },
  breeding: { label: 'Breeding guide', alt: 'Breeding tropical fish: breeding conditions, pair selection and a breeding tank, rearing and feeding fry, and the challenges.' },
} as const;

export type GuideKey = keyof typeof GUIDES;

export const guideSrc = (key: GuideKey) => `/guides/${key}.webp`;

export function GuideButton({ guide }: { guide: GuideKey }) {
  const [open, setOpen] = useState(false);
  const { label, alt } = GUIDES[guide];
  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>{label}</Button>
      <dialog.Dialog open={open} onOpenChange={setOpen}>
        <dialog.DialogContent className="w-[calc(100%-2rem)] max-w-6xl sm:max-w-6xl max-h-[95dvh] overflow-y-auto p-3">
          <dialog.DialogTitle className="sr-only">{label}</dialog.DialogTitle>
          <img src={guideSrc(guide)} alt={alt} className="h-auto w-full rounded-[var(--neu-radius)]" />
        </dialog.DialogContent>
      </dialog.Dialog>
    </>
  );
}
