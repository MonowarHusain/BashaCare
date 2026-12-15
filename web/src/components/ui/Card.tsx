"use client";

import React from "react";

export type CardVariant = "default" | "muted" | "sage" | "peach" | "feature";
export type CardPadding = "none" | "sm" | "md" | "lg";

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: CardVariant;
  padding?: CardPadding;
}

const VARIANT_CLASSES: Record<CardVariant, string> = {
  default:
    "bg-surface-container-lowest border-[1.5px] border-outline-variant rounded-card text-fg",
  muted:
    "bg-surface-container-low border-[1.5px] border-outline-variant rounded-card text-fg",
  sage:
    "bg-secondary-container/75 border-[1.5px] border-outline-variant rounded-card text-on-secondary-container",
  peach:
    "bg-tertiary-container/80 border-[1.5px] border-tertiary/25 rounded-card text-on-tertiary-container",
  feature:
    "bg-surface-container-lowest border-[1.5px] border-outline-variant rounded-feature text-fg",
};

const PADDING_CLASSES: Record<CardPadding, string> = {
  none: "",
  sm: "p-3.5 sm:p-4",
  md: "p-4 sm:p-5",
  lg: "p-5 sm:p-6",
};

export const Card = React.forwardRef<HTMLDivElement, CardProps>(function Card(
  { variant = "default", padding = "md", className = "", children, ...rest },
  ref
) {
  return (
    <div
      ref={ref}
      className={`${VARIANT_CLASSES[variant]} ${PADDING_CLASSES[padding]} ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
});

export default Card;
