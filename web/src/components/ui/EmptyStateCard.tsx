"use client";

import React from "react";
import { Inbox } from "lucide-react";
import Card from "@/components/ui/Card";
import Button, { ButtonVariant } from "@/components/ui/Button";

interface EmptyStateCardProps {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  actionVariant?: ButtonVariant;
  variant?: "default" | "muted" | "sage" | "peach";
  className?: string;
}

export function EmptyStateCard({
  icon,
  title,
  description,
  actionLabel,
  onAction,
  actionVariant = "primary",
  variant = "muted",
  className = "",
}: EmptyStateCardProps) {
  return (
    <Card
      variant={variant}
      padding="lg"
      className={`text-center flex flex-col items-center justify-center gap-3 ${className}`}
    >
      <div className="w-12 h-12 rounded-icon bg-surface-container-high border border-outline-variant flex items-center justify-center text-primary">
        {icon || <Inbox className="w-6 h-6" aria-hidden="true" />}
      </div>
      <div className="space-y-1 max-w-md">
        <h3 className="type-title-md text-fg">{title}</h3>
        {description && (
          <p className="text-sm text-fg-muted leading-relaxed">{description}</p>
        )}
      </div>
      {actionLabel && onAction && (
        <Button variant={actionVariant} size="md" onClick={onAction} className="mt-1">
          {actionLabel}
        </Button>
      )}
    </Card>
  );
}

export default EmptyStateCard;
