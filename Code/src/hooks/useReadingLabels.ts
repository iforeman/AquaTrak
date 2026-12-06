import { useEffect, useState } from "react";
import {
  READING_LABEL_DEFAULTS,
  loadReadingLabels,
  type ReadingParam,
  type ReadingLabel,
} from "../lib/readingLabels";

export function useReadingLabels(): { labels: Record<ReadingParam, ReadingLabel> } {
  const [labels, setLabels] =
    useState<Record<ReadingParam, ReadingLabel>>(READING_LABEL_DEFAULTS);

  useEffect(() => {
    let cancelled = false;
    void loadReadingLabels().then((next) => {
      if (!cancelled) setLabels(next);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return { labels };
}
