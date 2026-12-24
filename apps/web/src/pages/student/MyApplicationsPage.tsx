// Student application tracker with approval timeline, 3-office clearance checklist, accommodation, documents, and AI career report.
import { Award, FileText, Loader2, Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ClearanceChecklist } from '@/components/shared/ClearanceChecklist';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { Badge } from '@/components/ui/badge';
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
import { Textarea } from '@/components/ui/textarea';
import { apiClient, extractApiErrorMessage } from '@/lib/axios';
import type { ClearanceChecklistItem, OverallClearanceStatus } from '@/types';

interface ApprovalLog {
  id: string;
  stage: string;
  decision: string;
  actorRole: string;
  actorName: string;
  toStatus: string | null;
  comments: string | null;
  createdAt: string;
}

interface MyApplication {
  id: string;
  status: string;
  isEscalated: boolean;
  escalationReason: string | null;
  deanApprovalStatus: string;
  submittedAt: string;
  program: { id: string; title: string; type: string };
  organization: { id: string; name: string };
  approvalLogs: ApprovalLog[];
}

interface ClearanceDetail {
  overallStatus: OverallClearanceStatus;
  items: ClearanceChecklistItem[];
  accommodationRequests: {
    id: string;
    status: string;
    dormitoryName: string | null;
    roomNumber: string | null;
    bedNumber: string | null;
  }[];
}

interface OfficialDoc {
  id: string;
  type: string;
  documentCode: string;
  verificationCode: string;
  cloudinaryUrl: string;
  status: string;
  verifyPath: string;
}

interface CareerReport {
  currentLevel: string;
  demonstratedSkills: string[];
  skillsToImprove: string[];
  recommendedRoles: { role: string; fitScore: number; reason: string }[];
  nextSteps: string[];
}

export function MyApplicationsPage() {
  const [applications, setApplications] = useState<MyApplication[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [clearance, setClearance] = useState<ClearanceDetail | null>(null);
  const [documents, setDocuments] = useState<OfficialDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const [accOpen, setAccOpen] = useState(false);
  const [accForm, setAccForm] = useState({ checkInDate: '', checkOutDate: '', specialNotes: '' });
  const [careerReport, setCareerReport] = useState<CareerReport | null>(null);
  const [careerLoading, setCareerLoading] = useState(false);

  const loadApplications = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.get('/api/v1/applications/my');
      const list: MyApplication[] = res.data.data ?? [];
      setApplications(list);
      if (list.length > 0 && !selectedId) {
        setSelectedId(list[0].id);
      }
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to load applications'));
    } finally {
      setLoading(false);
    }
  };

  const loadDetails = async (applicationId: string) => {
    try {
      const [clrRes, docRes] = await Promise.allSettled([
        apiClient.get(`/api/v1/clearances/applications/${applicationId}`),
        apiClient.get(`/api/v1/documents/applications/${applicationId}`),
      ]);
      setClearance(clrRes.status === 'fulfilled' ? clrRes.value.data.data : null);
      setDocuments(docRes.status === 'fulfilled' ? docRes.value.data.data ?? [] : []);
    } catch {
      setClearance(null);
      setDocuments([]);
    }
  };

  useEffect(() => {
    void loadApplications();
  }, []);

  useEffect(() => {
    if (selectedId) void loadDetails(selectedId);
  }, [selectedId]);

  const selectedApp = applications.find((a) => a.id === selectedId) ?? null;

  const handleRequestAccommodation = async () => {
    if (!selectedApp) return;
    setError(null);
    setMessage(null);
    try {
      await apiClient.post('/api/v1/clearances/accommodation', {
        applicationId: selectedApp.id,
        checkInDate: accForm.checkInDate,
        checkOutDate: accForm.checkOutDate,
        ...(accForm.specialNotes.trim() ? { specialNotes: accForm.specialNotes.trim() } : {}),
      });
      setAccOpen(false);
      setMessage('Dormitory accommodation request submitted.');
      await loadDetails(selectedApp.id);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Could not submit accommodation request'));
    }
  };

  const handleLoadCareerReport = async () => {
    if (!selectedApp) return;
    setCareerLoading(true);
    setError(null);
    try {
      const res = await apiClient.get(`/api/v1/ai/career-report/${selectedApp.id}`);
      setCareerReport(res.data.data.report);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Could not generate AI career report'));
    } finally {
      setCareerLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center gap-2 p-8 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading your applications...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">My Applications</h2>
        <p className="text-sm text-muted-foreground">
          Track approval timelines, conditional Dean status, clearances, documents, and AI career guidance.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}
      {message && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          {message}
        </div>
      )}

      {applications.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center text-sm text-muted-foreground">
            You haven&apos;t applied to any internships yet. Explore open opportunities to get started.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-3">
            {applications.map((app) => (
              <Card
                key={app.id}
                className={`cursor-pointer transition-colors ${
                  selectedId === app.id ? 'border-primary bg-accent/25' : 'hover:border-primary/40'
                }`}
                onClick={() => setSelectedId(app.id)}
              >
                <CardHeader className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <CardTitle className="text-sm">{app.program.title}</CardTitle>
                      <CardDescription className="text-xs">{app.organization.name}</CardDescription>
                    </div>
                    <StatusBadge status={app.status} />
                  </div>
                  {app.isEscalated && (
                    <div className="mt-2">
                      <Badge variant="warning">Dean Review: {app.deanApprovalStatus}</Badge>
                    </div>
                  )}
                </CardHeader>
              </Card>
            ))}
          </div>

          {selectedApp && (
            <div className="space-y-6 lg:col-span-2">
              <Card>
                <CardHeader className="flex flex-row items-start justify-between gap-2">
                  <div>
                    <CardTitle>{selectedApp.program.title}</CardTitle>
                    <CardDescription>{selectedApp.organization.name}</CardDescription>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={selectedApp.status} />
                    <Button size="sm" variant="outline" disabled={careerLoading} onClick={handleLoadCareerReport}>
                      <Sparkles className="h-3.5 w-3.5" /> AI Career Report
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  {selectedApp.isEscalated && selectedApp.escalationReason && (
                    <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                      <span className="font-semibold">Escalated to Dean:</span>{' '}
                      {selectedApp.escalationReason} ({selectedApp.deanApprovalStatus})
                    </div>
                  )}

                  <div>
                    <p className="mb-2 text-xs font-semibold uppercase text-muted-foreground">
                      Approval Timeline
                    </p>
                    <div className="space-y-2">
                      {selectedApp.approvalLogs.map((log) => (
                        <div key={log.id} className="rounded-lg border p-3 text-xs">
                          <div className="flex items-center justify-between">
                            <span className="font-semibold">
                              {log.stage} · {log.actorRole}
                            </span>
                            <StatusBadge status={log.toStatus ?? log.decision} />
                          </div>
                          {log.comments && (
                            <p className="mt-1 text-muted-foreground">{log.comments}</p>
                          )}
                          <p className="mt-1 text-[11px] text-muted-foreground">
                            {log.actorName} · {new Date(log.createdAt).toLocaleString()}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                </CardContent>
              </Card>

              {clearance && (selectedApp.status === 'PLACED' || selectedApp.status === 'COMPLETED') && (
                <>
                  <ClearanceChecklist
                    items={clearance.items}
                    overallStatus={clearance.overallStatus}
                  />

                  <Card>
                    <CardHeader className="flex flex-row items-center justify-between">
                      <div>
                        <CardTitle className="text-base">Dormitory Accommodation</CardTitle>
                        <CardDescription>Request campus housing for your internship period.</CardDescription>
                      </div>
                      <Button size="sm" variant="outline" onClick={() => setAccOpen(true)}>
                        Request Room
                      </Button>
                    </CardHeader>
                    <CardContent>
                      {clearance.accommodationRequests.length === 0 ? (
                        <p className="text-sm text-muted-foreground">No accommodation request submitted.</p>
                      ) : (
                        <div className="space-y-2">
                          {clearance.accommodationRequests.map((req) => (
                            <div key={req.id} className="flex items-center justify-between rounded-lg border p-3 text-sm">
                              <span>
                                {req.dormitoryName
                                  ? `${req.dormitoryName} · Room ${req.roomNumber}, Bed ${req.bedNumber}`
                                  : 'Awaiting room assignment'}
                              </span>
                              <StatusBadge status={req.status} />
                            </div>
                          ))}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </>
              )}

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Award className="h-4 w-4 text-primary" />
                    Official Documents
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {documents.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      No official PDF letters or certificates issued yet.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {documents.map((doc) => (
                        <div
                          key={doc.id}
                          className="flex flex-col gap-2 rounded-lg border p-3 text-sm sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="flex items-center gap-2">
                            <FileText className="h-4 w-4 text-primary" />
                            <div>
                              <p className="font-medium">{doc.type.replaceAll('_', ' ')}</p>
                              <p className="text-xs text-muted-foreground">
                                {doc.documentCode} · Verify: {doc.verificationCode}
                              </p>
                            </div>
                          </div>
                          {doc.cloudinaryUrl.startsWith('http') ? (
                            <Button size="sm" variant="outline" asChild>
                              <a href={doc.cloudinaryUrl} target="_blank" rel="noreferrer">
                                Download PDF
                              </a>
                            </Button>
                          ) : (
                            <StatusBadge status={doc.status} />
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          )}
        </div>
      )}

      {/* Accommodation Dialog */}
      <Dialog open={accOpen} onOpenChange={setAccOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Request Dormitory Accommodation</DialogTitle>
            <DialogDescription>Submit check-in and check-out dates for Dormitory Admin review.</DialogDescription>
          </DialogHeader>
          <div className="mt-4 space-y-4">
            <div className="space-y-2">
              <Label htmlFor="acc-in">Check-in Date</Label>
              <Input
                id="acc-in"
                type="date"
                value={accForm.checkInDate}
                onChange={(e) => setAccForm({ ...accForm, checkInDate: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="acc-out">Check-out Date</Label>
              <Input
                id="acc-out"
                type="date"
                value={accForm.checkOutDate}
                onChange={(e) => setAccForm({ ...accForm, checkOutDate: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="acc-notes">Special Notes</Label>
              <Textarea
                id="acc-notes"
                value={accForm.specialNotes}
                onChange={(e) => setAccForm({ ...accForm, specialNotes: e.target.value })}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAccOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleRequestAccommodation}>Submit Request</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* AI Career Report Dialog */}
      <Dialog open={Boolean(careerReport)} onOpenChange={(open) => !open && setCareerReport(null)}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary" /> AI Career Development Report
            </DialogTitle>
            <DialogDescription>Current Level: {careerReport?.currentLevel}</DialogDescription>
          </DialogHeader>
          {careerReport && (
            <div className="mt-4 space-y-4 text-sm">
              <div>
                <p className="text-xs font-semibold uppercase text-muted-foreground">Recommended Roles</p>
                <div className="mt-2 space-y-2">
                  {careerReport.recommendedRoles.map((r) => (
                    <div key={r.role} className="rounded-lg border p-3">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold">{r.role}</span>
                        <Badge variant="success">{r.fitScore}% Fit</Badge>
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">{r.reason}</p>
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase text-muted-foreground">Next Steps</p>
                <ul className="mt-1 list-disc space-y-1 pl-4 text-xs text-muted-foreground">
                  {careerReport.nextSteps.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

