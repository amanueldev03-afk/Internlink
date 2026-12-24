// Company Advisor workspace: assign projects to interns, review weekly reports, and submit workplace evaluations.
import { Loader2, Sparkles } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { apiClient, extractApiErrorMessage } from '@/lib/axios';

interface AssignedIntern {
  assignmentId: string;
  application: { id: string; status: string };
  student: { name: string; email: string };
  program: { title: string };
  project: { id: string; title: string; description: string | null } | null;
}

export function CompanyAdvisorPage() {
  const [interns, setInterns] = useState<AssignedIntern[]>([]);
  const [selected, setSelected] = useState<AssignedIntern | null>(null);
  const [reports, setReports] = useState<{ id: string; weekNumber: number; tasksCompleted: string; status: string }[]>([]);
  const [aiSummary, setAiSummary] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const [projectForm, setProjectForm] = useState({ title: '', description: '', objectives: '' });
  const [evalForm, setEvalForm] = useState({
    technicalScore: '88',
    communicationScore: '86',
    teamworkScore: '88',
    punctualityScore: '90',
    overallScore: '88',
    feedback: '',
  });

  const loadInterns = async () => {
    setLoading(true);
    try {
      const res = await apiClient.get('/api/v1/projects/my-students');
      const list: AssignedIntern[] = res.data.data ?? [];
      setInterns(list);
      if (list.length > 0 && !selected) setSelected(list[0]);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to load assigned interns'));
    } finally {
      setLoading(false);
    }
  };

  const loadDetails = async (appId: string) => {
    setAiSummary(null);
    try {
      const res = await apiClient.get(`/api/v1/projects/application/${appId}`);
      setReports(res.data.data.weeklyReports ?? []);
    } catch {
      setReports([]);
    }
  };

  useEffect(() => {
    void loadInterns();
  }, []);

  useEffect(() => {
    if (selected) void loadDetails(selected.application.id);
  }, [selected]);

  const handleAssignProject = async (e: FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setError(null);
    setMessage(null);
    try {
      await apiClient.post('/api/v1/projects', {
        applicationId: selected.application.id,
        title: projectForm.title.trim(),
        description: projectForm.description.trim(),
        ...(projectForm.objectives.trim() ? { objectives: projectForm.objectives.trim() } : {}),
      });
      setMessage('Project assigned to intern!');
      setProjectForm({ title: '', description: '', objectives: '' });
      await loadInterns();
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Project assignment failed'));
    }
  };

  const handleReviewReport = async (reportId: string, status: 'REVIEWED' | 'NEEDS_REVISION') => {
    setError(null);
    setMessage(null);
    try {
      await apiClient.patch(`/api/v1/projects/reports/${reportId}/review`, {
        status,
        feedback: status === 'REVIEWED' ? 'Solid progress this week.' : 'Please revise with clearer details.',
      });
      setMessage(`Report marked ${status}.`);
      if (selected) await loadDetails(selected.application.id);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Report review failed'));
    }
  };

  const handleAiSummary = async () => {
    if (!selected?.project) return;
    try {
      const res = await apiClient.get(`/api/v1/ai/projects/${selected.project.id}/summary`);
      setAiSummary(res.data.data.summary.executiveSummary);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to fetch AI summary'));
    }
  };

  const handleSubmitEval = async (e: FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setError(null);
    setMessage(null);
    try {
      const res = await apiClient.post(
        `/api/v1/projects/applications/${selected.application.id}/evaluations/company`,
        {
          technicalScore: Number(evalForm.technicalScore),
          communicationScore: Number(evalForm.communicationScore),
          teamworkScore: Number(evalForm.teamworkScore),
          punctualityScore: Number(evalForm.punctualityScore),
          overallScore: Number(evalForm.overallScore),
          ...(evalForm.feedback.trim() ? { feedback: evalForm.feedback.trim() } : {}),
        },
      );
      const fr = res.data.data.finalResult;
      setMessage(
        fr
          ? `Workplace evaluation saved! Auto Final Result: ${fr.weightedTotal}% (${fr.letterGrade} — ${fr.passStatus}).`
          : 'Workplace evaluation submitted. Awaiting academic evaluation.',
      );
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Evaluation submission failed'));
    }
  };

  if (loading) {
    return (
      <div className="flex items-center gap-2 p-8 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading assigned interns...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Company Advisor Workspace</h2>
        <p className="text-sm text-muted-foreground">
          Assign internship projects, review weekly reports, and submit workplace evaluations.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
      )}
      {message && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{message}</div>
      )}

      {interns.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center text-sm text-muted-foreground">
            No interns are currently assigned to you.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-3">
            {interns.map((item) => (
              <Card
                key={item.assignmentId}
                className={`cursor-pointer ${selected?.assignmentId === item.assignmentId ? 'border-primary bg-accent/25' : ''}`}
                onClick={() => setSelected(item)}
              >
                <CardHeader className="p-4">
                  <CardTitle className="text-sm">{item.student.name}</CardTitle>
                  <CardDescription className="text-xs">{item.program.title}</CardDescription>
                </CardHeader>
              </Card>
            ))}
          </div>

          {selected && (
            <div className="space-y-6 lg:col-span-2">
              {!selected.project ? (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Assign Project to {selected.student.name}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <form onSubmit={handleAssignProject} className="space-y-3">
                      <div className="space-y-1">
                        <Label>Project Title</Label>
                        <Input required value={projectForm.title} onChange={(e) => setProjectForm({ ...projectForm, title: e.target.value })} />
                      </div>
                      <div className="space-y-1">
                        <Label>Description</Label>
                        <Textarea required value={projectForm.description} onChange={(e) => setProjectForm({ ...projectForm, description: e.target.value })} />
                      </div>
                      <div className="space-y-1">
                        <Label>Objectives (optional)</Label>
                        <Textarea value={projectForm.objectives} onChange={(e) => setProjectForm({ ...projectForm, objectives: e.target.value })} />
                      </div>
                      <Button type="submit">Assign Project</Button>
                    </form>
                  </CardContent>
                </Card>
              ) : (
                <Card>
                  <CardHeader className="flex flex-row items-center justify-between">
                    <div>
                      <CardTitle className="text-base">{selected.project.title}</CardTitle>
                      <CardDescription>{selected.project.description}</CardDescription>
                    </div>
                    <Button size="sm" variant="outline" onClick={handleAiSummary}>
                      <Sparkles className="h-3.5 w-3.5" /> AI Summary
                    </Button>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {aiSummary && (
                      <div className="rounded-lg border border-primary/30 bg-accent/30 p-3 text-xs">{aiSummary}</div>
                    )}
                    {reports.map((r) => (
                      <div key={r.id} className="rounded-lg border p-3 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold">Week {r.weekNumber}</span>
                          <StatusBadge status={r.status} />
                        </div>
                        <p className="mt-1">{r.tasksCompleted}</p>
                        <div className="mt-2 flex gap-2">
                          <Button size="sm" onClick={() => handleReviewReport(r.id, 'REVIEWED')}>Reviewed</Button>
                          <Button size="sm" variant="outline" onClick={() => handleReviewReport(r.id, 'NEEDS_REVISION')}>Needs Revision</Button>
                        </div>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              )}

              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Submit Workplace Evaluation</CardTitle>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleSubmitEval} className="space-y-3">
                    <div className="grid gap-3 sm:grid-cols-3">
                      <div className="space-y-1">
                        <Label>Technical</Label>
                        <Input type="number" min={0} max={100} required value={evalForm.technicalScore} onChange={(e) => setEvalForm({ ...evalForm, technicalScore: e.target.value })} />
                      </div>
                      <div className="space-y-1">
                        <Label>Communication</Label>
                        <Input type="number" min={0} max={100} required value={evalForm.communicationScore} onChange={(e) => setEvalForm({ ...evalForm, communicationScore: e.target.value })} />
                      </div>
                      <div className="space-y-1">
                        <Label>Teamwork</Label>
                        <Input type="number" min={0} max={100} required value={evalForm.teamworkScore} onChange={(e) => setEvalForm({ ...evalForm, teamworkScore: e.target.value })} />
                      </div>
                      <div className="space-y-1">
                        <Label>Punctuality</Label>
                        <Input type="number" min={0} max={100} required value={evalForm.punctualityScore} onChange={(e) => setEvalForm({ ...evalForm, punctualityScore: e.target.value })} />
                      </div>
                      <div className="space-y-1 sm:col-span-2">
                        <Label>Overall Score (0–100)</Label>
                        <Input type="number" min={0} max={100} required value={evalForm.overallScore} onChange={(e) => setEvalForm({ ...evalForm, overallScore: e.target.value })} />
                      </div>
                    </div>
                    <div className="space-y-1">
                      <Label>Feedback</Label>
                      <Textarea value={evalForm.feedback} onChange={(e) => setEvalForm({ ...evalForm, feedback: e.target.value })} />
                    </div>
                    <Button type="submit">Submit Workplace Evaluation</Button>
                  </form>
                </CardContent>
              </Card>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

