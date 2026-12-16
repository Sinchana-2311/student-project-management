import React from 'react';

interface EmptyStateProps {
  title: string;
  description: string;
  action?: React.ReactNode;
}

export function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <div className="rounded-lg border border-[#E8E8E5] bg-white px-6 py-10 text-center">
      <h3 className="font-display text-sm font-semibold text-[#252525]">{title}</h3>
      <p className="mx-auto mt-1 max-w-md text-xs text-[#777777]">{description}</p>
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}
