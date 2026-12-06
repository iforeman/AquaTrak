import { useQuery } from "@tanstack/react-query";
import { budgetRepo } from "../lib/repos/budget";
import type { BudgetRow } from "../lib/budget";

export const useBudgetRows = () => {
  return useQuery<BudgetRow[]>({
    queryKey: ["budget"],
    queryFn: () => budgetRepo.allRows(),
  });
};
