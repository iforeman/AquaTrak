// T104 part 1: the Fertiliser calculator, ported from Nyagua's Solutions / pafcalc.
import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  COMPOUNDS,
  METHODS,
  ELEMENTS,
  M_TARGET,
  M_RESULT,
  M_EI,
} from '../lib/fertiliserData';
import {
  compound,
  methodTarget,
  amountToDissolve,
  ratio,
  elementsAdded,
  isSoluble,
  formatMg,
  hints,
  rangeOf,
  planTotals,
  planError,
  type Setup,
  type Range,
  type PlanInput,
} from '../lib/fertiliser';
import { volumeFromDisplay, volumeToDisplay, type VolumeUnit } from '../lib/units';
import { useUnits } from '../hooks/useUnits';
import { tanksRepo } from '../lib/repos/tanks';
import { careRepo } from '../lib/repos/care';
import {
  fertiliserRepo,
  type FertRecipe,
  type FertRecipeInput,
  type FertPlan,
} from '../lib/repos/fertiliser';
import { Label } from '../components/ui/label';
import { DenseTable, FluidContainer, FormGrid, PageHeader } from '../components/ui/page';
import MethodChart from '../components/fertiliser/MethodChart';
import CompositionPie from '../components/fertiliser/CompositionPie';
import { askConfirm, showMessage } from '../lib/confirm';

export type FertiliserSeed = Partial<{
  tankWater: string;
  formula: string;
  form: 'powder' | 'solution';
  method: number;
  recipe?: FertRecipe;
  recipes?: FertRecipe[];
  plans?: FertPlan[];
  planDoseEvery?: number;
  planDelay?: number;
  planWc?: number;
}>;

export function recipeToForm(
  recipe: FertRecipe,
  volume: VolumeUnit = 'L',
): {
  compound: string;
  method: number;
  form: 'powder' | 'solution';
  tankWater: string;
  solutionMl: string;
  doseMl: string;
  target: string;
} {
  return {
    compound: recipe.compound,
    method: recipe.method,
    form: recipe.form === 'solution' ? 'solution' : 'powder',
    tankWater: String(volumeToDisplay(recipe.water_litres, volume)),
    solutionMl: String(recipe.solution_ml),
    doseMl: String(recipe.dose_ml),
    target: String(recipe.target_ppm),
  };
}

export function formToRecipeInput(
  f: {
    name: string;
    compound: string;
    method: number;
    form: 'powder' | 'solution';
    tankWater: string;
    solutionMl: string;
    doseMl: string;
    target: string;
  },
  volume: VolumeUnit,
): FertRecipeInput {
  return {
    name: f.name,
    compound: f.compound,
    method: f.method,
    form: f.form,
    water_litres: volumeFromDisplay(Number(f.tankWater) || 0, volume),
    solution_ml: Number(f.solutionMl) || 0,
    dose_ml: Number(f.doseMl) || 0,
    target_ppm: Number(f.target) || 0,
  };
}

export function canSaveRecipe(soluble: boolean, method: number): boolean {
  return soluble && method !== M_RESULT;
}

const rangeColor: Record<Range, string> = {
  low: 'var(--neu-accent-ink)',
  ok: 'var(--neu-ok)',
  high: 'var(--neu-bad)',
};

const Fertiliser = ({
  tankWater,
  formula,
  form,
  method,
  recipe,
  recipes,
  plans,
  planDoseEvery,
  planDelay,
  planWc,
}: FertiliserSeed) => {
  const { id } = useParams<{ id: string }>();
  const { volume } = useUnits();

  const init = recipe ? recipeToForm(recipe, volume) : null;

  const [tankWaterInput, setTankWaterInput] = useState<string>(
    tankWater ?? init?.tankWater ?? '100',
  );
  const [formulaState, setFormulaState] = useState<string>(
    formula ?? init?.compound ?? 'KNO3',
  );
  const [formState, setFormState] = useState<'powder' | 'solution'>(
    form ?? init?.form ?? 'powder',
  );
  const [methodState, setMethodState] = useState<number>(method ?? init?.method ?? M_EI);
  const [targetInput, setTargetInput] = useState<string>(init?.target ?? '');
  const [solutionMl, setSolutionMl] = useState<string>(init?.solutionMl ?? '500');
  const [doseMl, setDoseMl] = useState<string>(init?.doseMl ?? '5');
  const [addingMg, setAddingMg] = useState<string>('0');
  const [addingUnit, setAddingUnit] = useState<'mg' | 'g'>('mg');
  const [prefilled, setPrefilled] = useState(false);

  const [recipeList, setRecipeList] = useState<FertRecipe[]>(recipes ?? []);
  const [selectedRecipeId, setSelectedRecipeId] = useState<string>(
    recipe ? String(recipe.id) : '',
  );
  const [recipeName, setRecipeName] = useState<string>('');
  const [recipeError, setRecipeError] = useState<string>('');

  const [planList, setPlanList] = useState<FertPlan[]>(plans ?? []);
  const [planRecipeId, setPlanRecipeId] = useState<string>('');
  const [planEveryInput, setPlanEveryInput] = useState<string>(
    String(planDoseEvery ?? 7),
  );
  const [planDelayInput, setPlanDelayInput] = useState<string>(String(planDelay ?? 0));
  const [planWcInput, setPlanWcInput] = useState<string>(String(planWc ?? 7));
  const [planWcPrefilled, setPlanWcPrefilled] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fertiliserRepo.listRecipes().then((r) => {
      if (!cancelled) setRecipeList(r);
    }).catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const onRecipeChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const v = e.target.value;
    setSelectedRecipeId(v);
    setRecipeError('');
    if (v) {
      const r = recipeList.find((x) => String(x.id) === v);
      if (r) {
        const f = recipeToForm(r, volume);
        setFormulaState(f.compound);
        setMethodState(f.method);
        setFormState(f.form);
        setTankWaterInput(f.tankWater);
        setSolutionMl(f.solutionMl);
        setDoseMl(f.doseMl);
        setTargetInput(f.target);
      }
    }
  };

  const targetForSave =
    methodState === M_TARGET
      ? targetInput
      : String(methodTarget(formulaState, methodState) ?? '');

  const handleSave = async () => {
    if (!canSaveRecipe(soluble, methodState)) return;
    const name = recipeName.trim();
    if (!name) return;
    if (recipeList.some((r) => r.name === name)) {
      const ok = await askConfirm('A recipe with this name exists. Overwrite it?', { confirmLabel: 'Overwrite' });
      if (!ok) return;
    }
    await fertiliserRepo.saveRecipe(
      formToRecipeInput(
        {
          name,
          compound: formulaState,
          method: methodState,
          form: formState,
          tankWater: tankWaterInput,
          solutionMl,
          doseMl,
          target: targetForSave,
        },
        volume,
      ),
    );
    setRecipeList(await fertiliserRepo.listRecipes());
  };

  const handleDelete = async () => {
    if (!selectedRecipeId) return;
    try {
      await fertiliserRepo.deleteRecipe(Number(selectedRecipeId));
      setSelectedRecipeId('');
      setRecipeName('');
      setRecipeError('');
      setRecipeList(await fertiliserRepo.listRecipes());
    } catch (e) {
      setRecipeError(e instanceof Error ? e.message : 'Could not delete the recipe');
    }
  };

  useEffect(() => {
    if (!id || prefilled) return;
    let cancelled = false;
    (async () => {
      const t = await tanksRepo.get(id).catch(() => null);
      if (cancelled || !t) return;
      setTankWaterInput(String(t.vol_real_litres ?? t.vol_total_litres ?? 0));
      setPrefilled(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [id, prefilled]);

  useEffect(() => {
    if (!id || planWcPrefilled) return;
    let cancelled = false;
    (async () => {
      try {
        const [ps, tasks] = await Promise.all([
          fertiliserRepo.listPlans(id),
          careRepo.listByTank(id).catch(() => []),
        ]);
        if (cancelled) return;
        setPlanList(ps);
        const wcTask = tasks.find((t) => /water change/i.test(t.task));
        setPlanWcInput(String(wcTask ? wcTask.interval_days : 7));
      } catch {
        if (!cancelled) setPlanWcInput('7');
      } finally {
        if (!cancelled) setPlanWcPrefilled(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id, planWcPrefilled]);

  const everyN = Number(planEveryInput) || 0;
  const delayN = Number(planDelayInput) || 0;
  const wcN = Number(planWcInput) || 0;
  const planFormError = planError(everyN, delayN, wcN);

  const handlePlanSave = async () => {
    if (!id || planFormError || !planRecipeId) return;
    const recipe = recipeList.find((r) => String(r.id) === planRecipeId);
    if (!recipe) return;
    const task = await careRepo.create(id, {
      task: `Dose ${recipe.name}`,
      frequency: 'weekly',
      interval_days: everyN,
      priority: 'medium',
      notes: '',
      size_band: '',
      notification_base_id: 0,
      notification_count: 0,
    });
    await fertiliserRepo.addPlan({
      tank_id: id,
      recipe_id: recipe.id,
      method: recipe.method,
      dose_every_days: everyN,
      delay_days: delayN,
      water_change_days: wcN,
      care_task_id: task.id,
    });
    setPlanList(await fertiliserRepo.listPlans(id));
    setPlanRecipeId('');
  };

  const handlePlanDelete = async (plan: FertPlan) => {
    try {
      await fertiliserRepo.deletePlan(plan.id);
      if (plan.care_task_id != null) await careRepo.remove(plan.care_task_id);
    } catch (error) {
      console.error('Failed to delete plan:', error);
      await showMessage('Could not delete this plan.');
    }
    if (id) setPlanList(await fertiliserRepo.listPlans(id));
  };

  const targetEl = compound(formulaState).target;

  const litres = volumeFromDisplay(Number(tankWaterInput) || 0, volume);
  const setup: Setup = {
    formula: formulaState,
    litres,
    form: formState,
    solutionMl: Number(solutionMl) || 0,
    doseMl: Number(doseMl) || 0,
  };

  let amount = 0;
  if (methodState === M_RESULT) {
    const v = Number(addingMg) || 0;
    amount = addingUnit === 'g' ? v * 1000 : v;
  } else if (methodState === M_TARGET) {
    amount = amountToDissolve(setup, Number(targetInput) || 0);
  } else {
    amount = amountToDissolve(setup, methodTarget(formulaState, methodState) ?? 0);
  }

  const soluble = isSoluble(setup, amount);
  const added = elementsAdded(setup, amount);
  const warningList = hints(formulaState, added);

  const planInputs: PlanInput[] = planList.map((p) => {
    const r = recipeList.find((x) => String(x.id) === String(p.recipe_id));
    return {
      setup: {
        formula: r?.compound ?? 'KNO3',
        litres: r?.water_litres ?? 0,
        form: r?.form === 'solution' ? 'solution' : 'powder',
        solutionMl: r?.solution_ml ?? 0,
        doseMl: r?.dose_ml ?? 0,
      },
      targetPpm: r?.target_ppm ?? 0,
      method: p.method,
      doseEveryDays: p.dose_every_days,
      delayDays: p.delay_days,
      waterChangeDays: p.water_change_days,
    };
  });
  const betweenTotals = planTotals(planInputs);
  const betweenMethod = planList[0]?.method ?? methodState;
  const firstPlanInput = planInputs[0];
  const betweenHints = firstPlanInput
    ? hints(firstPlanInput.setup.formula, betweenTotals)
    : [];
  const betweenRecipeName = (recipeId: number) =>
    recipeList.find((r) => String(r.id) === String(recipeId))?.name ?? 'Unknown recipe';

  const action = formState === 'powder' ? 'Dose' : 'Dissolve';
  const solutionSuffix =
    formState === 'solution'
      ? ` in ${solutionMl || 0} ml of water, then dose ${doseMl || 0} ml`
      : '';

  const elementsTable = (label: string, values: typeof added, rangeMethod: number) => (
    <DenseTable label={label} cols={ELEMENTS.map(() => `${100 / ELEMENTS.length}%`)} minWidth="42rem">
      <thead>
        <tr>
          {ELEMENTS.map((e) => (
            <th key={e} className="px-1! normal-case!">
              {e}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        <tr>
          {ELEMENTS.map((e, i) => {
            const val = values[e];
            const style = i < 7 ? { color: rangeColor[rangeOf(e, val, rangeMethod)] } : undefined;
            return (
              <td key={e} style={style} className="whitespace-nowrap px-1! text-xs tabular-nums">
                {val.toFixed(3)}
              </td>
            );
          })}
        </tr>
      </tbody>
    </DenseTable>
  );

  return (
    <FluidContainer>
      <PageHeader title="Fertiliser" level={id ? 2 : 1} />

      <div data-print-hide className="neu-raised rounded-3xl p-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-medium text-[var(--neu-text-muted)]">
            Recipe
          </span>
          <select
            id="fert-recipe"
            aria-label="Recipe"
            value={selectedRecipeId}
            onChange={onRecipeChange}
            className="neu-inset min-w-[10rem] flex-1"
          >
            <option value="">— New calculation —</option>
            {recipeList.map((r) => (
              <option key={r.id} value={String(r.id)}>
                {r.name}
              </option>
            ))}
          </select>
          <input
            id="fert-recipe-name"
            type="text"
            value={recipeName}
            onChange={(e) => setRecipeName(e.target.value)}
            placeholder="Recipe name"
            className="neu-inset min-w-[8rem] flex-1"
          />
          <button
            id="fert-save"
            type="button"
            disabled={!canSaveRecipe(soluble, methodState)}
            onClick={handleSave}
            className="neu-btn"
          >
            Save
          </button>
          <button
            id="fert-delete"
            type="button"
            disabled={!selectedRecipeId}
            onClick={handleDelete}
            className="neu-btn"
          >
            Delete
          </button>
          <button
            id="fert-print"
            type="button"
            data-print-hide
            onClick={() => window.print()}
            className="neu-btn"
          >
            Print recipe
          </button>
        </div>
        {recipeError && (
          <p className="mt-2 text-sm" style={{ color: 'var(--neu-bad)' }}>
            {recipeError}
          </p>
        )}
      </div>

      <div data-print-hide className="neu-raised rounded-3xl p-3">
        <FormGrid className="items-end">
        <div>
          <Label htmlFor="fert-water" className="mb-1.5 block text-sm font-medium">
            Tank water
          </Label>
          <div className="flex gap-2">
            <input
              id="fert-water"
              type="number"
              value={tankWaterInput}
              onChange={(e) => setTankWaterInput(e.target.value)}
              className="neu-inset w-full min-w-0"
            />
            <span className="self-center text-sm text-[var(--neu-text-muted)]">
              {volume === 'L' ? 'L' : volume === 'usgal' ? 'US gal' : 'UK gal'}
            </span>
          </div>
        </div>

        <div>
          <Label htmlFor="fert-compound" className="mb-1.5 block text-sm font-medium">
            Compound
          </Label>
          <select
            id="fert-compound"
            value={formulaState}
            onChange={(e) => setFormulaState(e.target.value)}
            className="neu-inset w-full"
          >
            {COMPOUNDS.map((c) => (
              <option key={c.formula} value={c.formula}>
                {c.formula} — {c.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex min-h-10 items-center gap-4">
          <Label className="text-sm font-medium">
            <input
              type="radio"
              name="fert-form"
              checked={formState === 'powder'}
              onChange={() => setFormState('powder')}
            />{' '}
            Powder
          </Label>
          <Label className="text-sm font-medium">
            <input
              type="radio"
              name="fert-form"
              checked={formState === 'solution'}
              onChange={() => setFormState('solution')}
            />{' '}
            Solution
          </Label>
        </div>

        {formState === 'solution' && (
          <>
            <div>
              <Label htmlFor="fert-solwater" className="mb-1.5 block text-sm font-medium">
                Solution water (ml)
              </Label>
              <input
                id="fert-solwater"
                type="number"
                value={solutionMl}
                onChange={(e) => setSolutionMl(e.target.value)}
                className="neu-inset w-full"
              />
            </div>
            <div>
              <Label htmlFor="fert-dose" className="mb-1.5 block text-sm font-medium">
                Dose (ml)
              </Label>
              <input
                id="fert-dose"
                type="number"
                value={doseMl}
                onChange={(e) => setDoseMl(e.target.value)}
                className="neu-inset w-full"
              />
            </div>
          </>
        )}

        <div>
          <Label htmlFor="fert-method" className="mb-1.5 block text-sm font-medium">
            Method
          </Label>
          <select
            id="fert-method"
            value={methodState}
            onChange={(e) => setMethodState(Number(e.target.value))}
            className="neu-inset w-full"
          >
            {METHODS.map((m, i) => (
              <option key={i} value={i}>
                {m}
              </option>
            ))}
          </select>
        </div>

        {methodState === M_RESULT ? (
          <div>
            <Label htmlFor="fert-adding" className="mb-1.5 block text-sm font-medium">
              Adding
            </Label>
            <div className="flex gap-2 items-center">
              <input
                id="fert-adding"
                type="number"
                value={addingMg}
                onChange={(e) => setAddingMg(e.target.value)}
                className="neu-inset w-32"
              />
              <div
                role="group"
                aria-label="Adding units"
                className="flex gap-1"
              >
                <button
                  type="button"
                  aria-pressed={addingUnit === 'mg'}
                  onClick={() => setAddingUnit('mg')}
                  className="neu-btn text-xs py-1 px-2"
                >
                  mg
                </button>
                <button
                  type="button"
                  aria-pressed={addingUnit === 'g'}
                  onClick={() => setAddingUnit('g')}
                  className="neu-btn text-xs py-1 px-2"
                >
                  g
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div>
            <Label
              htmlFor="fert-target"
              className="mb-1.5 block text-sm font-medium"
            >
              Target {targetEl} (ppm)
            </Label>
            <input
              id="fert-target"
              type="number"
              readOnly={methodState !== M_TARGET}
              value={
                methodState === M_TARGET
                  ? targetInput
                  : String(methodTarget(formulaState, methodState) ?? '')
              }
              onChange={(e) => setTargetInput(e.target.value)}
              className="neu-inset w-full"
            />
          </div>
        )}
        </FormGrid>
      </div>

      <div id="fert-results" className="neu-pressed rounded-3xl p-3 space-y-2">
        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
          {Number.isNaN(ratio(setup)) ? (
            <p style={{ color: 'var(--neu-bad)' }}>Enter a dose volume</p>
          ) : (
            <>
              <p className="text-lg">
                {action} {formatMg(amount)}
                {solutionSuffix}
              </p>
              <p
                style={{
                  color: soluble ? 'var(--neu-ok)' : 'var(--neu-bad)',
                }}
              >
                {soluble
                  ? 'Soluble'
                  : 'Not soluble — dilute more or dose less'}
              </p>
            </>
          )}
        </div>

        <div>
          <h2 className="text-sm font-semibold text-[var(--neu-text-muted)]">
            Elements added (ppm)
          </h2>
          {elementsTable('Elements added (ppm)', added, methodState)}
        </div>

        {warningList.map((w, i) => (
          <p key={i} className="text-sm" style={{ color: 'var(--neu-warn)' }}>
            {w}
          </p>
        ))}

        <p className="text-xs text-[var(--neu-text-muted)]">
          Wrong doses can kill fish, shrimp and plants. Check these numbers with
          another tool.
        </p>
      </div>

      {id && (
        <div className="neu-raised rounded-3xl p-3 space-y-3">
          <h2 className="text-lg font-semibold text-[var(--neu-accent-ink)]">
            Plans for this aquarium
          </h2>

          {planList.length === 0 ? (
            <p className="text-sm text-[var(--neu-text-muted)]">
              No plans yet. Choose a recipe and add a dose schedule below.
            </p>
          ) : (
            <div className="grid gap-2 xl:grid-cols-2">
              {planList.map((p) => (
                <div
                  key={p.id}
                  className="neu-inset rounded-2xl py-2 flex flex-wrap items-center gap-x-3 gap-y-1"
                >
                  <span className="font-medium">{betweenRecipeName(p.recipe_id)}</span>
                  <span className="text-sm text-[var(--neu-text-muted)]">
                    {METHODS[p.method] ?? p.method}
                  </span>
                  <span className="text-sm text-[var(--neu-text-muted)]">
                    every {p.dose_every_days} days, from day {p.delay_days}
                  </span>
                  <button
                    type="button"
                    onClick={() => handlePlanDelete(p)}
                    className="neu-btn text-xs py-1 px-2 ml-auto"
                  >
                    Delete
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="neu-inset rounded-2xl p-3 space-y-3">
            <FormGrid className="items-end">
            <div>
              <Label htmlFor="plan-recipe" className="mb-1.5 block text-sm font-medium">
                Recipe
              </Label>
              <select
                id="plan-recipe"
                aria-label="Plan recipe"
                value={planRecipeId}
                onChange={(e) => setPlanRecipeId(e.target.value)}
                className="neu-inset w-full"
              >
                <option value="">— choose a recipe —</option>
                {recipeList.map((r) => (
                  <option key={r.id} value={String(r.id)}>
                    {r.name}
                  </option>
                ))}
              </select>
            </div>

              <div>
                <Label htmlFor="plan-every" className="mb-1.5 block text-sm font-medium">
                  Dose every (days)
                </Label>
                <input
                  id="plan-every"
                  type="number"
                  value={planEveryInput}
                  onChange={(e) => setPlanEveryInput(e.target.value)}
                  className="neu-inset w-full"
                />
              </div>
              <div>
                <Label htmlFor="plan-delay" className="mb-1.5 block text-sm font-medium">
                  Delay after water change (days)
                </Label>
                <input
                  id="plan-delay"
                  type="number"
                  value={planDelayInput}
                  onChange={(e) => setPlanDelayInput(e.target.value)}
                  className="neu-inset w-full"
                />
              </div>
              <div>
                <Label htmlFor="plan-wc" className="mb-1.5 block text-sm font-medium">
                  Water change every (days)
                </Label>
                <input
                  id="plan-wc"
                  type="number"
                  value={planWcInput}
                  onChange={(e) => setPlanWcInput(e.target.value)}
                  className="neu-inset w-full"
                />
              </div>
            </FormGrid>

            {planFormError && (
              <p className="text-sm" style={{ color: 'var(--neu-bad)' }}>
                {planFormError}
              </p>
            )}

            <button
              id="plan-save"
              type="button"
              disabled={!planRecipeId || Boolean(planFormError)}
              onClick={handlePlanSave}
              className="neu-btn"
            >
              Add plan
            </button>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-[var(--neu-text-muted)]">
              Between water changes
            </h3>
            {elementsTable('Between water changes', betweenTotals, betweenMethod)}
            {betweenHints.map((w, i) => (
              <p key={i} className="text-sm mt-2" style={{ color: 'var(--neu-warn)' }}>
                {w}
              </p>
            ))}
          </div>
        </div>
      )}

      <div data-print-hide className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <MethodChart element={targetEl} current={added[targetEl]} />
        <CompositionPie formula={formulaState} />
      </div>
    </FluidContainer>
  );
};

export default Fertiliser;
