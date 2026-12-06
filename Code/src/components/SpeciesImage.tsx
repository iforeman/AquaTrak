import { useQuery } from "@tanstack/react-query";
import { speciesImageSrc, imageManifest } from "../lib/speciesImages";
import { cn } from "cn";

const altBySlug = new Map(
  imageManifest.map((e) => [e.slug, e.alt] as const),
);

const sourceBySlug = new Map(
  imageManifest.map((e) => [e.slug, e.source] as const),
);

export type SpeciesImageSize = "thumb" | "full";

interface SpeciesImageProps {
  slug: string;
  size: SpeciesImageSize;
  className?: string;
}

export function altFor(slug: string): string {
  return altBySlug.get(slug) ?? "";
}

export function sourceFor(slug: string): string {
  return sourceBySlug.get(slug) ?? "";
}

export function SpeciesImage({ slug, size = "full", className }: SpeciesImageProps) {
  const { data: src } = useQuery({
    queryKey: ["species-image", slug, size],
    queryFn: () => speciesImageSrc(slug, size),
  });

  if (src) {
    return (
      <img
        src={src}
        alt={altFor(slug)}
        loading="lazy"
        decoding="async"
        className={cn("object-cover", className)}
      />
    );
  }

  return (
    <div
      role="img"
      aria-label="No photo"
      className={cn("neu-pressed", className)}
    />
  );
}

export default SpeciesImage;
