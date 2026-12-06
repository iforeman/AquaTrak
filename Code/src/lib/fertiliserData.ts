// Fertiliser data copied from Nyagua 5.2.2 (data/Solutions.java), the newer copy of pafcalc's tables.

export const ELEMENTS = ["NO3", "PO4", "K", "Ca", "Mg", "Fe", "Mn", "B", "Cu", "Mo", "Cl", "S", "Zn", "gH"] as const;
export type Element = (typeof ELEMENTS)[number];

export interface Compound {
  formula: string;
  name: string;
  k: Partial<Record<Element, number>>;
  solubility: number;
  target: Element;
  composition: Record<string, number>;
}

export const COMPOUNDS: Compound[] = [
  { formula: "(CaSO4)2.H2O", name: "Calcium Sulfate Dihydrate", k: { Ca: 0.2761079352 }, solubility: 2.4, target: "Ca", composition: { H: 0.6944, O: 49.6023, Ca: 27.6118, S: 22.0914 } },
  { formula: "Ca(NO3)2.4(H2O)", name: "Calcium Nitrate Tetrahydrate", k: { NO3: 0.5251123221, Ca: 0.1697000101 }, solubility: 121, target: "Ca", composition: { Ca: 16.9716, H: 3.4146, O: 67.7512, N: 11.8626 } },
  { formula: "CaCl2", name: "Calcium Chloride", k: { Ca: 0.3611282838 }, solubility: 750, target: "Ca", composition: { Ca: 36.1116, Cl: 63.8884 } },
  { formula: "CaCl2.2H2O", name: "Calcium Chloride Dihydrate", k: { Ca: 0.2725875023, Cl: 0.48232, gH: 0.03808 }, solubility: 750, target: "Ca", composition: { Ca: 27.2614, Cl: 48.2306, H: 2.7424, O: 21.7656 } },
  { formula: "CaCl2.6H2O", name: "Calcium Chloride Hexahydrate", k: { Ca: 0.1829489513 }, solubility: 750, target: "Ca", composition: { Ca: 18.2942, Cl: 32.366, H: 5.5211, O: 43.8187 } },
  { formula: "CaCO3", name: "Calcium Carbonate", k: { Ca: 0.400383004 }, solubility: 0.007, target: "Ca", composition: { Ca: 40.0434, C: 12.0003, O: 47.9563 } },
  { formula: "CaMg(CO3)2", name: "Calcium Magnesium Dicarbonate", k: { Ca: 0.2172826362, Mg: 0.1318080382 }, solubility: 1e9, target: "Ca", composition: { Ca: 21.7343, Mg: 13.1805, C: 13.0268, O: 52.0584 } },
  { formula: "CSM+B", name: "Plantex CSM + Boron (micro)", k: { Mg: 0.0140060236, Fe: 0.0652983532, Mn: 0.0187, B: 0.008, Cu: 0.0009, Mo: 0.0005, Zn: 0.0037 }, solubility: 1e9, target: "Fe", composition: { B: 0.277, Cu: 0.79, Fe: 33.3, Mn: 8.74, Mo: 5.2, Zn: 4.3 } },
  { formula: "Fleet Enema", name: "Sodium Phosphate", k: { PO4: 0.1313537888 }, solubility: 1e9, target: "PO4", composition: { K: 25.0238, H: 14.1924, P: 19.8239, O: 40.9599 } },
  { formula: "Iron (Fe) 07% DPTA", name: "DPTA, ferric disodium complex", k: { Fe: 0.07 }, solubility: 1e9, target: "Fe", composition: { C: 34.3072, H: 3.7017, N: 8.5732, O: 32.643, Fe: 11.3939, Na: 9.381 } },
  { formula: "Iron (Fe) 10% DPTA", name: "DPTA, ferric sodium salt", k: { Fe: 0.1000105792 }, solubility: 200, target: "Fe", composition: { C: 35.9956, H: 3.8838, N: 8.9951, O: 34.2495, Fe: 11.9546, Na: 4.9214 } },
  { formula: "Iron (Fe) 13% EDTA", name: "EDTA, ferric-sodium", k: { Fe: 0.130013753 }, solubility: 90, target: "Fe", composition: { C: 32.7227, H: 3.2953, N: 7.6321, O: 34.8717, Fe: 15.2147, Na: 6.2634 } },
  { formula: "Iron (Fe) Gluconate", name: "Iron pentahydroxyhexanoic acid", k: { Fe: 0.123404424 }, solubility: 1e9, target: "Fe", composition: { C: 32.1604, H: 5.3978, Fe: 12.4611, O: 49.9807 } },
  { formula: "K2CO3", name: "Potassium Carbonate", k: { K: 0.5658054988 }, solubility: 1120, target: "K", composition: { K: 56.5799, C: 8.6905, O: 34.7296 } },
  { formula: "K2HPO4", name: "Dipotassium Phosphate", k: { PO4: 0.5452507128, K: 0.4489498371 }, solubility: 1492, target: "PO4", composition: { K: 44.8952, H: 0.5787, P: 17.783, O: 36.7431 } },
  { formula: "K2SO4", name: "Potassium Sulfate", k: { K: 0.4486848583, S: 0.18401 }, solubility: 120, target: "K", composition: { K: 44.8736, S: 18.401, O: 36.7255 } },
  { formula: "K3PO4", name: "Tripotassium Phosphate", k: { PO4: 0.447416, K: 0.552596 }, solubility: 900, target: "PO4", composition: { K: 55.2584, P: 14.5919, O: 30.1497 } },
  { formula: "KCl", name: "Potassium Chloride", k: { K: 0.5244688021, Cl: 0.18401 }, solubility: 344, target: "K", composition: { K: 52.4447, Cl: 47.5553 } },
  { formula: "KH2PO4", name: "Potassium phosphate monobasic", k: { PO4: 0.6979163699, K: 0.2873127541 }, solubility: 220, target: "PO4", composition: { K: 28.7307, H: 1.4813, P: 22.7605, O: 47.0275 } },
  { formula: "KNO3", name: "Potassium Nitrate", k: { NO3: 0.6133124166, K: 0.3867176674 }, solubility: 360, target: "NO3", composition: { K: 38.6716, N: 13.8539, O: 47.4745 } },
  { formula: "MgCO3", name: "Magnesium Carbonate", k: { Mg: 0.288259107 }, solubility: 0.4, target: "Mg", composition: { Mg: 28.8268, C: 14.2453, O: 56.9279 } },
  { formula: "MgSO4.7H2O", name: "Magnesium Sulfate Heptahydrate", k: { Mg: 0.0986099769, S: 0.1301, gH: 0.02255 }, solubility: 710, target: "Mg", composition: { Mg: 9.861, S: 13.0096, O: 71.4041, H: 5.7252 } },
  { formula: "MnSO4", name: "Manganese Sulfate", k: { Mn: 0.3250597919, S: 0.2123262543 }, solubility: 393, target: "Mn", composition: { Mn: 36.3825, S: 21.2353, O: 42.3822 } },
  { formula: "Na2HPO4", name: "Disodium Hydrogen Phosphate", k: { PO4: 0.6689958239 }, solubility: 1e9, target: "PO4", composition: { Na: 32.389, H: 0.71, P: 21.8188, O: 45.0818 } },
  { formula: "NaH2PO3", name: "Sodium Dihydrogen Phosphite", k: { PO4: 0.7915674573 }, solubility: 1e9, target: "PO4", composition: { Na: 22.1103, H: 1.9388, P: 29.7888, O: 46.1621 } },
];

export const METHODS = ["Dose to reach target", "Result of my dose", "Estimative Index", "Estimative Index daily", "EI low light / weekly", "Perpetual Preservation System", "PMDD", "ADA style"] as const;
export const M_TARGET = 0, M_RESULT = 1, M_EI = 2, M_EID = 3, M_EIW = 4, M_PPS = 5, M_PMDD = 6, M_ADA = 7, M_WALSTAD = 1;
export const CHART_METHODS: { method: number; label: string }[] = [
  { method: M_WALSTAD, label: "Walstad" }, { method: M_EI, label: "Est.Index" }, { method: M_PPS, label: "PPS" },
  { method: M_PMDD, label: "PMDD" }, { method: M_ADA, label: "ADA" },
];
export const PARAM_ELEMENTS: Element[] = ["NO3", "PO4", "K", "Ca", "Mg", "Fe", "Mn"];
export const METHOD_PARAMS: Record<string, [number, number, number, number][]> = {
  NO3: [[3, 1, 30, 29], [0, 0.443, 0.553, 0.11], [7.5, 5, 30, 25], [3.2, 5, 30, 25], [10, 5, 20, 20], [1, 5, 10, 9], [1.4, 1, 5, 4], [7, 6, 24, 18]],
  PO4: [[1, 1, 5, 4], [0, 0.061, 0.073, 0.012], [1.3, 1, 3, 2], [0.6, 1, 3, 2], [1, 1, 2, 1], [0.1, 0.1, 1, 0.9], [0, 0, 0, 0], [1.2, 1.4, 5, 3.6]],
  K: [[3, 1, 20, 19], [0, 2, 0.4, 2.4], [7.5, 10, 30, 20], [3.2, 10, 30, 20], [10, 3, 20, 17], [1.33, 1, 20, 15], [3, 2.4, 3.6, 1.2], [7, 10, 24, 14]],
  Ca: [[2, 0, 0, 0], [0, 18, 34, 6], [15, 15, 30, 15], [6.4, 15, 30, 15], [15, 15, 25, 10], [0.4, 20, 30, 10], [0, 0, 0, 0], [0, 0, 0, 0]],
  Mg: [[0.5, 0, 0, 0], [0, 2, 2.4, 0.4], [5, 5, 10, 5], [2, 5, 10, 5], [5, 3, 8, 5], [0.1, 2, 5, 3], [0.2, 0.16, 0.24, 0.08], [0, 0, 0, 0]],
  Fe: [[0.2, 0.1, 0.5, 0.4], [0, 0.06, 0.072, 0.012], [0.15, 0.1, 1.0, 0.9], [0.2, 0.1, 1.0, 0.9], [0.2, 0.08, 0.9, 0.82], [0.1, 0.01, 0.1, 0.09], [0.1, 0.08, 0.12, 0.04], [0.1, 0.03, 0.6, 0.5]],
  Mn: [[0.2, 0.5, 0.1, 0.4], [0, 0.06, 0.072, 0.012], [0.1, 0.1, 0.5, 0.4], [0.04, 0.1, 0.5, 0.4], [0.1, 0.05, 0.4, 0.35], [0.1, 0.01, 0.1, 0.09], [0.029, 0.023, 0.035, 0.012], [0.1, 0, 0, 0]],
};
export const CU_TOXIC_PPM = 0.072;
