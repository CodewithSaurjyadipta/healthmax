import { forwardRef, useId, type InputHTMLAttributes, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/utils/cn";

const BASE_FIELD =
  "w-full rounded-[6px] border border-outline-variant bg-surface-lowest px-3.5 text-[15px] text-on-surface placeholder:text-outline transition-colors duration-120 focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/20 disabled:bg-surface-low disabled:text-on-surface-variant disabled:cursor-not-allowed";

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  helperText?: string;
  error?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, helperText, error, id, className, ...props },
  ref,
) {
  const generatedId = useId();
  const inputId = id ?? props.name ?? generatedId;
  return (
    <div className="w-full space-y-1.5">
      {label ? (
        <label
          htmlFor={inputId}
          className="block font-label text-[13px] font-medium text-on-surface"
        >
          {label}
          {props.required ? <span className="text-error ml-0.5">*</span> : null}
        </label>
      ) : null}
      <input
        ref={ref}
        id={inputId}
        aria-invalid={Boolean(error)}
        className={cn(
          BASE_FIELD,
          "h-11",
          error && "border-error focus:border-error focus:ring-error/20",
          className,
        )}
        {...props}
      />
      {error ? (
        <p className="text-[12px] text-error" role="alert">
          {error}
        </p>
      ) : helperText ? (
        <p className="text-[12px] text-on-surface-variant">{helperText}</p>
      ) : null}
    </div>
  );
});

export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  helperText?: string;
  error?: string;
  options: SelectOption[];
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(
  function Select(
    { label, helperText, error, id, options, className, ...props },
    ref,
  ) {
    const selectId = id ?? props.name;
    return (
      <div className="w-full space-y-1.5">
        {label ? (
          <label
            htmlFor={selectId}
            className="block font-label text-[13px] font-medium text-on-surface"
          >
            {label}
            {props.required ? (
              <span className="text-error ml-0.5">*</span>
            ) : null}
          </label>
        ) : null}
        <select
          ref={ref}
          id={selectId}
          aria-invalid={Boolean(error)}
          className={cn(
            BASE_FIELD,
            "h-11 pr-9",
            error && "border-error focus:border-error focus:ring-error/20",
            className,
          )}
          {...props}
        >
          {options.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        {error ? (
          <p className="text-[12px] text-error" role="alert">
            {error}
          </p>
        ) : helperText ? (
          <p className="text-[12px] text-on-surface-variant">{helperText}</p>
        ) : null}
      </div>
    );
  },
);

export interface TextareaProps
  extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  helperText?: string;
  error?: string;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  function Textarea(
    { label, helperText, error, id, className, rows = 4, ...props },
    ref,
  ) {
    const textareaId = id ?? props.name;
    return (
      <div className="w-full space-y-1.5">
        {label ? (
          <label
            htmlFor={textareaId}
            className="block font-label text-[13px] font-medium text-on-surface"
          >
            {label}
            {props.required ? (
              <span className="text-error ml-0.5">*</span>
            ) : null}
          </label>
        ) : null}
        <textarea
          ref={ref}
          id={textareaId}
          rows={rows}
          aria-invalid={Boolean(error)}
          className={cn(
            BASE_FIELD,
            "py-2.5",
            error && "border-error focus:border-error focus:ring-error/20",
            className,
          )}
          {...props}
        />
        {error ? (
          <p className="text-[12px] text-error" role="alert">
            {error}
          </p>
        ) : helperText ? (
          <p className="text-[12px] text-on-surface-variant">{helperText}</p>
        ) : null}
      </div>
    );
  },
);
