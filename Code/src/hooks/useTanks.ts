import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { tanksRepo, type TankInput } from "../lib/repos/tanks";
import type { CustomKitInput } from "../lib/repos/kits";
import { Tank } from "../lib/types";

export const useTanks = () => {
  return useQuery<Tank[]>({
    queryKey: ["tanks"],
    queryFn: () => tanksRepo.list(),
  });
};

export const useCreateTank = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: TankInput | { kit: CustomKitInput; tank: Omit<TankInput, 'tank_kit_id'> }) =>
      'kit' in input ? tanksRepo.createWithKit(input.kit, input.tank) : tanksRepo.create(input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["tanks"] }),
  });
};