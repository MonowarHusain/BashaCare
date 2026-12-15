"use client";

import React from "react";
import { Loader2 } from "lucide-react";

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "sage"
  | "peach"
  | "outline"
  | "ghost"
  | "destructive"
  | "bkash";

export type ButtonSize = "sm" | "md" | "lg" | "pill";

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  fullWidth?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "bg-primary hover:bg-primary-hover text-on-primary border border-transparent",
  secondary:
    "bg-secondary-container hover:bg-secondary-container/80 text-on-secondary-container border border-outline-variant",
  sage:
    "bg-secondary-container hover:bg-secondary-container/80 text-on-secondary-container border border-outline-variant",
  peach:
    "bg-tertiary-container hover:bg-tertiary-container/85 text-on-tertiary-container border border-tertiary/25",
  outline:
    "bg-surface-container-lowest hover:bg-surface-container text-fg border-[1.5px] border-outline-variant",
  ghost:
    "bg-transparent hover:bg-surface-container text-fg-muted hover:text-fg border border-transparent",
  destructive:
    "bg-danger hover:bg-danger/90 text-on-danger border border-transparent",
  bkash:
    "bg-bkash hover:bg-bkash-hover text-on-bkash border border-transparent",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "oe-btn-standard px-3.5 py-2 text-xs",
  md: "oe-btn-standard px-4 py-2.5 text-sm",
  lg: "oe-btn-primary px-5 py-3 text-base",
  pill: "oe-btn-pill px-6 py-3 text-base",
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  function Button(
    {
      variant = "primary",
      size = "md",
      loading = false,
      fullWidth = false,
      leftIcon,
      rightIcon,
      disabled,
      className = "",
      type = "button",
      children,
      ...rest
    },
    ref
  ) {
    const effectiveSize: ButtonSize =
      variant === "bkash" && size === "md" ? "pill" : size;

    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled || loading}
        aria-busy={loading || undefined}
        className={`inline-flex items-center justify-center gap-2 font-semibold leading-snug select-none focus-visible:outline-none ${
          SIZE_CLASSES[effectiveSize]
        } ${VARIANT_CLASSES[variant]} ${fullWidth ? "w-full" : ""} ${className}`}
        {...rest}
      >
        {loading ? (
          <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
        ) : (
          leftIcon && <span className="shrink-0 inline-flex">{leftIcon}</span>
        )}
        <span>{children}</span>
        {!loading && rightIcon && (
          <span className="shrink-0 inline-flex">{rightIcon}</span>
        )}
      </button>
    );
  }
);

export default Button;
