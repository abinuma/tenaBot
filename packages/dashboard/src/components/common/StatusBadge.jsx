const STATUS_LABELS = Object.freeze({
  DRAFT: 'Draft', UNDER_REVIEW: 'In review', APPROVED: 'Approved', REJECTED: 'Needs changes',
  PUBLISHED: 'Published', UNPUBLISHED: 'Unpublished', ARCHIVED: 'Archived',
  PENDING: 'Pending', ANSWERED: 'Answered', ESCALATED: 'Escalated', ACTIVE: 'Active', INACTIVE: 'Inactive',
});

export default function StatusBadge({ status }) {
  const normalized = String(status ?? 'UNKNOWN').toUpperCase();
  return <span className={`status-badge status-${normalized.toLowerCase().replaceAll('_', '-')}`}>{STATUS_LABELS[normalized] ?? normalized.replaceAll('_', ' ')}</span>;
}
