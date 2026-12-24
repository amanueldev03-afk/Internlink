// Dean escalation queue showing ONLY placements flagged as escalated or out-of-policy.
import { Loader2, ShieldAlert } from 'lucide-react';
import { useEffect, useState } from 'react';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { apiClient, extractApiErrorMessage } from '@/lib/axios';

interface EscalatedApp {
  id: string;
  status: string;
  deanApprovalStatus: string;
  escalationReason: string | null;
  escalatedAt: string | null;
  student: { name: string; email: string };
  studentProfile: { studentIdNumber: string; cgpa: string | null; academicYear: number } | null;
  program: { title: string; type: string; remainingSlots: number };
  organization: { name: string };
}

export function DeanApprovalsPage() {
  const [items, setItems] = useState<EscalatedApp[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const [reviewTarget, setReviewTarget] = useState<{
    app: EscalatedApp;
    decision: 'DEAN_APPROVED' | 'DEAN_REJECTED';
  } | null>(null);
  const [comments, setComments] = useState('');

  const loadQueue = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.get('/api/v1/approvals/dean/pending');
      setItems(res.data.data.items ?? []);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to load Dean escalation queue'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadQueue();
  }, []);

  const submitDecision = async () => {
    if (!reviewTarget) return;
    setError(null);
    setMessage(null);
    try {
      await apiClient.patch(`/api/v1/approvals/${reviewTarget.app.id}/dean-review`, {
        decision: reviewTarget.decision,
        ...(comments.trim() ? { comments: comments.trim() } : {}),
      });
      setMessage(`Escalated placement marked ${reviewTarget.decision}.`);
      setReviewTarget(null);
      setComments('');
      await loadQueue();
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to submit Dean decision'));
    }
  };

  if (loading) {
    return (
      <div className="flex items-center gap-2 p-8 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading escalated placements...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
          <ShieldAlert className="h-6 w-6 text-amber-600" />
          Dean Escalation Queue
        </h2>
        <p className="text-sm text-muted-foreground">
          Only placements explicitly flagged as escalated, special, or out-of-policy appear here.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
      )}
      {message && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{message}</div>
      )}

      {items.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center text-sm text-muted-foreground">
            No escalated placements currently require Dean approval.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {items.map((item) => (
            <Card key={item.id}>
              <CardHeader className="flex flex-row items-start justify-between gap-2">
                <div>
                  <CardTitle className="text-base">
                    {item.student.name} → {item.program.title}
                  </CardTitle>
                  <CardDescription>
                    {item.organization.name} · ID {item.studentProfile?.studentIdNumber ?? 'N/A'} · CGPA{' '}
                    {item.studentProfile?.cgpa ?? 'N/A'}
                  </CardDescription>
                </div>
                <StatusBadge status={item.status} />
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                  <span className="font-semibold">Escalation Reason:</span>{' '}
                  {item.escalationReason ?? 'No reason provided'}
                </div>
                <div className="flex gap-2">
                  <Button onClick={() => setReviewTarget({ app: item, decision: 'DEAN_APPROVED' })}>
                    Approve Exception
                  </Button>
                  <Button
                    variant="destructive"
                    onClick={() => setReviewTarget({ app: item, decision: 'DEAN_REJECTED' })}
                  >
                    Reject
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={Boolean(reviewTarget)} onOpenChange={(open) => !open && setReviewTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Confirm {reviewTarget?.decision === 'DEAN_APPROVED' ? 'Dean Approval' : 'Dean Rejection'}
            </DialogTitle>
            <DialogDescription>{reviewTarget?.app.student.name}</DialogDescription>
          </DialogHeader>
          <div className="mt-4 space-y-2">
            <Label>Comments / Decision Rationale</Label>
            <Textarea value={comments} onChange={(e) => setComments(e.target.value)} />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setReviewTarget(null)}>Cancel</Button>
            <Button
              variant={reviewTarget?.decision === 'DEAN_REJECTED' ? 'destructive' : 'default'}
              onClick={submitDecision}
            >
              Submit Decision
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

