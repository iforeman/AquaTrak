import { invoke } from '@tauri-apps/api/core';
import { settingsRepo } from './repos/settings';
import { ensureAiConsent } from './aiConsent';

export const AI_MODEL_KEY = 'ai:model';

export async function resolveModel(explicit?: string | null): Promise<string | null> {
  await ensureAiConsent();
  const raw = explicit ?? (await settingsRepo.get(AI_MODEL_KEY, ''));
  const m = raw.trim();
  return m.length > 0 ? m : null;
}

export interface ReadingDraft {
  ammonia: number | null;
  nitrite: number | null;
  nitrate: number | null;
  ph: number | null;
  kh: number | null;
  gh: number | null;
}

export interface SpeciesResult {
  name: string;
  confidence: number;
}

export interface DiagnosisResult {
  condition: string;
  confidence: number;
  treatmentSteps: string[];
}

export interface TankDraft {
  litres_estimate: number | null;
  filter_type: string | null;
  fish: string[];
  has_plants: boolean;
}

export async function analyzeTestStrip(
  imageB64: string,
  kitJson: string | null = null,
  model: string | null = null,
): Promise<ReadingDraft> {
  try {
    const result = await invoke<ReadingDraft>('analyze_test_strip', {
      imageB64,
      kitJson,
      model: await resolveModel(model),
    });
    return result;
  } catch (error) {
    console.error('Error analyzing test strip:', error);
    throw new Error(`Failed to analyze test strip: ${error}`);
  }
}

export async function identifySpecies(
  imageB64: string,
  model: string | null = null,
): Promise<SpeciesResult[]> {
  try {
    const result = await invoke<SpeciesResult[]>('identify_species', {
      imageB64,
      model: await resolveModel(model),
    });
    return result;
  } catch (error) {
    console.error('Error identifying species:', error);
    throw new Error(`Failed to identify species: ${error}`);
  }
}

export async function diagnoseFish(
  imageB64: string,
  model: string | null = null,
): Promise<DiagnosisResult> {
  try {
    const result = await invoke<DiagnosisResult>('diagnose_fish', {
      imageB64,
      model: await resolveModel(model),
    });
    return result;
  } catch (error) {
    console.error('Error diagnosing fish:', error);
    throw new Error(`Failed to diagnose fish: ${error}`);
  }
}

export async function analyzeTankPhoto(
  imageB64: string,
  model: string | null = null,
): Promise<TankDraft> {
  try {
    const result = await invoke<TankDraft>('analyze_tank_photo', {
      imageB64,
      model: await resolveModel(model),
    });
    return result;
  } catch (error) {
    console.error('Error analyzing tank photo:', error);
    throw new Error(`Failed to analyze tank photo: ${error}`);
  }
}
