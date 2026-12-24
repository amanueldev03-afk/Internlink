// Department Coordinator workspace: create programs, review applicants, escalate to Dean, assign UNIV_ADVISOR.
import { Loader2, Plus, ShieldAlert } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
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
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';
import { apiClient, extractApiErrorMessage } from '@/lib/axios';

interface ProgramRow {
  id: string;
  title: string;
  type: string;
  status: string;
  slots: number;
  filledSlots: number;
  remainingSlots: number;
}

interface ApplicantRow {
  id: string;
  status: string;
  isEscalated: boolean;
  deanApprovalStatus: string;
  student: { id: string; name: string; email: string };
  studentProfile: { studentIdNumber: string; cgpa: string | null; academicYear: number } | null;
}

export function CoordinatorDashboardPage() {
  const [programs, setPrograms] = useState<ProgramRow[]>([]);
  const [selectedProgramId, setSelectedProgramId] = useState<string | null>(null);
  const [applicants, setApplicants] = useState<ApplicantRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [newProg, setNewProg] = useState({
    title: '',
    description: '',
    requiredSkills: '',
    slots: '5',
    minCgpa: '2.50',
    applicationDeadline: '',
  });

  const [escalateApp, setEscalateApp] = useState<ApplicantRow | null>(null);
  const [escalationReason, setEscalationReason] = useState('');
  const [advisorApp, setAdvisorApp] = useState<ApplicantRow | null>(null);
  const [advisorId, setAdvisorId] = useState('');

  const loadPrograms = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.get('/api/v1/internships');
      const items: ProgramRow[] = res.data.data.items ?? [];
      setPrograms(items);
      if (items.length > 0 && !selectedProgramId) setSelectedProgramId(items[0].id);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to load internship programs'));
    } finally {
      setLoading(false);
    }
  };

  const loadApplicants = async (programId: string) => {
    try {
      const res = await apiClient.get(`/api/v1/applications/program/${programId}`);
      setApplicants(res.data.data.applicants ?? []);
    } catch (err) {
      setApplicants([]);
      setError(extractApiErrorMessage(err, 'Could not load applicants for this program'));
    }
  };

  useEffect(() => {
    void loadPrograms();
  }, []);

  useEffect(() => {
    if (selectedProgramId) void loadApplicants(selectedProgramId);
  }, [selectedProgramId]);

  const handleCreateProgram = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    try {
      await apiClient.post('/api/v1/internships', {
        title: newProg.title.trim(),
        description: newProg.description.trim(),
        requiredSkills: newProg.requiredSkills
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        slots: Number(newProg.slots),
        minCgpa: newProg.minCgpa ? Number(newProg.minCgpa) : undefined,
        applicationDeadline: new Date(newProg.applicationDeadline).toISOString(),
        status: 'OPEN',
      });
      setCreateOpen(false);
      setNewProg({ title: '', description: '', requiredSkills: '', slots: '5', minCgpa: '2.50', applicationDeadline: '' });
      setMessage('University internship program created and opened.');
      await loadPrograms();
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to create program'));
    }
  };

  const handleToggleStatus = async (prog: ProgramRow) => {
    const nextStatus = prog.status === 'OPEN' ? 'CLOSED' : 'OPEN';
    try {
      await apiClient.patch(`/api/v1/internships/${prog.id}/status`, { status: nextStatus });
      setMessage(`Program status updated to ${nextStatus}.`);
      await loadPrograms();
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to update status'));
    }
  };

  const handleReview = async (appId: string, decision: 'DEPT_APPROVED' | 'REJECTED') => {
    setError(null);
    setMessage(null);
    try {
      await apiClient.patch(`/api/v1/approvals/${appId}/coordinator-review`, { decision });
      setMessage(`Application marked ${decision}.`);
      if (selectedProgramId) await loadApplicants(selectedProgramId);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Review failed'));
    }
  };

  const handleEscalate = async () => {
    if (!escalateApp || !escalationReason.trim()) return;
    setError(null);
    setMessage(null);
    try {
      await apiClient.patch(`/api/v1/approvals/${escalateApp.id}/coordinator-review`, {
        isEscalated: true,
        escalationReason: escalationReason.trim(),
      });
      setEscalateApp(null);
      setEscalationReason('');
      setMessage('Placement flagged and escalated to Dean for conditional review.');
      if (selectedProgramId) await loadApplicants(selectedProgramId);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Escalation failed'));
    }
  };

  const handleAssignAdvisor = async () => {
    if (!advisorApp || !advisorId.trim()) return;
    setError(null);
    setMessage(null);
    try {
      await apiClient.post(`/api/v1/projects/applications/${advisorApp.id}/advisors/university`, {
        advisorId: advisorId.trim(),
      });
      setAdvisorApp(null);
      setAdvisorId('');
      setMessage('University advisor assigned successfully.');
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to assign university advisor'));
    }
  };

  if (loading) {
    return (
      <div className="flex items-center gap-2 p-8 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading coordinator workspace...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Department Coordinator Workspace</h2>
          <p className="text-sm text-muted-foreground">
            Manage department internships, review applicants, escalate exceptions to the Dean, and assign university advisors.
          </p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" /> New Program
        </Button>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
      )}
      {message && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{message}</div>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Internship Programs</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Title</TableHead>
                <TableHead>Track</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Slots</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {programs.map((p) => (
                <TableRow
                  key={p.id}
                  className={selectedProgramId === p.id ? 'bg-accent/30' : ''}
                >
                  <TableCell className="font-medium">{p.title}</TableCell>
                  <TableCell className="text-xs">{p.type.replaceAll('_', ' ')}</TableCell>
                  <TableCell><StatusBadge status={p.status} /></TableCell>
                  <TableCell>{p.filledSlots} / {p.slots}</TableCell>
                  <TableCell className="space-x-2 text-right">
                    <Button size="sm" variant="outline" onClick={() => setSelectedProgramId(p.id)}>
                      Applicants
                    </Button>
                    <Button size="sm" variant="secondary" onClick={() => handleToggleStatus(p)}>
                      {p.status === 'OPEN' ? 'Close' : 'Open'}
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {selectedProgramId && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Applicants Review</CardTitle>
            <CardDescription>Approve, reject, or escalate out-of-policy placements to the Dean.</CardDescription>
          </CardHeader>
          <CardContent>
            {applicants.length === 0 ? (
              <p className="text-sm text-muted-foreground">No applicants for the selected program.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Student</TableHead>
                    <TableHead>ID / CGPA</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {applicants.map((a) => (
                    <TableRow key={a.id}>
                      <TableCell>
                        <p className="font-medium">{a.student.name}</p>
                        <p className="text-xs text-muted-foreground">{a.student.email}</p>
                      </TableCell>
                      <TableCell className="text-xs">
                        {a.studentProfile?.studentIdNumber ?? 'N/A'} · CGPA {a.studentProfile?.cgpa ?? 'N/A'}
                      </TableCell>
                      <TableCell><StatusBadge status={a.status} /></TableCell>
                      <TableCell className="space-x-1.5 text-right">
                        {['SUBMITTED', 'UNDER_REVIEW', 'COMPANY_ACCEPTED'].includes(a.status) && (
                          <>
                            <Button size="sm" onClick={() => handleReview(a.id, 'DEPT_APPROVED')}>
                              Approve
                            </Button>
                            <Button size="sm" variant="outline" onClick={() => setEscalateApp(a)}>
                              <ShieldAlert className="h-3.5 w-3.5" /> Escalate
                            </Button>
                            <Button size="sm" variant="destructive" onClick={() => handleReview(a.id, 'REJECTED')}>
                              Reject
                            </Button>
                          </>
                        )}
                        {a.status === 'PLACED' && (
                          <Button size="sm" variant="outline" onClick={() => setAdvisorApp(a)}>
                            Assign Univ Advisor
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      )}

      {/* Create Program Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create University Program</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateProgram} className="mt-4 space-y-3">
            <div className="space-y-1.5">
              <Label>Title</Label>
              <Input required value={newProg.title} onChange={(e) => setNewProg({ ...newProg, title: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Description</Label>
              <Textarea required value={newProg.description} onChange={(e) => setNewProg({ ...newProg, description: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Required Skills (comma-separated)</Label>
              <Input value={newProg.requiredSkills} onChange={(e) => setNewProg({ ...newProg, requiredSkills: e.target.value })} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Slots</Label>
                <Input type="number" min={1} required value={newProg.slots} onChange={(e) => setNewProg({ ...newProg, slots: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>Min CGPA</Label>
                <Input type="number" step="0.01" min={0} max={4} value={newProg.minCgpa} onChange={(e) => setNewProg({ ...newProg, minCgpa: e.target.value })} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Application Deadline</Label>
              <Input type="date" required value={newProg.applicationDeadline} onChange={(e) => setNewProg({ ...newProg, applicationDeadline: e.target.value })} />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
              <Button type="submit">Create & Open</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Escalate to Dean Dialog */}
      <Dialog open={Boolean(escalateApp)} onOpenChange={(open) => !open && setEscalateApp(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Escalate Placement to Dean</DialogTitle>
            <DialogDescription>
              Use only for special, cross-department, or out-of-policy placements.
            </DialogDescription>
          </DialogHeader>
          <div className="mt-4 space-y-2">
            <Label>Escalation Reason (required)</Label>
            <Textarea
              required
              placeholder="Explain why Dean sign-off is required..."
              value={escalationReason}
              onChange={(e) => setEscalationReason(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEscalateApp(null)}>Cancel</Button>
            <Button onClick={handleEscalate}>Flag & Escalate</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Assign Advisor Dialog */}
      <Dialog open={Boolean(advisorApp)} onOpenChange={(open) => !open && setAdvisorApp(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Assign University Advisor</DialogTitle>
            <DialogDescription>Enter the UNIV_ADVISOR user ID for {advisorApp?.student.name}.</DialogDescription>
          </DialogHeader>
          <div className="mt-4 space-y-2">
            <Label>Advisor User ID</Label>
            <Input
              placeholder="Paste UNIV_ADVISOR user ID"
              value={advisorId}
              onChange={(e) => setAdvisorId(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAdvisorApp(null)}>Cancel</Button>
            <Button onClick={handleAssignAdvisor}>Assign Advisor</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

