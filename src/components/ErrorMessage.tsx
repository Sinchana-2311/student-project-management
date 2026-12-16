import { AlertCircle, CheckCircle2, X } from 'lucide-react';

interface ErrorMessageProps {
  message: string | null;
  type?: 'error' | 'success';
  onDismiss?: () => void;
}

export function ErrorMessage({ message, type = 'error', onDismiss }: ErrorMessageProps) {
  if (!message) return null;

  const isSuccess = type === 'success';
  return (
    <div
      role="alert"
      className={`flex items-start justify-between gap-3 rounded-md border px-3.5 py-2.5 text-xs ${
        isSuccess
          ? 'border-[#BBF7D0] bg-[#ECFDF3] text-[#166534]'
          : 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
      }`}
    >
      <div className="flex items-start gap-2">
        {isSuccess ? (
          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        ) : (
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        )}
        <span>{message}</span>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss message"
          className="shrink-0 opacity-70 hover:opacity-100"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}
