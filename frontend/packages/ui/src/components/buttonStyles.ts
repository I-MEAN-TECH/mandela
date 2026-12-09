import { cn } from "../cn";

export const buttonVariants = {
  primary: "bg-primary text-on-primary hover:bg-primary-hover shadow-1 hover:shadow-2",
  vivid: "bg-accent text-on-accent hover:bg-accent-hover shadow-1 hover:shadow-2",
  secondary: "bg-surface text-text border border-border hover:bg-paper-100 shadow-1",
  ghost: "text-muted hover:text-text hover:bg-paper-100",
  danger: "bg-danger text-white hover:opacity-90 shadow-1",
} as const;

export const buttonSizes = {
  md: "h-12 px-s5 text-sm",
  lg: "h-14 px-s6 text-md",
  sm: "h-10 px-s4 text-xs",
  sm2: "h-8 px-s3 text-xs",
} as const;

export type ButtonVariant = keyof typeof buttonVariants;
export type ButtonSize = keyof typeof buttonSizes;

/** The same action contract for native buttons and navigation links. */
export function buttonClassName(variant: ButtonVariant = "secondary", size: ButtonSize = "md", className?: string) {
  return cn(
    "inline-flex select-none items-center justify-center gap-s2 whitespace-nowrap rounded-sm font-medium",
    "transition-[background-color,border-color,color,box-shadow,opacity] duration-150 ease-out",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bg",
    "disabled:opacity-50 disabled:pointer-events-none",
    buttonVariants[variant],
    buttonSizes[size],
    className,
  );
}
