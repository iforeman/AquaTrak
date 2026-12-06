import { useQuery } from "@tanstack/react-query";
import { cn } from "cn";
import { speciesImageSrc } from "../../lib/speciesImages";
import { plantImageSrc } from "../../lib/plantImages";
import { specimenExtrasRepo, type SpecimenPhoto } from "../../lib/repos/specimenExtras";
import { photoSrc } from "../../lib/tankPhotos";
import type { Specimen } from "../../lib/aquadex/specimen";

export type ShownPhoto = SpecimenPhoto & { src: string };

export const photosKey = (slug: string) => ["specimen-photos", slug] as const;

export interface PortraitPlan {
  portrait: string | null;
  from: "built-in" | "own" | "added" | "none";
  more: ShownPhoto[];
}

export function portraitPlan(builtIn: string | null | undefined, own: string | null | undefined, photos: ShownPhoto[]): PortraitPlan {
  if (builtIn) return { portrait: builtIn, from: "built-in", more: photos };
  if (own) return { portrait: own, from: "own", more: photos };
  const first = photos[0];
  if (first) return { portrait: first.src, from: "added", more: photos.slice(1) };
  return { portrait: null, from: "none", more: [] };
}

export function useSpecimenPhotos(slug: string) {
  return useQuery({
    queryKey: photosKey(slug),
    queryFn: async (): Promise<ShownPhoto[]> =>
      Promise.all((await specimenExtrasRepo.listPhotos(slug)).map(async (p) => ({ ...p, src: await photoSrc(p.photo_path) }))),
  });
}

export function useBuiltInPhoto(s: Pick<Specimen, "slug" | "name" | "category">) {
  return useQuery({
    queryKey: s.category === "plant" ? ["plant-image", s.name] : ["species-image", s.slug, "full"],
    queryFn: () => (s.category === "plant" ? plantImageSrc(s.name) : speciesImageSrc(s.slug, "full")),
  });
}

export function usePortraitPlan(s: Pick<Specimen, "slug" | "name" | "category" | "photo">): PortraitPlan & { loading: boolean } {
  const built = useBuiltInPhoto(s);
  const photos = useSpecimenPhotos(s.slug);
  return { ...portraitPlan(built.data, s.photo, photos.data ?? []), loading: built.isLoading || photos.isLoading };
}

export function SpecimenPortrait({ specimen, className }: { specimen: Specimen; className?: string }) {
  const { portrait } = usePortraitPlan(specimen);
  if (portrait) {
    return <img src={portrait} alt={`${specimen.name} photo`} loading="lazy" decoding="async" className={cn("object-cover", className)} />;
  }
  return <div role="img" aria-label="No photo" className={cn("neu-pressed", className)} />;
}

export default SpecimenPortrait;
