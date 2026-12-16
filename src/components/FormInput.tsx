import React from 'react';

interface FormInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  hint?: string;
}

export function FormInput({ label, error, hint, id, className = '', ...props }: FormInputProps) {
  const inputId = id || `field-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  return (
    <div className="space-y-1.5">
      <label htmlFor={inputId} className="block text-xs font-medium text-[#252525]">
        {label}
      </label>
      <input
        id={inputId}
        className={`w-full rounded-md border bg-white px-3 py-2 text-sm text-[#252525] placeholder:text-[#999999] focus:outline-none ${
          error
            ? 'border-[#DC2626] focus:border-[#DC2626]'
            : 'border-[#E8E8E5] focus:border-[#252525]'
        } ${className}`}
        {...props}
      />
      {hint && !error && <p className="text-xs text-[#777777]">{hint}</p>}
      {error && <p className="text-xs text-[#DC2626]">{error}</p>}
    </div>
  );
}

interface FormTextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string;
  error?: string;
}

export function FormTextarea({
  label,
  error,
  id,
  className = '',
  ...props
}: FormTextareaProps) {
  const inputId = id || `field-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  return (
    <div className="space-y-1.5">
      <label htmlFor={inputId} className="block text-xs font-medium text-[#252525]">
        {label}
      </label>
      <textarea
        id={inputId}
        className={`w-full rounded-md border bg-white px-3 py-2 text-sm text-[#252525] placeholder:text-[#999999] focus:outline-none ${
          error
            ? 'border-[#DC2626] focus:border-[#DC2626]'
            : 'border-[#E8E8E5] focus:border-[#252525]'
        } ${className}`}
        {...props}
      />
      {error && <p className="text-xs text-[#DC2626]">{error}</p>}
    </div>
  );
}

interface FormSelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  error?: string;
  children: React.ReactNode;
}

export function FormSelect({
  label,
  error,
  id,
  className = '',
  children,
  ...props
}: FormSelectProps) {
  const inputId = id || `field-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  return (
    <div className="space-y-1.5">
      <label htmlFor={inputId} className="block text-xs font-medium text-[#252525]">
        {label}
      </label>
      <select
        id={inputId}
        className={`w-full rounded-md border bg-white px-3 py-2 text-sm text-[#252525] focus:outline-none ${
          error
            ? 'border-[#DC2626] focus:border-[#DC2626]'
            : 'border-[#E8E8E5] focus:border-[#252525]'
        } ${className}`}
        {...props}
      >
        {children}
      </select>
      {error && <p className="text-xs text-[#DC2626]">{error}</p>}
    </div>
  );
}
