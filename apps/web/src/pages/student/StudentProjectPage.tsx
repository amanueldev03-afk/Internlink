// Student project execution page: view advisors/project, submit weekly reports, and read AI progress summaries.
import { Loader2, Sparkles } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { apiClient, extractApiErrorMessage } from '@/lib/axios';

interface AppRef {
  id: string;
  status: string;
  program: { title: string };
}

interface ExecutionData {
  advisors: { id: string; advisorType: string; advisor: { name: string; email: string } }[];
  project: {
    id: string;
    title: string;
    description: string | null;
    objectives: string | null;
    status: string;
  } | null;
  weeklyReports: {
    id: string;
    weekNumber: number;
    tasksCompleted: string;
    challenges: string | null;
    nextWeekPlan: string | null;
    status: string;
    advisorFeedback: string | null;
  }[];
  finalResult: {
    weightedTotal: string;
    letterGrade: string;
    passStatus: string;
  } | null;
}

interface AiSummary {
  totalReports: number;
  executiveSummary: string;
  completedHighlights: string[];
  keyChallenges: string[];
  recommendedNextSteps: string[];
}

export function StudentProjectPage() {
  const [apps, setApps] = useState<AppRef[]>([]);
  const [selectedAppId, setSelectedAppId] = useState('');
  const [execution, setExecution] = useState<ExecutionData | null>(null);
  const [summary, setSummary] = useState<AiSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const [reportForm, setReportForm] = useState({
    weekNumber: '1',
    tasksCompleted: '',
    challenges: '',
    nextWeekPlan: '',
  });

  useEffect(() => {
    const loadApps = async () => {
      try {
        const res = await apiClient.get('/api/v1/applications/my');
        const placed = (res.data.data ?? []).filter(
          (a: AppRef) => a.status === 'PLACED' || a.status === 'COMPLETED',
        );
        setApps(placed);
        if (placed.length > 0) setSelectedAppId(placed[0].id);
      } catch (err) {
        setError(extractApiErrorMessage(err, 'Failed to load placed internships'));
      } finally {
        setLoading(false);
      }
    };
    void loadApps();
  }, []);

  const loadExecution = async (appId: string) => {
    setError(null);
    setSummary(null);
    try {
      const res = await apiClient.get(`/api/v1/projects/application/${appId}`);
      setExecution(res.data.data);
      const nextWeek = (res.data.data.weeklyReports?.length ?? 0) + 1;
      setReportForm((prev) => ({ ...prev, weekNumber: String(nextWeek) }));
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to load project execution details'));
    }
  };

  useEffect(() => {
    if (selectedAppId) void loadExecution(selectedAppId);
  }, [selectedAppId]);

  const handleSubmitReport = async (e: FormEvent) => {
    e.preventDefault();
    if (!execution?.project) return;
    setSubmitting(true);
    setError(null);
    setMessage(null);
    try {
      await apiClient.post(`/api/v1/projects/${execution.project.id}/reports`, {
        weekNumber: Number(reportForm.weekNumber),
        tasksCompleted: reportForm.tasksCompleted.trim(),
        ...(reportForm.challenges.trim() ? { challenges: reportForm.challenges.trim() } : {}),
        ...(reportForm.nextWeekPlan.trim() ? { nextWeekPlan: reportForm.nextWeekPlan.trim() } : {}),
      });
      setMessage('Weekly report submitted!');
      setReportForm({ weekNumber: String(Number(reportForm.weekNumber) + 1), tasksCompleted: '', challenges: '', nextWeekPlan: '' });
      await loadExecution(selectedAppId);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to submit weekly report'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleAiSummary = async () => {
    if (!execution?.project) return;
    setError(null);
    try {
      const res = await apiClient.get(`/api/v1/ai/projects/${execution.project.id}/summary`);
      setSummary(res.data.data.summary);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to generate AI progress summary'));
    }
  };

  if (loading) {
    return (
      <div className="flex items-center gap-2 p-8 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading project workspace...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Project & Weekly Reports</h2>
          <p className="text-sm text-muted-foreground">View assigned advisors, submit weekly logs, and generate AI summaries.</p>
        </div>
        {apps.length > 1 && (
          <Select value={selectedAppId} onChange={(e) => setSelectedAppId(e.target.value)} className="w-64">
            {apps.map((a) => (
              <option key={a.id} value={a.id}>
                {a.program.title}
              </option>
            ))}
          </Select>
        )}
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
      )}
      {message && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{message}</div>
      )}

      {apps.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center text-sm text-muted-foreground">
            Once an internship officer marks your application as PLACED, your project workspace will appear here.
          </CardContent>
        </Card>
      ) : (
        execution && (
          <div className="space-y-6">
            <div className="grid gap-4 md:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Assigned Advisors</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 text-sm">
                  {execution.advisors.length === 0 ? (
                    <p className="text-muted-foreground">No advisors assigned yet.</p>
                  ) : (
                    execution.advisors.map((a) => (
                      <div key={a.id} className="flex justify-between rounded-lg border p-3">
                        <div>
                          <p className="font-medium">{a.advisor.name}</p>
                          <p className="text-xs text-muted-foreground">{a.advisor.email}</p>
                        </div>
                        <StatusBadge status={a.advisorType} />
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Final Evaluation Result</CardTitle>
                </CardHeader>
                <CardContent className="text-sm">
                  {execution.finalResult ? (
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-2xl font-bold">{execution.finalResult.weightedTotal}%</p>
                        <p className="text-xs text-muted-foreground">
                          Grade: {execution.finalResult.letterGrade}
                        </p>
                      </div>
                      <StatusBadge status={execution.finalResult.passStatus} />
                    </div>
                  ) : (
                    <p className="text-muted-foreground">Pending both company and academic evaluations.</p>
                  )}
                </CardContent>
              </Card>
            </div>

            {execution.project ? (
              <div className="grid gap-6 lg:grid-cols-2">
                <Card>
                  <CardHeader className="flex flex-row items-start justify-between">
                    <div>
                      <CardTitle>{execution.project.title}</CardTitle>
                      <CardDescription className="mt-1">{execution.project.description}</CardDescription>
                    </div>
                    <Button size="sm" variant="outline" onClick={handleAiSummary}>
                      <Sparkles className="h-3.5 w-3.5" /> AI Summary
                    </Button>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {summary && (
                      <div className="rounded-lg border border-primary/30 bg-accent/30 p-3 text-xs">
                        <p className="font-semibold">Executive Summary ({summary.totalReports} reports)</p>
                        <p className="mt-1 text-foreground/80">{summary.executiveSummary}</p>
                      </div>
                    )}
                    {execution.weeklyReports.map((r) => (
                      <div key={r.id} className="rounded-lg border p-3 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold">Week {r.weekNumber}</span>
                          <StatusBadge status={r.status} />
                        </div>
                        <p className="mt-1">{r.tasksCompleted}</p>
                        {r.advisorFeedback && (
                          <p className="mt-2 rounded bg-muted p-2 text-muted-foreground">
                            <span className="font-semibold text-foreground">Feedback:</span> {r.advisorFeedback}
                          </p>
                        )}
                      </div>
                    ))}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Submit Weekly Progress Report</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <form onSubmit={handleSubmitReport} className="space-y-3">
                      <div className="space-y-1.5">
                        <Label htmlFor="w-num">Week Number</Label>
                        <Input
                          id="w-num"
                          type="number"
                          min={1}
                          max={52}
                          required
                          value={reportForm.weekNumber}
                          onChange={(e) => setReportForm({ ...reportForm, weekNumber: e.target.value })}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="w-tasks">Tasks Completed</Label>
                        <Textarea
                          id="w-tasks"
                          required
                          value={reportForm.tasksCompleted}
                          onChange={(e) => setReportForm({ ...reportForm, tasksCompleted: e.target.value })}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="w-chal">Challenges</Label>
                        <Textarea
                          id="w-chal"
                          value={reportForm.challenges}
                          onChange={(e) => setReportForm({ ...reportForm, challenges: e.target.value })}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="w-next">Next Week Plan</Label>
                        <Textarea
                          id="w-next"
                          value={reportForm.nextWeekPlan}
                          onChange={(e) => setReportForm({ ...reportForm, nextWeekPlan: e.target.value })}
                        />
                      </div>
                      <Button type="submit" disabled={submitting} className="w-full">
                        {submitting ? 'Submitting...' : 'Submit Weekly Report'}
                      </Button>
                    </form>
                  </CardContent>
                </Card>
              </div>
            ) : (
              <Card>
                <CardContent className="p-6 text-sm text-muted-foreground">
                  Waiting for your company advisor to assign an internship project.
                </CardContent>
              </Card>
            )}
          </div>
        )
      )}
    </div>
  );
}

