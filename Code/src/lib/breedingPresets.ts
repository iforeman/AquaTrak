import type { BreedingType, FryStage, Intervention, SpawnTrigger } from "./breeding";

export interface Span {
  min: number;
  max: number;
  unit: "hours" | "days";
  note?: string;
}

export interface BreedingPreset {
  id: string;
  label: string;
  breedingType: BreedingType;
  conditioning: string;
  triggers: SpawnTrigger[];
  triggerNotes?: string;
  hatch?: Span;
  freeSwimming?: Span;
  gestation?: Span;
  defaultIntervention?: Intervention;
  defaultAntifungal?: string;
  interventionNote?: string;
  feedingStages: { stage: FryStage; foods: string[] }[];
}

export const BREEDING_PRESETS: BreedingPreset[] = [
  {
    id: "bristlenose_hypancistrus",
    label: "Bristlenose / Hypancistrus plecos",
    breedingType: "Cave_Spawner",
    conditioning: "Condition on high-protein foods (bloodworms, shrimp, sinking wafers) with pristine, well-oxygenated water and a cave per pair.",
    triggers: ["Cool_Water_Change", "TDS_Drop_RO_Water", "Barometric_Pressure_Drop", "Flow_Increase", "Cave_Added"],
    triggerNotes: "Cool water change of 3–5°C drop, lower TDS with RO water, extra flow.",
    hatch: { min: 4, max: 6, unit: "days", note: "at 27°C" },
    freeSwimming: { min: 10, max: 14, unit: "days", note: "after the yolk sac is absorbed" },
    defaultIntervention: "Left_With_Parents",
    interventionNote: "The male guards the cave; leave the eggs with him, or move them to a tumbler if he abandons them.",
    feedingStages: [
      { stage: "Yolk_Sac_Absorption", foods: ["No feeding (yolk sac)"] },
      { stage: "Stage_2_Live_Micro_Foods", foods: ["Baby brine shrimp", "Microworms"] },
      { stage: "Stage_3_Weaning_To_Crushed_Dry", foods: ["Crushed sinking wafers", "Blanched zucchini"] },
      { stage: "Stage_4_Juvenile_Standard_Diet", foods: ["Sinking wafers", "Bloodworms"] },
    ],
  },
  {
    id: "dwarf_shrimp",
    label: "Dwarf shrimp (Neocaridina / Caridina)",
    breedingType: "Invertebrate_Berried",
    conditioning: "Stable parameters, mature biofilm and mosses, varied diet of algae wafers, leaves and mineral foods.",
    triggers: ["Warm_Water_Change", "Live_Food_Spike", "Almond_Leaves_Tannins"],
    triggerNotes: "Small warm water change after a moult; no larval stage, fully formed fry.",
    gestation: { min: 25, max: 32, unit: "days", note: "berried female; no larval stage, fully formed fry" },
    defaultIntervention: "Left_With_Parents",
    feedingStages: [
      { stage: "Stage_1_Infusoria_Liquid", foods: ["Biofilm", "Powdered spirulina"] },
      { stage: "Stage_3_Weaning_To_Crushed_Dry", foods: ["Crushed shrimp pellets", "Baby shrimp food"] },
      { stage: "Stage_4_Juvenile_Standard_Diet", foods: ["Shrimp pellets", "Catappa leaves"] },
    ],
  },
  {
    id: "corydoras",
    label: "Corydoras catfish",
    breedingType: "Egg_Depositor",
    conditioning: "Feed live and frozen foods heavily for several weeks, keep a group with more males than females.",
    triggers: ["Cool_Water_Change", "Barometric_Pressure_Drop", "TDS_Drop_RO_Water", "Live_Food_Spike"],
    triggerNotes: "Large cool water change, 3–5°C drop, with RO water.",
    hatch: { min: 3, max: 5, unit: "days", note: "at 24–26°C" },
    defaultIntervention: "Pulled_Eggs_To_Breeder_Box",
    defaultAntifungal: "Methylene Blue",
    interventionNote: "Move the eggs to a breeder box with an antifungal and gentle aeration.",
    feedingStages: [
      { stage: "Yolk_Sac_Absorption", foods: ["No feeding (yolk sac)"] },
      { stage: "Stage_2_Live_Micro_Foods", foods: ["Baby brine shrimp", "Microworms"] },
      { stage: "Stage_3_Weaning_To_Crushed_Dry", foods: ["Crushed flakes", "Crushed sinking wafers"] },
      { stage: "Stage_4_Juvenile_Standard_Diet", foods: ["Micro pellets", "Frozen bloodworms"] },
    ],
  },
  {
    id: "betta_splendens",
    label: "Betta splendens",
    breedingType: "Bubble_Nester",
    conditioning: "Condition the pair apart, in sight of each other, on live and frozen foods; use a shallow, warm, still tank.",
    triggers: ["Warm_Water_Change", "Almond_Leaves_Tannins", "Live_Food_Spike"],
    triggerNotes: "Warm, still water with floating leaves for the bubble nest.",
    hatch: { min: 24, max: 36, unit: "hours", note: "at 27°C" },
    freeSwimming: { min: 2, max: 3, unit: "days", note: "after hatching" },
    defaultIntervention: "Parents_Removed",
    interventionNote: "Remove the female after spawning, the male after the fry are free swimming.",
    feedingStages: [
      { stage: "Yolk_Sac_Absorption", foods: ["No feeding (yolk sac)"] },
      { stage: "Stage_1_Infusoria_Liquid", foods: ["Infusoria", "Liquid fry food"] },
      { stage: "Stage_2_Live_Micro_Foods", foods: ["Baby brine shrimp", "Microworms"] },
      { stage: "Stage_4_Juvenile_Standard_Diet", foods: ["Crushed flakes", "Micro pellets"] },
    ],
  },
  {
    id: "african_mouthbrooder",
    label: "African mouthbrooder (mbuna / haps)",
    breedingType: "Mouthbrooder",
    conditioning: "Keep a harem with one male and several females, well fed on spirulina-rich cichlid pellets.",
    triggers: ["Warm_Water_Change", "Cave_Added", "Photoperiod_Change"],
    triggerNotes: "Stable warm water and a flat rock or cave for display.",
    gestation: { min: 18, max: 24, unit: "days", note: "female holds eggs and fry in her mouth" },
    defaultIntervention: "Stripped_Mouthbrooder",
    interventionNote: "Optionally strip the female and tumble the eggs to raise more fry.",
    feedingStages: [
      { stage: "Yolk_Sac_Absorption", foods: ["No feeding (yolk sac)"] },
      { stage: "Stage_2_Live_Micro_Foods", foods: ["Baby brine shrimp", "Crushed flakes"] },
      { stage: "Stage_4_Juvenile_Standard_Diet", foods: ["Cichlid pellets", "Spirulina flakes"] },
    ],
  },
  {
    id: "livebearer",
    label: "Livebearer (guppy / platy / molly)",
    breedingType: "Livebearer",
    conditioning: "Feed a varied diet with live and frozen foods, keep two or three females per male.",
    triggers: ["Warm_Water_Change", "Spawning_Mop_Added", "Live_Food_Spike"],
    triggerNotes: "Warm, clean water; add a spawning mop or dense plants for the fry to hide in.",
    gestation: { min: 24, max: 30, unit: "days", note: "fully formed fry" },
    defaultIntervention: "Parents_Removed",
    interventionNote: "Move the female to a breeder box before birth, or remove her after the fry drop.",
    feedingStages: [
      { stage: "Stage_2_Live_Micro_Foods", foods: ["Baby brine shrimp", "Microworms"] },
      { stage: "Stage_3_Weaning_To_Crushed_Dry", foods: ["Crushed flakes", "Powdered fry food"] },
      { stage: "Stage_4_Juvenile_Standard_Diet", foods: ["Flakes", "Micro pellets"] },
    ],
  },
  {
    id: "egg_scatterer",
    label: "Egg scatterer (danio / tetra / barb)",
    breedingType: "Egg_Scatterer",
    conditioning: "Condition males and females apart on live and frozen foods for one to two weeks.",
    triggers: ["Cool_Water_Change", "Warm_Water_Change", "Photoperiod_Change", "Spawning_Mop_Added"],
    triggerNotes: "Spawn at dawn in a tank with marbles, a mesh or a mop to protect the eggs.",
    hatch: { min: 24, max: 48, unit: "hours", note: "at 26°C" },
    freeSwimming: { min: 3, max: 5, unit: "days", note: "after hatching" },
    defaultIntervention: "Parents_Removed",
    interventionNote: "Remove the parents straight after spawning, they eat the eggs.",
    feedingStages: [
      { stage: "Yolk_Sac_Absorption", foods: ["No feeding (yolk sac)"] },
      { stage: "Stage_1_Infusoria_Liquid", foods: ["Infusoria", "Liquid fry food"] },
      { stage: "Stage_2_Live_Micro_Foods", foods: ["Baby brine shrimp", "Microworms"] },
      { stage: "Stage_3_Weaning_To_Crushed_Dry", foods: ["Crushed flakes"] },
    ],
  },
];

export function presetById(id: string): BreedingPreset | undefined {
  return BREEDING_PRESETS.find((p) => p.id === id);
}
