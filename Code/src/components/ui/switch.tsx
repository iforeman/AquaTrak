import * as React from "react";
import { cn } from "cn";

export interface SwitchProps
  extends React.ComponentPropsWithoutRef<"button"> {
  checked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
}

const Switch = React.forwardRef<
  React.ElementRef<"button">,
  SwitchProps
>(
  (
    {
      checked,
      onCheckedChange,
      className,
      type = "button",
      onClick,
      "aria-checked": ariaChecked,
      ...props
    },
    ref,
  ) => {
    const on = checked ?? (ariaChecked === true || ariaChecked === "true");
    return (
      <button
        ref={ref}
        role="switch"
        type={type}
        aria-checked={checked ?? ariaChecked}
        onClick={(e) => {
          onCheckedChange?.(!on);
          onClick?.(e);
        }}
        className={cn(
          "relative inline-flex h-[1.75rem] w-[3.25rem] flex-none cursor-pointer items-center rounded-full border bg-[var(--neu-surface)] transition-[box-shadow,border-color] duration-[var(--neu-speed)]",
          on
            ? "border-[var(--neu-accent)] shadow-[var(--neu-pressed-sm)]"
            : "border-[color-mix(in_srgb,var(--neu-accent)_30%,transparent)] shadow-[var(--neu-raised-sm)]",
          "after:absolute after:left-[0.2rem] after:top-[0.2rem] after:z-[1] after:h-[1.25rem] after:w-[1.25rem] after:rounded-full after:transition-[transform,background-color] after:duration-[var(--neu-speed)]",
          on
            ? "after:translate-x-[1.5rem] after:bg-[var(--neu-accent)]"
            : "after:translate-x-0 after:bg-[var(--neu-text-muted)]",
          "disabled:cursor-not-allowed disabled:opacity-55",
          className,
        )}
        {...props}
      />
    );
  },
);

Switch.displayName = "Switch";

export { Switch };
