"use client";

import React from "react";

export const oeInputClass =
  "oe-input w-full px-3.5 py-2.5 text-sm sm:text-base text-fg placeholder:text-fg-muted/80 focus:outline-none";

export const oeTextareaClass =
  "oe-input w-full px-3.5 py-3 text-sm sm:text-base text-fg placeholder:text-fg-muted/80 focus:outline-none min-h-[104px]";

export const oeSelectClass =
  "oe-input w-full px-3.5 py-2.5 text-sm sm:text-base text-fg focus:outline-none";

interface FormFieldProps {
  id: string;
  label: string;
  required?: boolean;
  hint?: string;
  error?: string | null;
  className?: string;
  children: React.ReactNode;
}

export function FormField({
  id,
  label,
  required = false,
  hint,
  error,
  className = "",
  children,
}: FormFieldProps) {
  return (
    <div className={`space-y-1.5 ${className}`}>
      <label
        htmlFor={id}
        className="block text-sm font-bold text-fg leading-snug"
      >
        <span>{label}</span>
        {required && (
          <span className="text-danger ml-1" aria-hidden="true">
            *
          </span>
        )}
      </label>
      {children}
      {hint && !error && (
        <p id={`${id}-hint`} className="text-xs text-fg-muted leading-relaxed">
          {hint}
        </p>
      )}
      {error && (
        <p
          id={`${id}-error`}
          role="alert"
          className="text-xs font-semibold text-danger leading-relaxed"
        >
          {error}
        </p>
      )}
    </div>
  );
}

export default FormField;
