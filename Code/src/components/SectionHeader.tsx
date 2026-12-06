import type { ReactNode } from 'react';

export function SectionHeader({
  title,
  caption,
  body,
}: {
  title: string;
  caption?: string;
  body?: ReactNode;
}) {
  return (
    <section className="space-y-2">
      <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
      {caption ? <p className="text-sm text-muted-foreground">{caption}</p> : null}
      {body}
    </section>
  );
}
