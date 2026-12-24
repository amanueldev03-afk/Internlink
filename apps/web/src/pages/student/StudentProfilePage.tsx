// Student academic profile editor with offline AI CV parsing and skill confirmation.
import { Check, Loader2, Sparkles, Upload } from 'lucide-react';
import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { apiClient, extractApiErrorMessage } from '@/lib/axios';

interface ExtractedCvData {
  technicalSkills: string[];
  softSkills: string[];
  education: string[];
  projects: string[];
  certifications: string[];
  suggestions: string[];
  parsedAt?: string;
}

interface StudentProfileData {
  id: string;
  studentIdNumber: string;
  academicYear: number;
  graduationYear: number | null;
  cgpa: string | null;
  degreeProgram: string | null;
  skills: string[];
  softSkills: string[];
  interests: string[];
  careerGoals: string | null;
  bio: string | null;
  cvUrl: string | null;
  aiExtractedData: ExtractedCvData | null;
  department?: { id: string; name: string; code: string | null } | null;
}

function splitCsv(value: string): string[] {
  return Array.from(
    new Set(
      value
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean),
    ),
  );
}

export function StudentProfilePage() {
  const [profile, setProfile] = useState<StudentProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const [form, setForm] = useState({
    academicYear: '4',
    graduationYear: '',
    cgpa: '',
    degreeProgram: '',
    skillsText: '',
    softSkillsText: '',
    interestsText: '',
    careerGoals: '',
    bio: '',
  });

  const [rawCvText, setRawCvText] = useState('');
  const [pdfBase64, setPdfBase64] = useState<string | null>(null);
  const [pdfFileName, setPdfFileName] = useState<string | null>(null);
  const [extracted, setExtracted] = useState<ExtractedCvData | null>(null);

  const loadProfile = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.get('/api/v1/students/profile');
      const data: StudentProfileData = res.data.data;
      setProfile(data);
      setForm({
        academicYear: String(data.academicYear ?? 4),
        graduationYear: data.graduationYear ? String(data.graduationYear) : '',
        cgpa: data.cgpa ?? '',
        degreeProgram: data.degreeProgram ?? '',
        skillsText: (data.skills ?? []).join(', '),
        softSkillsText: (data.softSkills ?? []).join(', '),
        interestsText: (data.interests ?? []).join(', '),
        careerGoals: data.careerGoals ?? '',
        bio: data.bio ?? '',
      });
      setExtracted(data.aiExtractedData ?? null);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to load student profile'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadProfile();
  }, []);

  const handleSave = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      await apiClient.patch('/api/v1/students/profile', {
        academicYear: Number(form.academicYear),
        ...(form.graduationYear ? { graduationYear: Number(form.graduationYear) } : {}),
        ...(form.cgpa !== '' ? { cgpa: Number(form.cgpa) } : {}),
        ...(form.degreeProgram.trim() ? { degreeProgram: form.degreeProgram.trim() } : {}),
        skills: splitCsv(form.skillsText),
        softSkills: splitCsv(form.softSkillsText),
        interests: splitCsv(form.interestsText),
        ...(form.careerGoals.trim() ? { careerGoals: form.careerGoals.trim() } : {}),
        ...(form.bio.trim() ? { bio: form.bio.trim() } : {}),
      });
      setMessage('Profile updated successfully.');
      await loadProfile();
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to update profile'));
    } finally {
      setSaving(false);
    }
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setPdfFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      setPdfBase64(base64 || null);
    };
    reader.readAsDataURL(file);
  };

  const handleParseCv = async () => {
    if (!pdfBase64 && !rawCvText.trim()) {
      setError('Upload a PDF CV file or paste your CV text first.');
      return;
    }
    setParsing(true);
    setError(null);
    setMessage(null);
    try {
      const res = await apiClient.post('/api/v1/ai/cv/parse', {
        ...(pdfBase64 ? { pdfBase64 } : { rawText: rawCvText.trim() }),
      });
      const parsed: ExtractedCvData = res.data.data.extracted;
      setExtracted(parsed);
      setMessage(
        'CV parsed! Review the AI-extracted skills below and click "Apply Extracted Skills" to confirm them.',
      );
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to parse CV with AI service'));
    } finally {
      setParsing(false);
    }
  };

  const handleConfirmAiSkills = async () => {
    if (!extracted) return;
    const mergedTech = Array.from(
      new Set([...splitCsv(form.skillsText), ...(extracted.technicalSkills ?? [])]),
    );
    const mergedSoft = Array.from(
      new Set([...splitCsv(form.softSkillsText), ...(extracted.softSkills ?? [])]),
    );
    setSaving(true);
    setError(null);
    try {
      await apiClient.patch('/api/v1/students/profile', {
        skills: mergedTech,
        softSkills: mergedSoft,
      });
      setForm((prev) => ({
        ...prev,
        skillsText: mergedTech.join(', '),
        softSkillsText: mergedSoft.join(', '),
      }));
      setMessage('Confirmed AI-extracted skills saved to your student profile!');
      await loadProfile();
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to save confirmed skills'));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center gap-2 p-8 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading student profile...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">My Student Profile</h2>
        <p className="text-sm text-muted-foreground">
          {profile?.studentIdNumber}
          {profile?.department ? ` · ${profile.department.name}` : ''}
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

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Academic & Career Information</CardTitle>
            <CardDescription>Keep your CGPA, skills, and goals up to date for better AI matches.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="p-degree">Degree Program</Label>
                  <Input
                    id="p-degree"
                    value={form.degreeProgram}
                    onChange={(e) => setForm({ ...form, degreeProgram: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="p-cgpa">CGPA (0.00–4.00)</Label>
                  <Input
                    id="p-cgpa"
                    type="number"
                    step="0.01"
                    min={0}
                    max={4}
                    value={form.cgpa}
                    onChange={(e) => setForm({ ...form, cgpa: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="p-year">Academic Year</Label>
                  <Input
                    id="p-year"
                    type="number"
                    min={1}
                    max={8}
                    required
                    value={form.academicYear}
                    onChange={(e) => setForm({ ...form, academicYear: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="p-grad">Graduation Year</Label>
                  <Input
                    id="p-grad"
                    type="number"
                    min={2024}
                    max={2040}
                    value={form.graduationYear}
                    onChange={(e) => setForm({ ...form, graduationYear: e.target.value })}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="p-skills">Technical Skills (comma-separated)</Label>
                <Input
                  id="p-skills"
                  placeholder="TypeScript, React, PostgreSQL, Python"
                  value={form.skillsText}
                  onChange={(e) => setForm({ ...form, skillsText: e.target.value })}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="p-soft">Soft Skills (comma-separated)</Label>
                <Input
                  id="p-soft"
                  placeholder="Teamwork, Communication, Problem Solving"
                  value={form.softSkillsText}
                  onChange={(e) => setForm({ ...form, softSkillsText: e.target.value })}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="p-interests">Interests (comma-separated)</Label>
                <Input
                  id="p-interests"
                  placeholder="Backend Engineering, Cloud, Machine Learning"
                  value={form.interestsText}
                  onChange={(e) => setForm({ ...form, interestsText: e.target.value })}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="p-goals">Career Goals</Label>
                <Textarea
                  id="p-goals"
                  value={form.careerGoals}
                  onChange={(e) => setForm({ ...form, careerGoals: e.target.value })}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="p-bio">Short Bio</Label>
                <Textarea
                  id="p-bio"
                  value={form.bio}
                  onChange={(e) => setForm({ ...form, bio: e.target.value })}
                />
              </div>

              <Button type="submit" disabled={saving}>
                {saving ? 'Saving...' : 'Save Profile'}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Sparkles className="h-4 w-4 text-primary" />
              AI CV Parser (Offline NLP)
            </CardTitle>
            <CardDescription>
              Upload a PDF CV or paste text to extract skills and improvement tips without altering your profile until you confirm.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="cv-file">Upload CV PDF</Label>
              <Input id="cv-file" type="file" accept="application/pdf" onChange={handleFileChange} />
              {pdfFileName && (
                <p className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Upload className="h-3.5 w-3.5" /> Ready: {pdfFileName}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="cv-text">Or paste CV text</Label>
              <Textarea
                id="cv-text"
                placeholder="Paste your CV summary, skills, and project bullets..."
                value={rawCvText}
                onChange={(e) => setRawCvText(e.target.value)}
              />
            </div>

            <Button onClick={handleParseCv} disabled={parsing} className="w-full">
              {parsing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Parsing CV...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" /> Analyze CV with AI
                </>
              )}
            </Button>

            {extracted && (
              <div className="space-y-3 rounded-lg border bg-muted/40 p-3">
                <div>
                  <p className="text-xs font-semibold">Detected Technical Skills</p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {extracted.technicalSkills.length > 0 ? (
                      extracted.technicalSkills.map((skill) => (
                        <Badge key={skill} variant="info">
                          {skill}
                        </Badge>
                      ))
                    ) : (
                      <span className="text-xs text-muted-foreground">None detected</span>
                    )}
                  </div>
                </div>

                <div>
                  <p className="text-xs font-semibold">Detected Soft Skills</p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {extracted.softSkills.length > 0 ? (
                      extracted.softSkills.map((skill) => (
                        <Badge key={skill} variant="purple">
                          {skill}
                        </Badge>
                      ))
                    ) : (
                      <span className="text-xs text-muted-foreground">None detected</span>
                    )}
                  </div>
                </div>

                {extracted.suggestions.length > 0 && (
                  <div>
                    <p className="text-xs font-semibold">CV Suggestions</p>
                    <ul className="mt-1 list-disc space-y-1 pl-4 text-xs text-muted-foreground">
                      {extracted.suggestions.map((tip) => (
                        <li key={tip}>{tip}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <Button
                  size="sm"
                  variant="outline"
                  className="w-full"
                  disabled={saving}
                  onClick={handleConfirmAiSkills}
                >
                  <Check className="h-4 w-4" /> Apply Extracted Skills to Profile
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

