import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { breedingRepo } from "../lib/repos/breeding";

export const useBreedingProjects = () => useQuery({ queryKey: ["breeding-projects"], queryFn: () => breedingRepo.getProjects() });
export const useAllBreedingProjects = () =>
  useQuery({ queryKey: ["breeding-projects", "with-archived"], queryFn: () => breedingRepo.getProjects({ includeArchived: true }) });
export const useBreedingBatches = () => useQuery({ queryKey: ["breeding-projects", "batches"], queryFn: () => breedingRepo.getBatches() });
export const useBreedingProject = (id: string) =>
  useQuery({ queryKey: ["breeding-projects", id], queryFn: () => breedingRepo.getProject(id), enabled: !!id });
export const useSpawnCorrelation = (id: string) =>
  useQuery({ queryKey: ["breeding-projects", id, "correlation"], queryFn: () => breedingRepo.getSpawnParameterCorrelation(id), enabled: !!id });

export function useBreedingMutation<I, R>(run: (input: I) => Promise<R>, opts: { tanks?: boolean } = {}) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["breeding-projects"] });
      if (opts.tanks) await qc.invalidateQueries({ queryKey: ["tanks"] });
    },
  });
}
