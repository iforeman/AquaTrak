import { useQuery, useQueryClient } from '@tanstack/react-query';
import { DEFAULT_PROFILE, loadProfile, saveProfile, type WaterProfile } from '../lib/waterProfile';

export function useWaterProfile(tankId: string) {
  const qc = useQueryClient();
  const { data, isSuccess } = useQuery({
    queryKey: ['water-profile', tankId],
    queryFn: () => loadProfile(tankId),
    enabled: !!tankId,
  });
  const save = async (p: WaterProfile) => {
    const key = ['water-profile', tankId];
    const prev = qc.getQueryData<WaterProfile>(key);
    qc.setQueryData(key, p);
    try {
      await saveProfile(tankId, p);
    } catch (e) {
      qc.setQueryData(key, prev); // roll back: it was never persisted
      throw e;
    }
  };
  return { profile: data ?? DEFAULT_PROFILE, loaded: isSuccess, save };
}
