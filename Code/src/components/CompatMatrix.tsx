import React from 'react';
import { FishSpecies } from '../lib/catalog'; 
import { checkPair, toCompatSpecies, type PairResult } from '../lib/compatibility';

export function stockedSpecies(catalog: FishSpecies[], stockItems: { fish_id: string }[]): FishSpecies[] {
  const byName = new Map(catalog.map((s) => [s.name, s]));
  const out: FishSpecies[] = [];
  for (const item of stockItems) {
    const s = byName.get(item.fish_id);
    if (s && !out.includes(s)) out.push(s);
  }
  return out;
}

interface CompatMatrixProps {
  species: FishSpecies[];
  stockItems?: { fish_id: string; qty: number }[];
}

const CompatMatrix: React.FC<CompatMatrixProps> = ({ 
  species, 
  stockItems = [] 
}) => {
  const speciesNames = species.map(s => s.name);
  
  const mapToCompatSpecies = toCompatSpecies;

  const checkCompatibility = (a: FishSpecies, b: FishSpecies): PairResult => {
    const compatA = mapToCompatSpecies(a);
    const compatB = mapToCompatSpecies(b);
    return checkPair(compatA, compatB);
  };
  
  const verdictChip = (result: PairResult): string => {
    switch (result.level) {
      case 'bad': return 'neu-chip text-[var(--neu-bad)]';
      case 'warn': return 'neu-chip text-[var(--neu-warn)]';
      case 'ok': return 'neu-chip text-[var(--neu-ok)]';
      default: return 'neu-chip text-[var(--neu-text-muted)]';
    }
  };

  const verdictSymbol = (result: PairResult): string => {
    switch (result.level) {
      case 'ok': return '✓';
      case 'warn': return '!';
      case 'bad': return '✕';
      default: return '?';
    }
  };

  const verdictTitle = (result: PairResult): string => {
    switch (result.level) {
      case 'ok': return 'Compatible';
      case 'warn': return 'Moderate compatibility risk';
      case 'bad': return 'High compatibility risk!';
      default: return 'Compatibility unknown';
    }
  };

  const isShoalingBelowMinGroup = (fishId: string, qty: number): boolean => {
    const fishSpecies = species.find(s => s.name === fishId);
    if (!fishSpecies) return false;
    return fishSpecies.isShoaling && fishSpecies.minGroupSize !== null && qty < fishSpecies.minGroupSize;
  };

  if (species.length < 2) {
    return <p className="text-[var(--neu-text-muted)]">Add two or more species to compare them.</p>;
  }

  return (
    <div className="neu-pressed rounded-[28px] p-3 overflow-x-auto">
      <table className="dense-table min-w-full text-sm">
        <thead>
          <tr>
            <th className="sticky left-0 z-10 bg-[var(--neu-surface)] border border-[var(--neu-shadow)] p-2 text-[var(--neu-text-muted)] font-semibold"></th>
            {speciesNames.map(name => (
              <th key={name} className="border border-[var(--neu-shadow)] p-2 bg-transparent text-left text-[var(--neu-text-muted)] font-semibold">
                <div className="flex items-center gap-2 whitespace-nowrap">
                  <span>{name}</span>
                  {stockItems.some(item => item.fish_id === name && isShoalingBelowMinGroup(name, item.qty)) && (
                    <span title="This shoaling species is below minimum group size" className="neu-chip border border-[var(--neu-accent)] text-[var(--neu-accent-ink)]">
                      !
                    </span>
                  )}
                </div>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {speciesNames.map((aName, i) => (
            <tr key={aName}>
              <td className="sticky left-0 z-10 whitespace-nowrap bg-[var(--neu-surface)] border border-[var(--neu-shadow)] p-2 font-medium text-[var(--neu-text)]">{aName}</td>
              {speciesNames.map((bName, j) => {
                const a = species[i];
                const b = species[j];
                
                if (i === j) {
                  return (
                    <td 
                      key={`${aName}-${bName}`} 
                      className="border border-[var(--neu-shadow)] p-2 text-center"
                    >
                      <span className="text-[var(--neu-text-muted)]">-</span>
                    </td>
                  );
                }
                
                if (!a || !b) return null;
                const result = checkCompatibility(a, b);
                
                return (
                  <td 
                    key={`${aName}-${bName}`} 
                    className="border border-[var(--neu-shadow)] p-2 text-center"
                  >
                    <span title={verdictTitle(result)} className={verdictChip(result)}>{verdictSymbol(result)}</span>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export default CompatMatrix;