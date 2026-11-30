"use client";

import { forwardRef } from "react";
import { motion, useReducedMotion } from "motion/react";
import { buttonClassName, type ButtonSize, type ButtonVariant } from "./buttonStyles";

/**
 * Button — the reference system's button family: 12px rounded rectangles,
 * flat fills, no gradients. primary = deep pine (the confident action),
 * vivid = lime (the ONE bright moment per screen), secondary = white card,
 * ghost = quiet text. 48px min height (mobile-design), AA contrast,
 * reduced-motion aware.
 */
export interface ButtonProps extends Omit<React.ComponentProps<typeof motion.button>, "children"> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  children?: React.ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "secondary", size = "md", loading, className = "", children, disabled, ...rest },
  ref
) {
  const reduced = useReducedMotion();
  return (
    <motion.button
      ref={ref}
      whileTap={reduced ? undefined : { scale: 0.98 }}
      transition={{ duration: 0.12 }}
      disabled={disabled || loading}
      className={buttonClassName(variant, size, className)}
      {...rest}
    >
      {loading ? (
        <span
          aria-hidden
          className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
        />
      ) : null}
      {children}
    </motion.button>
  );
});
