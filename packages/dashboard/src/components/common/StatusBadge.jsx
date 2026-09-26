const STATUS_LABELS = Object.freeze({
  DRAFT: 'Draft',
  UNDER_REVIEW: 'In review',
  APPROVED: 'Approved',
  REJECTED: 'Needs changes',
  PUBLISHED: 'Published',
  UNPUBLISHED: 'Unpublished',
  ARCHIVED: 'Archived',
  PENDING: 'Pending',
  ANSWERED: 'Answered',
  ESCALATED: 'Escalated',
  ACTIVE: 'Active',
  INACTIVE: 'Inactive',
});

export default function StatusBadge({ status }) {
  const normalized = String(status ?? 'UNKNOWN').toUpperCase();
  const tones = {
    PUBLISHED: 'bg-emerald-50 text-emerald-800',
    APPROVED: 'bg-emerald-50 text-emerald-800',
    ANSWERED: 'bg-emerald-50 text-emerald-800',
    ACTIVE: 'bg-emerald-50 text-emerald-800',
    UNDER_REVIEW: 'bg-amber-50 text-amber-800',
    PENDING: 'bg-amber-50 text-amber-800',
    REJECTED: 'bg-rose-50 text-rose-800',
    ESCALATED: 'bg-rose-50 text-rose-800',
    ARCHIVED: 'bg-slate-100 text-slate-600',
    UNPUBLISHED: 'bg-slate-100 text-slate-600',
    INACTIVE: 'bg-slate-100 text-slate-600',
  };
  return (
    <span
      className={`inline-flex min-h-[22px] items-center whitespace-nowrap rounded-full px-2 text-[9px] font-bold ${tones[normalized] ?? 'bg-slate-100 text-slate-600'}`}
    >
      {STATUS_LABELS[normalized] ?? normalized.replaceAll('_', ' ')}
    </span>
  );
}
