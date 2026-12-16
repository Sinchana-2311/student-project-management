import { getStatusLabel } from '../utils/projectMetrics';

interface StatusBadgeProps {
  status: string;
}

const STYLE_MAP: Record<string, string> = {
  completed: 'bg-[#ECFDF3] text-[#166534] border-[#BBF7D0]',
  approved: 'bg-[#ECFDF3] text-[#166534] border-[#BBF7D0]',
  active: 'bg-[#F1F1EF] text-[#252525] border-[#D6D6D1]',
  in_progress: 'bg-[#FEF9C3]/70 text-[#854D0E] border-[#FDE68A]',
  in_review: 'bg-[#FEF9C3]/70 text-[#854D0E] border-[#FDE68A]',
  pending_review: 'bg-[#FEF9C3]/70 text-[#854D0E] border-[#FDE68A]',
  pending: 'bg-[#F7F7F5] text-[#666666] border-[#E8E8E5]',
  planning: 'bg-[#F7F7F5] text-[#666666] border-[#E8E8E5]',
  changes_requested: 'bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]',
  inactive: 'bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]',
  comment: 'bg-[#F7F7F5] text-[#52525B] border-[#E8E8E5]',
};

export function StatusBadge({ status }: StatusBadgeProps) {
  const style = STYLE_MAP[status] || 'bg-[#F7F7F5] text-[#52525B] border-[#E8E8E5]';
  return (
    <span
      className={`inline-flex items-center rounded border px-2 py-0.5 text-xs font-medium whitespace-nowrap shrink-0 ${style}`}
    >
      {getStatusLabel(status)}
    </span>
  );
}
