// Reusable color-coded status badge for applications, placements, clearances, and documents.
import { Badge, type BadgeProps } from '@/components/ui/badge';

const STATUS_STYLE_MAP: Record<string, { label: string; variant: BadgeProps['variant'] }> = {
  // Application & Placement statuses
  DRAFT: { label: 'Draft', variant: 'outline' },
  SUBMITTED: { label: 'Submitted', variant: 'info' },
  UNDER_REVIEW: { label: 'Under Review', variant: 'info' },
  SHORTLISTED: { label: 'Shortlisted', variant: 'purple' },
  INTERVIEWING: { label: 'Interviewing', variant: 'purple' },
  COMPANY_ACCEPTED: { label: 'Company Accepted', variant: 'info' },
  DEPT_APPROVED: { label: 'Dept Approved', variant: 'success' },
  ACCEPTED: { label: 'Accepted', variant: 'success' },
  ESCALATED_TO_DEAN: { label: 'Escalated to Dean', variant: 'warning' },
  DEAN_APPROVED: { label: 'Dean Approved', variant: 'success' },
  DEAN_REJECTED: { label: 'Dean Rejected', variant: 'destructive' },
  PLACED: { label: 'Placed', variant: 'success' },
  COMPLETED: { label: 'Completed', variant: 'default' },
  REJECTED: { label: 'Rejected', variant: 'destructive' },
  WITHDRAWN: { label: 'Withdrawn', variant: 'outline' },

  // Clearance & Verification statuses
  PENDING: { label: 'Pending', variant: 'warning' },
  APPROVED: { label: 'Approved', variant: 'success' },
  VERIFIED: { label: 'Verified', variant: 'success' },
  CLEARED: { label: 'Cleared', variant: 'success' },
  INCOMPLETE: { label: 'Incomplete', variant: 'warning' },
  HOLD: { label: 'On Hold', variant: 'warning' },
  OPEN: { label: 'Open', variant: 'success' },
  CLOSED: { label: 'Closed', variant: 'secondary' },
  PASSED: { label: 'Passed', variant: 'success' },
  FAILED: { label: 'Failed', variant: 'destructive' },
};

interface StatusBadgeProps {
  status: string;
  className?: string;
}

export function StatusBadge({ status, className }: StatusBadgeProps) {
  const normalized = status.toUpperCase();
  const config = STATUS_STYLE_MAP[normalized] ?? {
    label: status.replaceAll('_', ' '),
    variant: 'secondary' as const,
  };

  return (
    <Badge variant={config.variant} className={className}>
      {config.label}
    </Badge>
  );
}
