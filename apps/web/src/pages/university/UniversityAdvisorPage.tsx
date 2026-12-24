// University Advisor workspace: view assigned students, AI report summaries, review reports, and submit academic evaluations.
import { Loader2, Sparkles } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { apiClient, extractApiErrorMessage } from '@/lib/axios';

interface AssignedStudent {
  assignmentId: string;
  application: { id: string; status: string };
  student: { name: string; email: string };
  program: { title: string };
  organization: { name: string };
  project: { id: string; title: string } | null;
  latestReport: { id: string; weekNumber: number; status: string } | null;
}

export function UniversityAdvisorPage() {
  const [students, setStudents] = useState<AssignedStudent[]>([]);
  const [selected, setSelected] = useState<AssignedStudent | null>(null);
  const [reports, setReports] = useState<{ id: string; weekNumber: number; tasksCompleted: string; status: string }[]>([]);
  const [aiSummary, setAiSummary] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const [evalForm, setEvalForm] = useState({
    reportQualityScore: '85',
    presentationScore: '85',
    learningOutcomeScore: '85',
    overallScore: '85',
    feedback: '',
  });

  useEffect(() => {
    const load = async () => {
      try {
        const res = await apiClient.get('/api/v1/projects/my-students');
        const list: AssignedStudent[] = res.data.data ?? [];
        setStudents(list);
        if (list.length > 0) setSelected(list[0]);
      } catch (err) {
        setError(extractApiErrorMessage(err, 'Failed to load assigned students'));
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, []);

  const loadReports = async (appId: string) => {
    setAiSummary(null);
    try {
      const res = await apiClient.get(`/api/v1/projects/application/${appId}`);
      setReports(res.data.data.weeklyReports ?? []);
    } catch {
      setReports([]);
    }
  };

  useEffect(() => {
    if (selected) void loadReports(selected.application.id);
  }, [selected]);

  const handleReviewReport = async (reportId: string, status: 'REVIEWED' | 'NEEDS_REVISION') => {
    setError(null);
    setMessage(null);
    try {
      await apiClient.patch(`/api/v1/projects/reports/${reportId}/review`, {
        status,
        feedback: status === 'REVIEWED' ? 'Good progress.' : 'Please expand on deliverables and challenges.',
      });
      setMessage(`Report marked ${status}.`);
      if (selected) await loadReports(selected.application.id);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Report review failed'));
    }
  };

  const handleAiSummary = async () => {
    if (!selected?.project) return;
    setError(null);
    try {
      const res = await apiClient.get(`/api/v1/ai/projects/${selected.project.id}/summary`);
      setAiSummary(res.data.data.summary.executiveSummary);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Could not load AI summary'));
    }
  };

  const handleSubmitEval = async (e: FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setError(null);
    setMessage(null);
    try {
      const res = await apiClient.post(
        `/api/v1/projects/applications/${selected.application.id}/evaluations/academic`,
        {
          reportQualityScore: Number(evalForm.reportQualityScore),
          presentationScore: Number(evalForm.presentationScore),
          learningOutcomeScore: Number(evalForm.learningOutcomeScore),
          overallScore: Number(evalForm.overallScore),
          ...(evalForm.feedback.trim() ? { feedback: evalForm.feedback.trim() } : {}),
        },
      );
      const fr = res.data.data.finalResult;
      setMessage(
        fr
          ? `Academic evaluation saved! Auto Final Result: ${fr.weightedTotal}% (${fr.letterGrade} — ${fr.passStatus}).`
          : 'Academic evaluation submitted. Awaiting company evaluation.',
      );
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Evaluation submission failed'));
    }
  };

  if (loading) {
    return (
      <div className="flex items-center gap-2 p-8 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading assigned students...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">University Advisor Workspace</h2>
        <p className="text-sm text-muted-foreground">
          Monitor assigned students, summarize weekly reports with AI, and submit academic evaluations.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
      )}
      {message && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{message}</div>
      )}

      {students.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center text-sm text-muted-foreground">
            No students are currently assigned to you.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-3">
            {students.map((s) => (
              <Card
                key={s.assignmentId}
                className={`cursor-pointer ${selected?.assignmentId === s.assignmentId ? 'border-primary bg-accent/25' : ''}`}
                onClick={() => setSelected(s)}
              >
                <CardHeader className="p-4">
                  <CardTitle className="text-sm">{s.student.name}</CardTitle>
                  <CardDescription className="text-xs">
                    {s.organization.name} · {s.program.title}
                  </CardDescription>
                </CardHeader>
              </Card>
            ))}
          </div>

          {selected && (
            <div className="space-y-6 lg:col-span-2">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                  <div>
                    <CardTitle className="text-base">{selected.project?.title ?? 'No Project Yet'}</CardTitle>
                    <CardDescription>{selected.student.name}</CardDescription>
                  </div>
                  {selected.project && (
                    <Button size="sm" variant="outline" onClick={handleAiSummary}>
                      <Sparkles className="h-3.5 w-3.5" /> AI Summary
                    </Button>
                  )}
                </CardHeader>
                <CardContent className="space-y-3">
                  {aiSummary && (
                    <div className="rounded-lg border border-primary/30 bg-accent/30 p-3 text-xs">
                      {aiSummary}
                    </div>
                  )}
                  {reports.map((r) => (
                    <div key={r.id} className="rounded-lg border p-3 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold">Week {r.weekNumber}</span>
                        <StatusBadge status={r.status} />
                      </div>
                      <p className="mt-1">{r.tasksCompleted}</p>
                      <div className="mt-2 flex gap-2">
                        <Button size="sm" onClick={() => handleReviewReport(r.id, 'REVIEWED')}>
                          Mark Reviewed
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => handleReviewReport(r.id, 'NEEDS_REVISION')}>
                          Needs Revision
                        </Button>
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Submit Academic Evaluation</CardTitle>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleSubmitEval} className="space-y-3">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="space-y-1">
                        <Label>Report Quality (0–100)</Label>
                        <Input type="number" min={0} max={100} required value={evalForm.reportQualityScore} onChange={(e) => setEvalForm({ ...evalForm, reportQualityScore: e.target.value })} />
                      </div>
                      <div className="space-y-1">
                        <Label>Presentation (0–100)</Label>
                        <Input type="number" min={0} max={100} required value={evalForm.presentationScore} onChange={(e) => setEvalForm({ ...evalForm, presentationScore: e.target.value })} />
                      </div>
                      <div className="space-y-1">
                        <Label>Learning Outcome (0–100)</Label>
                        <Input type="number" min={0} max={100} required value={evalForm.learningOutcomeScore} onChange={(e) => setEvalForm({ ...evalForm, learningOutcomeScore: e.target.value })} />
                      </div>
                      <div className="space-y-1">
                        <Label>Overall Score (0–100)</Label>
                        <Input type="number" min={0} max={100} required value={evalForm.overallScore} onChange={(e) => setEvalForm({ ...evalForm, overallScore: e.target.value })} />
                      </div>
                    </div>
                    <div className="space-y-1">
                      <Label>Feedback</Label>
                      <Textarea value={evalForm.feedback} onChange={(e) => setEvalForm({ ...evalForm, feedback: e.target.value })} />
                    </div>
                    <Button type="submit">Submit Academic Evaluation</Button>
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

