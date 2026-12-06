import { useQuery } from "@tanstack/react-query";
import { plantImageSrc, plantEntry } from "../lib/plantImages";
import { cn } from "cn";

interface PlantImageProps {
  name: string;
  className?: string;
}

export function altFor(name: string): string {
  return plantEntry(name)?.alt ?? "";
}

export function PlantImage({ name, className }: PlantImageProps) {
  const { data: src } = useQuery({
    queryKey: ["plant-image", name],
    queryFn: () => plantImageSrc(name),
  });

  if (src) {
    return (
      <img
        src={src}
        alt={altFor(name)}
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

export default PlantImage;
