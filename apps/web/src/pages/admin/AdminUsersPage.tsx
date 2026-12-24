// System Admin console: manage all 11-role user accounts, activate/deactivate, and provision university staff.
import { Loader2, UserPlus } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { apiClient, extractApiErrorMessage } from '@/lib/axios';
import { ROLE_LABELS, USER_ROLES, type UserRole } from '@/types';

const STAFF_ROLES: UserRole[] = [
  'DEPT_COORDINATOR',
  'DEAN',
  'INTERNSHIP_OFFICER',
  'DORM_ADMIN',
  'STUDENT_UNION',
  'FINANCE_OFFICER',
  'UNIV_ADVISOR',
];

interface UserRow {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  isActive: boolean;
  createdAt: string;
}

export function AdminUsersPage() {
  const [users, setUsers] = useState<UserRow[]>([]);
  const [roleFilter, setRoleFilter] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const [staffOpen, setStaffOpen] = useState(false);
  const [staffForm, setStaffForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'UNIV_ADVISOR' as UserRole,
    employeeId: '',
    departmentId: '',
    title: '',
  });

  const loadUsers = async (role?: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.get('/api/v1/users', {
        params: { ...(role ? { role } : {}), limit: 50 },
      });
      setUsers(res.data.data.items ?? []);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to load users'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadUsers(roleFilter || undefined);
  }, [roleFilter]);

  const handleToggleActive = async (u: UserRow) => {
    setError(null);
    setMessage(null);
    try {
      await apiClient.patch(`/api/v1/users/${u.id}/status`, { isActive: !u.isActive });
      setMessage(`${u.email} ${!u.isActive ? 'activated' : 'deactivated'}.`);
      await loadUsers(roleFilter || undefined);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to update user status'));
    }
  };

  const handleProvisionStaff = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    try {
      await apiClient.post('/api/v1/auth/register/staff', {
        name: staffForm.name.trim(),
        email: staffForm.email.trim().toLowerCase(),
        password: staffForm.password,
        role: staffForm.role,
        employeeId: staffForm.employeeId.trim(),
        ...(staffForm.departmentId.trim() ? { departmentId: staffForm.departmentId.trim() } : {}),
        ...(staffForm.title.trim() ? { title: staffForm.title.trim() } : {}),
      });
      setStaffOpen(false);
      setStaffForm({
        name: '',
        email: '',
        password: '',
        role: 'UNIV_ADVISOR',
        employeeId: '',
        departmentId: '',
        title: '',
      });
      setMessage('University staff account provisioned successfully.');
      await loadUsers(roleFilter || undefined);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to provision staff account'));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">User Management</h2>
          <p className="text-sm text-muted-foreground">
            Manage all 11-role accounts, activation status, and university staff provisioning.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} className="w-52">
            <option value="">All Roles</option>
            {USER_ROLES.map((r) => (
              <option key={r} value={r}>
                {ROLE_LABELS[r]}
              </option>
            ))}
          </Select>
          <Button onClick={() => setStaffOpen(true)}>
            <UserPlus className="h-4 w-4" /> Provision Staff
          </Button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
      )}
      {message && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{message}</div>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Registered Accounts ({users.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading users...
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.map((u) => (
                  <TableRow key={u.id}>
                    <TableCell className="font-medium">{u.name}</TableCell>
                    <TableCell className="text-xs">{u.email}</TableCell>
                    <TableCell>
                      <Badge variant="info">{ROLE_LABELS[u.role]}</Badge>
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={u.isActive ? 'VERIFIED' : 'REJECTED'} />
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        size="sm"
                        variant={u.isActive ? 'destructive' : 'outline'}
                        onClick={() => handleToggleActive(u)}
                      >
                        {u.isActive ? 'Deactivate' : 'Activate'}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog open={staffOpen} onOpenChange={setStaffOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Provision University Staff</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleProvisionStaff} className="mt-4 space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Full Name</Label>
                <Input required value={staffForm.name} onChange={(e) => setStaffForm({ ...staffForm, name: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label>Email</Label>
                <Input type="email" required value={staffForm.email} onChange={(e) => setStaffForm({ ...staffForm, email: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label>Password (min 8 chars)</Label>
                <Input type="password" minLength={8} required value={staffForm.password} onChange={(e) => setStaffForm({ ...staffForm, password: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label>Role</Label>
                <Select
                  value={staffForm.role}
                  onChange={(e) => setStaffForm({ ...staffForm, role: e.target.value as UserRole })}
                >
                  {STAFF_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {ROLE_LABELS[r]}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Employee ID</Label>
                <Input required value={staffForm.employeeId} onChange={(e) => setStaffForm({ ...staffForm, employeeId: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label>Department ID {staffForm.role === 'DEPT_COORDINATOR' ? '(required)' : '(optional)'}</Label>
                <Input
                  required={staffForm.role === 'DEPT_COORDINATOR'}
                  placeholder="UUID"
                  value={staffForm.departmentId}
                  onChange={(e) => setStaffForm({ ...staffForm, departmentId: e.target.value })}
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label>Title (optional)</Label>
              <Input value={staffForm.title} onChange={(e) => setStaffForm({ ...staffForm, title: e.target.value })} />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setStaffOpen(false)}>Cancel</Button>
              <Button type="submit">Create Staff Account</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

