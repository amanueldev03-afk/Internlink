// Office-scoped clearance queue (DORM_ADMIN, FINANCE_OFFICER, STUDENT_UNION) + room assignment modal for DORM_ADMIN.
import { useGetIdentity } from '@refinedev/core';
import { Loader2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { apiClient, extractApiErrorMessage } from '@/lib/axios';
import type { AuthenticatedIdentity } from '@/types';

interface PendingClearance {
  id: string;
  office: string;
  status: string;
  student: { name: string; email: string };
  studentProfile: { studentIdNumber: string } | null;
  program: { title: string };
  organization: { name: string };
}

interface PendingAccommodation {
  id: string;
  status: string;
  requestedCheckIn: string | null;
  requestedCheckOut: string | null;
  notes: string | null;
  student: { name: string; email: string };
  program: { title: string };
}

export function ClearanceOfficePage() {
  const { data: identity } = useGetIdentity<AuthenticatedIdentity>();
  const isDormAdmin = identity?.role === 'DORM_ADMIN';

  const [clearances, setClearances] = useState<PendingClearance[]>([]);
  const [accommodations, setAccommodations] = useState<PendingAccommodation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const [roomTarget, setRoomTarget] = useState<PendingAccommodation | null>(null);
  const [roomForm, setRoomForm] = useState({ dormitoryName: '', roomNumber: '', bedNumber: '', notes: '' });

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const clrRes = await apiClient.get('/api/v1/clearances/pending');
      setClearances(clrRes.data.data.items ?? []);

      if (isDormAdmin) {
        const accRes = await apiClient.get('/api/v1/clearances/accommodation/pending');
        setAccommodations(accRes.data.data.items ?? []);
      }
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to load pending clearance queue'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, [isDormAdmin]);

  const handleReviewClearance = async (id: string, decision: 'APPROVED' | 'REJECTED') => {
    setError(null);
    setMessage(null);
    try {
      await apiClient.patch(`/api/v1/clearances/${id}/review`, {
        decision,
        remarks: decision === 'APPROVED' ? 'Cleared by office' : 'Pending outstanding obligation',
      });
      setMessage(`Clearance item marked ${decision}.`);
      await loadData();
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to review clearance'));
    }
  };

  const handleApproveAccommodation = async () => {
    if (!roomTarget) return;
    setError(null);
    setMessage(null);
    try {
      await apiClient.patch(`/api/v1/clearances/accommodation/${roomTarget.id}/review`, {
        decision: 'APPROVED',
        dormitoryName: roomForm.dormitoryName.trim(),
        roomNumber: roomForm.roomNumber.trim(),
        bedNumber: roomForm.bedNumber.trim(),
        ...(roomForm.notes.trim() ? { notes: roomForm.notes.trim() } : {}),
      });
      setRoomTarget(null);
      setRoomForm({ dormitoryName: '', roomNumber: '', bedNumber: '', notes: '' });
      setMessage('Dormitory room assigned and request approved.');
      await loadData();
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to approve accommodation'));
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Clearance Office Queue</h2>
        <p className="text-sm text-muted-foreground">
          Review and clear pending student requests assigned to your office.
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
          <CardTitle className="text-base">Pending Clearance Items</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading...
            </div>
          ) : clearances.length === 0 ? (
            <p className="text-sm text-muted-foreground">All caught up! No pending clearance items.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Student</TableHead>
                  <TableHead>Office</TableHead>
                  <TableHead>Placement</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {clearances.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell>
                      <p className="font-medium">{item.student.name}</p>
                      <p className="text-xs text-muted-foreground">{item.studentProfile?.studentIdNumber ?? item.student.email}</p>
                    </TableCell>
                    <TableCell><StatusBadge status={item.office} /></TableCell>
                    <TableCell className="text-xs">
                      {item.program.title} · {item.organization.name}
                    </TableCell>
                    <TableCell><StatusBadge status={item.status} /></TableCell>
                    <TableCell className="space-x-2 text-right">
                      {identity?.role === item.office && (
                        <>
                          <Button size="sm" onClick={() => handleReviewClearance(item.id, 'APPROVED')}>
                            Approve
                          </Button>
                          <Button size="sm" variant="destructive" onClick={() => handleReviewClearance(item.id, 'REJECTED')}>
                            Reject
                          </Button>
                        </>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {isDormAdmin && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Pending Dormitory Accommodation Requests</CardTitle>
            <CardDescription>Assign dormitory block, room number, and bed number.</CardDescription>
          </CardHeader>
          <CardContent>
            {accommodations.length === 0 ? (
              <p className="text-sm text-muted-foreground">No pending accommodation requests.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Student</TableHead>
                    <TableHead>Program</TableHead>
                    <TableHead>Notes</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {accommodations.map((req) => (
                    <TableRow key={req.id}>
                      <TableCell className="font-medium">{req.student.name}</TableCell>
                      <TableCell className="text-xs">{req.program.title}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{req.notes ?? '—'}</TableCell>
                      <TableCell className="text-right">
                        <Button size="sm" onClick={() => setRoomTarget(req)}>Assign Room</Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      )}

      <Dialog open={Boolean(roomTarget)} onOpenChange={(open) => !open && setRoomTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Assign Dormitory Room for {roomTarget?.student.name}</DialogTitle>
          </DialogHeader>
          <div className="mt-4 space-y-3">
            <div className="space-y-1.5">
              <Label>Dormitory Name / Block</Label>
              <Input required value={roomForm.dormitoryName} onChange={(e) => setRoomForm({ ...roomForm, dormitoryName: e.target.value })} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Room Number</Label>
                <Input required value={roomForm.roomNumber} onChange={(e) => setRoomForm({ ...roomForm, roomNumber: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>Bed Number</Label>
                <Input required value={roomForm.bedNumber} onChange={(e) => setRoomForm({ ...roomForm, bedNumber: e.target.value })} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Notes (optional)</Label>
              <Input value={roomForm.notes} onChange={(e) => setRoomForm({ ...roomForm, notes: e.target.value })} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRoomTarget(null)}>Cancel</Button>
            <Button onClick={handleApproveAccommodation}>Approve & Assign</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

