import { type ComponentType, type ReactNode } from 'react';

type IconProps = { className?: string };

function glyph(children: ReactNode): ComponentType<IconProps> {
  return function Glyph({ className }: IconProps) {
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={className}
        aria-hidden="true"
      >
        {children}
      </svg>
    );
  };
}

export const icons = {
  plus: glyph(<path d="M12 5v14M5 12h14" />),
  trash: glyph(<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6" />),
  edit: glyph(<path d="M12 20h9M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4Z" />),
  check: glyph(<path d="M20 6 9 17l-5-5" />),
  refresh: glyph(<path d="M21 12a9 9 0 1 1-2.64-6.36M21 3v6h-6" />),
  box: glyph(<path d="M21 8 12 3 3 8v8l9 5 9-5V8Z M3 8l9 5 9-5 M12 13v8" />),
  chevronsLeft: glyph(<path d="M11 17 6 12l5-5M18 17l-5-5 5-5" />),
  caretUp: glyph(<path d="M6 15l6-6 6 6" />),
  caretDown: glyph(<path d="M6 9l6 6 6-6" />),
} satisfies Record<string, ComponentType<IconProps>>;

export function Icon({ icon, className }: { icon?: ComponentType<IconProps>; className?: string }) {
  if (!icon) return null;
  const Cmp = icon;
  return <Cmp className={className} />;
}
