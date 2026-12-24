// Public authenticity verification page for official InternLink PDF letters and certificates.
import { CheckCircle2, GraduationCap, Search, XCircle } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { apiClient, extractApiErrorMessage } from '@/lib/axios';

interface VerificationResult {
  valid: boolean;
  status: string;
  type: string;
  documentCode: string;
  verificationCode: string;
  issuedAt: string;
  student: { name: string; studentIdNumber: string | null; department: string | null };
  placement: { organizationName: string; programTitle: string };
}

export function VerifyDocumentPage() {
  const [code, setCode] = useState('');
  const [result, setResult] = useState<VerificationResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleVerify = async (e: FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const res = await apiClient.get(`/api/v1/documents/verify/${encodeURIComponent(code.trim())}`);
      setResult(res.data.data);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'No document matched that verification code.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-50 via-blue-50/40 to-slate-100 p-4">
      <div className="w-full max-w-lg space-y-6">
        <div className="flex flex-col items-center text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-md">
            <GraduationCap className="h-7 w-7" />
          </div>
          <h1 className="mt-4 text-2xl font-bold tracking-tight">Verify Official Document</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Confirm the authenticity of any InternLink Acceptance Letter or Completion Certificate.
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Verification Lookup</CardTitle>
            <CardDescription>Enter the verification code printed on the official PDF.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={handleVerify} className="flex gap-2">
              <div className="flex-1">
                <Label htmlFor="verify-code" className="sr-only">
                  Verification Code
                </Label>
                <Input
                  id="verify-code"
                  placeholder="VRF-XXXXXXXXXXXX"
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                />
              </div>
              <Button type="submit" disabled={loading}>
                <Search className="h-4 w-4" /> Verify
              </Button>
            </form>

            {error && (
              <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                <XCircle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {result && (
              <div className="space-y-2 rounded-lg border border-emerald-200 bg-emerald-50/50 p-4 text-sm">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 font-semibold text-emerald-800">
                    <CheckCircle2 className="h-4 w-4" /> Authentic Document
                  </span>
                  <StatusBadge status={result.status} />
                </div>
                <p><span className="text-muted-foreground">Type:</span> {result.type.replaceAll('_', ' ')}</p>
                <p><span className="text-muted-foreground">Document Code:</span> {result.documentCode}</p>
                <p><span className="text-muted-foreground">Student:</span> {result.student.name} ({result.student.studentIdNumber ?? 'N/A'})</p>
                <p><span className="text-muted-foreground">Department:</span> {result.student.department ?? 'N/A'}</p>
                <p><span className="text-muted-foreground">Host Organization:</span> {result.placement.organizationName}</p>
                <p><span className="text-muted-foreground">Program:</span> {result.placement.programTitle}</p>
                <p><span className="text-muted-foreground">Issued:</span> {new Date(result.issuedAt).toLocaleDateString()}</p>
              </div>
            )}
          </CardContent>
        </Card>

        <p className="text-center text-sm text-muted-foreground">
          <Link to="/login" className="font-medium text-primary hover:underline">
            Back to InternLink Sign In
          </Link>
        </p>
      </div>
    </div>
  );
}

