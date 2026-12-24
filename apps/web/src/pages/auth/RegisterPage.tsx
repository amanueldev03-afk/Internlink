// Tabbed registration page supporting Student and Company HR onboarding via apps/api.
import { GraduationCap } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { apiClient, extractApiErrorMessage } from '@/lib/axios';

export function RegisterPage() {
  const navigate = useNavigate();
  const [tab, setTab] = useState<'student' | 'company'>('student');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Student form state
  const [studentForm, setStudentForm] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
    studentIdNumber: '',
    academicYear: '4',
    graduationYear: '2027',
    cgpa: '',
    degreeProgram: '',
    gender: 'MALE',
  });

  // Company HR form state
  const [companyForm, setCompanyForm] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
    companyName: '',
    registrationNumber: '',
    industry: '',
    companyEmail: '',
    companyPhone: '',
    address: '',
    website: '',
    description: '',
  });

  const handleStudentSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);
    setSubmitting(true);

    try {
      await apiClient.post('/api/v1/auth/register/student', {
        name: studentForm.name.trim(),
        email: studentForm.email.trim().toLowerCase(),
        password: studentForm.password,
        ...(studentForm.phone.trim() ? { phone: studentForm.phone.trim() } : {}),
        studentIdNumber: studentForm.studentIdNumber.trim(),
        academicYear: Number(studentForm.academicYear),
        ...(studentForm.graduationYear ? { graduationYear: Number(studentForm.graduationYear) } : {}),
        ...(studentForm.cgpa ? { cgpa: Number(studentForm.cgpa) } : {}),
        ...(studentForm.degreeProgram.trim()
          ? { degreeProgram: studentForm.degreeProgram.trim() }
          : {}),
        gender: studentForm.gender,
      });

      setSuccessMessage('Student account created successfully. Redirecting to sign in...');
      setTimeout(() => navigate('/login'), 1200);
    } catch (error) {
      setErrorMessage(extractApiErrorMessage(error, 'Failed to register student account'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleCompanySubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);
    setSubmitting(true);

    try {
      await apiClient.post('/api/v1/auth/register/company', {
        name: companyForm.name.trim(),
        email: companyForm.email.trim().toLowerCase(),
        password: companyForm.password,
        ...(companyForm.phone.trim() ? { phone: companyForm.phone.trim() } : {}),
        companyName: companyForm.companyName.trim(),
        registrationNumber: companyForm.registrationNumber.trim(),
        industry: companyForm.industry.trim(),
        companyEmail: companyForm.companyEmail.trim().toLowerCase(),
        companyPhone: companyForm.companyPhone.trim(),
        address: companyForm.address.trim(),
        ...(companyForm.website.trim() ? { website: companyForm.website.trim() } : {}),
        ...(companyForm.description.trim() ? { description: companyForm.description.trim() } : {}),
      });

      setSuccessMessage(
        'Company account submitted! A university admin will verify your organization shortly. Redirecting to sign in...',
      );
      setTimeout(() => navigate('/login'), 1500);
    } catch (error) {
      setErrorMessage(extractApiErrorMessage(error, 'Failed to register company account'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-50 via-blue-50/40 to-slate-100 p-4 py-10">
      <div className="w-full max-w-2xl space-y-6">
        <div className="flex flex-col items-center text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-md">
            <GraduationCap className="h-7 w-7" />
          </div>
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-foreground">
            Create your InternLink account
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Register as a Student or a Partner Company HR representative.
          </p>
        </div>

        <Card className="shadow-md">
          <CardHeader>
            <CardTitle>Registration</CardTitle>
            <CardDescription>
              University staff accounts are provisioned by the System Admin or Internship Officer.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {errorMessage && (
              <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                {errorMessage}
              </div>
            )}
            {successMessage && (
              <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
                {successMessage}
              </div>
            )}

            <Tabs
              value={tab}
              onValueChange={(next) => {
                setTab(next as 'student' | 'company');
                setErrorMessage(null);
                setSuccessMessage(null);
              }}
            >
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="student">Student</TabsTrigger>
                <TabsTrigger value="company">Company HR</TabsTrigger>
              </TabsList>

              <TabsContent value="student">
                <form onSubmit={handleStudentSubmit} className="space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="s-name">Full Name</Label>
                      <Input
                        id="s-name"
                        required
                        value={studentForm.name}
                        onChange={(e) => setStudentForm({ ...studentForm, name: e.target.value })}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="s-email">University Email</Label>
                      <Input
                        id="s-email"
                        type="email"
                        required
                        value={studentForm.email}
                        onChange={(e) => setStudentForm({ ...studentForm, email: e.target.value })}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="s-password">Password (min 8 chars)</Label>
                      <Input
                        id="s-password"
                        type="password"
                        minLength={8}
                        required
                        value={studentForm.password}
                        onChange={(e) =>
                          setStudentForm({ ...studentForm, password: e.target.value })
                        }
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="s-id">Student ID Number</Label>
                      <Input
                        id="s-id"
                        placeholder="UGR/1234/15"
                        required
                        value={studentForm.studentIdNumber}
                        onChange={(e) =>
                          setStudentForm({ ...studentForm, studentIdNumber: e.target.value })
                        }
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="s-phone">Phone (optional)</Label>
                      <Input
                        id="s-phone"
                        placeholder="+251911223344"
                        value={studentForm.phone}
                        onChange={(e) => setStudentForm({ ...studentForm, phone: e.target.value })}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="s-degree">Degree Program</Label>
                      <Input
                        id="s-degree"
                        placeholder="BSc Computer Science"
                        value={studentForm.degreeProgram}
                        onChange={(e) =>
                          setStudentForm({ ...studentForm, degreeProgram: e.target.value })
                        }
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="s-year">Academic Year</Label>
                      <Input
                        id="s-year"
                        type="number"
                        min={1}
                        max={8}
                        required
                        value={studentForm.academicYear}
                        onChange={(e) =>
                          setStudentForm({ ...studentForm, academicYear: e.target.value })
                        }
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="s-grad">Graduation Year</Label>
                      <Input
                        id="s-grad"
                        type="number"
                        min={2024}
                        max={2040}
                        value={studentForm.graduationYear}
                        onChange={(e) =>
                          setStudentForm({ ...studentForm, graduationYear: e.target.value })
                        }
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="s-cgpa">CGPA (0.00–4.00)</Label>
                      <Input
                        id="s-cgpa"
                        type="number"
                        step="0.01"
                        min={0}
                        max={4}
                        placeholder="3.50"
                        value={studentForm.cgpa}
                        onChange={(e) => setStudentForm({ ...studentForm, cgpa: e.target.value })}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="s-gender">Gender</Label>
                      <Select
                        id="s-gender"
                        value={studentForm.gender}
                        onChange={(e) => setStudentForm({ ...studentForm, gender: e.target.value })}
                      >
                        <option value="MALE">Male</option>
                        <option value="FEMALE">Female</option>
                        <option value="OTHER">Other</option>
                      </Select>
                    </div>
                  </div>
                  <Button type="submit" className="w-full" disabled={submitting}>
                    {submitting ? 'Creating Student Account...' : 'Register as Student'}
                  </Button>
                </form>
              </TabsContent>

              <TabsContent value="company">
                <form onSubmit={handleCompanySubmit} className="space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="c-name">HR Contact Name</Label>
                      <Input
                        id="c-name"
                        required
                        value={companyForm.name}
                        onChange={(e) => setCompanyForm({ ...companyForm, name: e.target.value })}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="c-email">HR Login Email</Label>
                      <Input
                        id="c-email"
                        type="email"
                        required
                        value={companyForm.email}
                        onChange={(e) => setCompanyForm({ ...companyForm, email: e.target.value })}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="c-password">Password (min 8 chars)</Label>
                      <Input
                        id="c-password"
                        type="password"
                        minLength={8}
                        required
                        value={companyForm.password}
                        onChange={(e) =>
                          setCompanyForm({ ...companyForm, password: e.target.value })
                        }
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="c-cname">Company Name</Label>
                      <Input
                        id="c-cname"
                        required
                        value={companyForm.companyName}
                        onChange={(e) =>
                          setCompanyForm({ ...companyForm, companyName: e.target.value })
                        }
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="c-reg">Registration / TIN Number</Label>
                      <Input
                        id="c-reg"
                        required
                        value={companyForm.registrationNumber}
                        onChange={(e) =>
                          setCompanyForm({ ...companyForm, registrationNumber: e.target.value })
                        }
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="c-industry">Industry</Label>
                      <Input
                        id="c-industry"
                        placeholder="Software Engineering"
                        required
                        value={companyForm.industry}
                        onChange={(e) =>
                          setCompanyForm({ ...companyForm, industry: e.target.value })
                        }
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="c-cemail">Official Company Email</Label>
                      <Input
                        id="c-cemail"
                        type="email"
                        required
                        value={companyForm.companyEmail}
                        onChange={(e) =>
                          setCompanyForm({ ...companyForm, companyEmail: e.target.value })
                        }
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="c-cphone">Official Company Phone</Label>
                      <Input
                        id="c-cphone"
                        placeholder="+251115551234"
                        required
                        value={companyForm.companyPhone}
                        onChange={(e) =>
                          setCompanyForm({ ...companyForm, companyPhone: e.target.value })
                        }
                      />
                    </div>
                    <div className="space-y-2 sm:col-span-2">
                      <Label htmlFor="c-address">Office Address</Label>
                      <Input
                        id="c-address"
                        required
                        value={companyForm.address}
                        onChange={(e) =>
                          setCompanyForm({ ...companyForm, address: e.target.value })
                        }
                      />
                    </div>
                    <div className="space-y-2 sm:col-span-2">
                      <Label htmlFor="c-website">Website (optional)</Label>
                      <Input
                        id="c-website"
                        type="url"
                        placeholder="https://company.com"
                        value={companyForm.website}
                        onChange={(e) =>
                          setCompanyForm({ ...companyForm, website: e.target.value })
                        }
                      />
                    </div>
                    <div className="space-y-2 sm:col-span-2">
                      <Label htmlFor="c-desc">Description (optional)</Label>
                      <Textarea
                        id="c-desc"
                        placeholder="Briefly describe your company and internship domains..."
                        value={companyForm.description}
                        onChange={(e) =>
                          setCompanyForm({ ...companyForm, description: e.target.value })
                        }
                      />
                    </div>
                  </div>
                  <Button type="submit" className="w-full" disabled={submitting}>
                    {submitting ? 'Submitting Company Registration...' : 'Register Company'}
                  </Button>
                </form>
              </TabsContent>
            </Tabs>
          </CardContent>
          <CardFooter className="flex justify-center border-t pt-4">
            <p className="text-sm text-muted-foreground">
              Already have an account?{' '}
              <Link to="/login" className="font-medium text-primary hover:underline">
                Sign in
              </Link>
            </p>
          </CardFooter>
        </Card>
      </div>
    </div>
  );
}
