// Reusable 3-office clearance checklist card (Dormitory, Finance, Student Union).
import { Building2, CheckCircle2, Clock, Users, Wallet, XCircle } from 'lucide-react';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import type {
  ClearanceChecklistItem,
  ClearanceOffice,
  OverallClearanceStatus,
} from '@/types';

const OFFICE_META: Record<
  ClearanceOffice,
  { title: string; subtitle: string; icon: typeof Building2 }
> = {
  DORM_ADMIN: {
    title: 'Dormitory Administration',
    subtitle: 'Room, key, and residence clearance',
    icon: Building2,
  },
  FINANCE_OFFICER: {
    title: 'Finance Office',
    subtitle: 'Tuition, fees, and stipend authorization',
    icon: Wallet,
  },
  STUDENT_UNION: {
    title: 'Student Union',
    subtitle: 'Meal card and student affairs clearance',
    icon: Users,
  },
};

const OFFICE_ORDER: ClearanceOffice[] = ['DORM_ADMIN', 'FINANCE_OFFICER', 'STUDENT_UNION'];

interface ClearanceChecklistProps {
  items: ClearanceChecklistItem[];
  overallStatus: OverallClearanceStatus;
  canReviewOffice?: ClearanceOffice | null;
  onApprove?: (item: ClearanceChecklistItem) => void;
  onReject?: (item: ClearanceChecklistItem) => void;
  loadingItemId?: string | null;
}

export function ClearanceChecklist({
  items,
  overallStatus,
  canReviewOffice,
  onApprove,
  onReject,
  loadingItemId,
}: ClearanceChecklistProps) {
  const byOffice = new Map(items.map((item) => [item.office, item]));

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
        <div>
          <CardTitle className="text-base">University Clearance Checklist</CardTitle>
          <CardDescription>
            All 3 offices must approve before the official acceptance letter can be issued.
          </CardDescription>
        </div>
        <StatusBadge status={overallStatus} />
      </CardHeader>
      <CardContent className="space-y-3">
        {OFFICE_ORDER.map((office) => {
          const meta = OFFICE_META[office];
          const Icon = meta.icon;
          const item = byOffice.get(office);
          const status = item?.status ?? 'PENDING';
          const isReviewable =
            item && status === 'PENDING' && canReviewOffice === office && (onApprove || onReject);
          const isLoading = item && loadingItemId === item.id;

          return (
            <div
              key={office}
              className={cn(
                'flex flex-col gap-3 rounded-lg border p-4 sm:flex-row sm:items-center sm:justify-between',
                status === 'APPROVED' && 'border-emerald-200 bg-emerald-50/40',
                status === 'REJECTED' && 'border-red-200 bg-red-50/40',
              )}
            >
              <div className="flex items-start gap-3">
                <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Icon className="h-4 w-4" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-foreground">{meta.title}</span>
                    {status === 'APPROVED' && (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    )}
                    {status === 'REJECTED' && <XCircle className="h-4 w-4 text-red-600" />}
                    {status === 'PENDING' && <Clock className="h-4 w-4 text-amber-600" />}
                  </div>
                  <p className="text-xs text-muted-foreground">{meta.subtitle}</p>
                  {item?.remarks && (
                    <p className="mt-1 text-xs text-foreground/80">
                      <span className="font-medium">Remarks:</span> {item.remarks}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <StatusBadge status={status} />
                {isReviewable && item && (
                  <div className="flex items-center gap-2">
                    {onApprove && (
                      <Button
                        size="sm"
                        disabled={Boolean(isLoading)}
                        onClick={() => onApprove(item)}
                      >
                        Approve
                      </Button>
                    )}
                    {onReject && (
                      <Button
                        size="sm"
                        variant="destructive"
                        disabled={Boolean(isLoading)}
                        onClick={() => onReject(item)}
                      >
                        Reject
                      </Button>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
