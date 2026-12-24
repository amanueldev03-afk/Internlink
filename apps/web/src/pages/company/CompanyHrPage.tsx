// Company HR workspace: publish independent internships, review/shortlist/accept applicants, assign COMPANY_ADVISOR.
import { Loader2, Plus } from 'lucide-react';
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
  status: string;
  slots: number;
  filledSlots: number;
}

interface ApplicantRow {
  id: string;
  status: string;
  student: { name: string; email: string };
  studentProfile: { studentIdNumber: string; cgpa: string | null } | null;
}

export function CompanyHrPage() {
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
    location: '',
    slots: '3',
    applicationDeadline: '',
  });

  const [advisorTarget, setAdvisorTarget] = useState<ApplicantRow | null>(null);
  const [advisorId, setAdvisorId] = useState('');

  const loadPrograms = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.get('/api/v1/internships', {
        params: { type: 'COMPANY_INDEPENDENT' },
      });
      const list: ProgramRow[] = res.data.data.items ?? [];
      setPrograms(list);
      if (list.length > 0 && !selectedProgramId) setSelectedProgramId(list[0].id);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to load company internships'));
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
      setError(extractApiErrorMessage(err, 'Could not load applicants'));
    }
  };

  useEffect(() => {
    void loadPrograms();
  }, []);

  useEffect(() => {
    if (selectedProgramId) void loadApplicants(selectedProgramId);
  }, [selectedProgramId]);

  const handleCreate = async (e: FormEvent) => {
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
        ...(newProg.location.trim() ? { location: newProg.location.trim() } : {}),
        slots: Number(newProg.slots),
        applicationDeadline: new Date(newProg.applicationDeadline).toISOString(),
        status: 'OPEN',
      });
      setCreateOpen(false);
      setNewProg({ title: '', description: '', requiredSkills: '', location: '', slots: '3', applicationDeadline: '' });
      setMessage('Internship opportunity published!');
      await loadPrograms();
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to publish internship'));
    }
  };

  const handleCompanyReview = async (
    appId: string,
    decision: 'SHORTLISTED' | 'COMPANY_ACCEPTED' | 'REJECTED',
  ) => {
    setError(null);
    setMessage(null);
    try {
      await apiClient.patch(`/api/v1/approvals/${appId}/company-review`, { decision });
      setMessage(`Applicant marked ${decision}.`);
      if (selectedProgramId) await loadApplicants(selectedProgramId);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Review failed'));
    }
  };

  const handleAssignAdvisor = async () => {
    if (!advisorTarget || !advisorId.trim()) return;
    setError(null);
    setMessage(null);
    try {
      await apiClient.post(`/api/v1/projects/applications/${advisorTarget.id}/advisors/company`, {
        advisorId: advisorId.trim(),
      });
      setAdvisorTarget(null);
      setAdvisorId('');
      setMessage('Company advisor assigned.');
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to assign company advisor'));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Company HR Portal</h2>
          <p className="text-sm text-muted-foreground">
            Publish internship roles, shortlist/accept applicants, and assign company advisors.
          </p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" /> Publish Internship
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
          <CardTitle className="text-base">Published Internships</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading...
            </div>
          ) : programs.length === 0 ? (
            <p className="text-sm text-muted-foreground">No company internships published yet.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Title</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Slots</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {programs.map((p) => (
                  <TableRow key={p.id} className={selectedProgramId === p.id ? 'bg-accent/30' : ''}>
                    <TableCell className="font-medium">{p.title}</TableCell>
                    <TableCell><StatusBadge status={p.status} /></TableCell>
                    <TableCell>{p.filledSlots} / {p.slots}</TableCell>
                    <TableCell className="text-right">
                      <Button size="sm" variant="outline" onClick={() => setSelectedProgramId(p.id)}>
                        View Applicants
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {selectedProgramId && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Applicants</CardTitle>
            <CardDescription>Shortlist, accept, or assign a company advisor to placed interns.</CardDescription>
          </CardHeader>
          <CardContent>
            {applicants.length === 0 ? (
              <p className="text-sm text-muted-foreground">No applicants yet.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Student</TableHead>
                    <TableHead>CGPA</TableHead>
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
                      <TableCell className="text-xs">{a.studentProfile?.cgpa ?? 'N/A'}</TableCell>
                      <TableCell><StatusBadge status={a.status} /></TableCell>
                      <TableCell className="space-x-1.5 text-right">
                        {['SUBMITTED', 'UNDER_REVIEW', 'SHORTLISTED', 'INTERVIEWING'].includes(a.status) && (
                          <>
                            <Button size="sm" variant="outline" onClick={() => handleCompanyReview(a.id, 'SHORTLISTED')}>
                              Shortlist
                            </Button>
                            <Button size="sm" onClick={() => handleCompanyReview(a.id, 'COMPANY_ACCEPTED')}>
                              Accept
                            </Button>
                            <Button size="sm" variant="destructive" onClick={() => handleCompanyReview(a.id, 'REJECTED')}>
                              Reject
                            </Button>
                          </>
                        )}
                        {a.status === 'PLACED' && (
                          <Button size="sm" variant="outline" onClick={() => setAdvisorTarget(a)}>
                            Assign Advisor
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

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Publish Company Internship</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreate} className="mt-4 space-y-3">
            <div className="space-y-1">
              <Label>Title</Label>
              <Input required value={newProg.title} onChange={(e) => setNewProg({ ...newProg, title: e.target.value })} />
            </div>
            <div className="space-y-1">
              <Label>Description</Label>
              <Textarea required value={newProg.description} onChange={(e) => setNewProg({ ...newProg, description: e.target.value })} />
            </div>
            <div className="space-y-1">
              <Label>Required Skills (comma-separated)</Label>
              <Input value={newProg.requiredSkills} onChange={(e) => setNewProg({ ...newProg, requiredSkills: e.target.value })} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Location</Label>
                <Input value={newProg.location} onChange={(e) => setNewProg({ ...newProg, location: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label>Slots</Label>
                <Input type="number" min={1} required value={newProg.slots} onChange={(e) => setNewProg({ ...newProg, slots: e.target.value })} />
              </div>
            </div>
            <div className="space-y-1">
              <Label>Deadline</Label>
              <Input type="date" required value={newProg.applicationDeadline} onChange={(e) => setNewProg({ ...newProg, applicationDeadline: e.target.value })} />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
              <Button type="submit">Publish</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(advisorTarget)} onOpenChange={(open) => !open && setAdvisorTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Assign Company Advisor</DialogTitle>
            <DialogDescription>Enter the COMPANY_ADVISOR user ID for {advisorTarget?.student.name}.</DialogDescription>
          </DialogHeader>
          <div className="mt-4 space-y-2">
            <Label>Company Advisor User ID</Label>
            <Input value={advisorId} onChange={(e) => setAdvisorId(e.target.value)} />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAdvisorTarget(null)}>Cancel</Button>
            <Button onClick={handleAssignAdvisor}>Assign</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

