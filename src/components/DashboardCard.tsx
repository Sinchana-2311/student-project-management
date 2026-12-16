interface DashboardCardProps {
  label: string;
  value: number | string;
  hint?: string;
}

export function DashboardCard({ label, value, hint }: DashboardCardProps) {
  return (
    <div className="rounded-lg border border-[#E8E8E5] bg-white p-4">
      <div className="text-xs font-medium text-[#777777]">{label}</div>
      <div className="mt-1.5 font-display text-2xl font-semibold tracking-tight text-[#252525] tabular-nums">
        {value}
      </div>
      {hint && <div className="mt-1 text-xs text-[#777777]">{hint}</div>}
    </div>
  );
}
