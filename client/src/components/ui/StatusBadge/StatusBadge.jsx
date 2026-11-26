const STATUS_MAP = {
  AVAILABLE: { cls: 'badge-success', label: 'Available' },
  ACTIVE: { cls: 'badge-success', label: 'Active' },
  INSIDE: { cls: 'badge-success', label: 'Inside Gym' },
  PUBLISHED: { cls: 'badge-success', label: 'Published' },
  COMPLETED: { cls: 'badge-gold', label: 'Completed' },
  UNDER_MAINTENANCE: { cls: 'badge-warning', label: 'Under Maintenance' },
  LOW_STOCK: { cls: 'badge-warning', label: 'Low Stock' },
  DRAFT: { cls: 'badge-warning', label: 'Draft' },
  AUTO_CLOSED: { cls: 'badge-warning', label: 'Auto-Closed' },
  OUTSIDE: { cls: '', label: 'Outside' },
  MEMBER: { cls: 'badge-gold', label: 'Monthly Member' },
  NON_MEMBER: { cls: '', label: 'Day Pass' },
  ADDITION: { cls: 'badge-success', label: 'Addition' },
  SALE: { cls: 'badge-gold', label: 'Sale' },
  ADJUSTMENT: { cls: 'badge-warning', label: 'Adjustment' },
  OUT_OF_STOCK: { cls: 'badge-danger', label: 'Out of Stock' },
  UNAVAILABLE: { cls: 'badge-danger', label: 'Unavailable' },
  RETIRED: { cls: 'badge-danger', label: 'Retired' },
  ARCHIVED: { cls: 'badge-danger', label: 'Archived' }
};

export function StatusBadge({ status, label }) {
  const entry = STATUS_MAP[status] || { cls: 'badge-gold', label: status };
  return <span className={`badge ${entry.cls}`}>{label || entry.label}</span>;
}
