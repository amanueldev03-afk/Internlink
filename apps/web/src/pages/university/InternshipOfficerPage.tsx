// Internship Officer console: verify companies, grant final PLACED approval, and generate official PDF letters/certificates.
import { Award, Building2, FileText, Loader2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { apiClient, extractApiErrorMessage } from '@/lib/axios';

interface PendingCompany {
  id: string;
  companyName: string;
  registrationNumber: string;
  industry: string;
  verificationStatus: string;
  hrContact: { name: string; email: string };
}

export function InternshipOfficerPage() {
  const [companies, setCompanies] = useState<PendingCompany[]>([]);
  const [applicationId, setApplicationId] = useState('');
  const [placementComments, setPlacementComments] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const loadCompanies = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.get('/api/v1/companies/pending');
      setCompanies(res.data.data.items ?? []);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to load pending companies'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadCompanies();
  }, []);

  const handleVerifyCompany = async (id: string, decision: 'VERIFIED' | 'REJECTED') => {
    setError(null);
    setMessage(null);
    try {
      await apiClient.patch(`/api/v1/companies/${id}/verify`, {
        decision,
        ...(decision === 'REJECTED' ? { rejectionReason: 'Incomplete verification documents' } : {}),
      });
      setMessage(`Company marked ${decision}.`);
      await loadCompanies();
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Company verification failed'));
    }
  };

  const handlePlaceStudent = async () => {
    if (!applicationId.trim()) return;
    setError(null);
    setMessage(null);
    try {
      await apiClient.patch(`/api/v1/approvals/${applicationId.trim()}/officer-place`, {
        ...(placementComments.trim() ? { comments: placementComments.trim() } : {}),
      });
      setMessage('Student placed! 3-office clearance checklist initialized automatically.');
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Final placement failed'));
    }
  };

  const handleIssueDocument = async (type: 'acceptance-letter' | 'completion-certificate') => {
    if (!applicationId.trim()) return;
    setError(null);
    setMessage(null);
    try {
      const res = await apiClient.post(`/api/v1/documents/${type}/${applicationId.trim()}`);
      const doc = res.data.data.document;
      setMessage(`Issued ${doc.documentCode} (Verify: ${doc.verificationCode})`);
    } catch (err) {
      setError(extractApiErrorMessage(err, `Failed to issue ${type.replaceAll('-', ' ')}`));
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Internship Officer Console</h2>
        <p className="text-sm text-muted-foreground">
          Verify partner companies, finalize institutional placements, and issue official PDF letters & certificates.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
      )}
      {message && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{message}</div>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Building2 className="h-4 w-4 text-primary" />
            Pending Company Verifications
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading...
            </div>
          ) : companies.length === 0 ? (
            <p className="text-sm text-muted-foreground">No companies awaiting verification.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Company</TableHead>
                  <TableHead>TIN / Reg #</TableHead>
                  <TableHead>HR Contact</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {companies.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell>
                      <p className="font-medium">{c.companyName}</p>
                      <p className="text-xs text-muted-foreground">{c.industry}</p>
                    </TableCell>
                    <TableCell className="text-xs">{c.registrationNumber}</TableCell>
                    <TableCell className="text-xs">
                      {c.hrContact.name} · {c.hrContact.email}
                    </TableCell>
                    <TableCell><StatusBadge status={c.verificationStatus} /></TableCell>
                    <TableCell className="space-x-2 text-right">
                      <Button size="sm" onClick={() => handleVerifyCompany(c.id, 'VERIFIED')}>
                        Verify
                      </Button>
                      <Button size="sm" variant="destructive" onClick={() => handleVerifyCompany(c.id, 'REJECTED')}>
                        Reject
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Final Placement & Official PDF Issuance</CardTitle>
          <CardDescription>
            Paste an approved Application ID to place a student or issue their Acceptance Letter / Completion Certificate.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="off-app-id">Application ID (UUID)</Label>
              <Input
                id="off-app-id"
                placeholder="00000000-0000-0000-0000-000000000000"
                value={applicationId}
                onChange={(e) => setApplicationId(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="off-comments">Placement Remarks (optional)</Label>
              <Input
                id="off-comments"
                value={placementComments}
                onChange={(e) => setPlacementComments(e.target.value)}
              />
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button onClick={handlePlaceStudent}>Finalize Placement (PLACED)</Button>
            <Button variant="outline" onClick={() => handleIssueDocument('acceptance-letter')}>
              <FileText className="h-4 w-4" /> Issue Acceptance Letter PDF
            </Button>
            <Button variant="outline" onClick={() => handleIssueDocument('completion-certificate')}>
              <Award className="h-4 w-4" /> Issue Completion Certificate PDF
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

