import { Loader2 } from 'lucide-react';

interface LoadingSpinnerProps {
  label?: string;
  fullScreen?: boolean;
}

export function LoadingSpinner({ label = 'Loading...', fullScreen = false }: LoadingSpinnerProps) {
  if (fullScreen) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F7F7F5]">
        <div className="flex items-center gap-2.5 text-sm text-[#777777]">
          <Loader2 className="h-4 w-4 animate-spin text-[#252525]" />
          <span>{label}</span>
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-center py-12">
      <div className="flex items-center gap-2.5 text-sm text-[#777777]">
        <Loader2 className="h-4 w-4 animate-spin text-[#252525]" />
        <span>{label}</span>
      </div>
    </div>
  );
}
