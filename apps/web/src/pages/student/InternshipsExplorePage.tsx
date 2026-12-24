// Student internship explorer showing OPEN opportunities, AI match scores, skill-gap roadmaps, and apply modal.
import { Loader2, MapPin, Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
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

interface InternshipItem {
  id: string;
  title: string;
  description: string;
  type: string;
  status: string;
  requiredSkills: string[];
  location: string | null;
  isRemote: boolean;
  slots: number;
  filledSlots: number;
  remainingSlots: number;
  minCgpa: string | null;
  minAcademicYear: number | null;
  applicationDeadline: string;
  organization: { id: string; name: string };
}

interface MatchItem {
  internshipId: string;
  matchScore: number;
  matchedSkills: string[];
  missingSkills: string[];
}

interface SkillGapData {
  targetTitle: string;
  readinessScore: number;
  matchedSkills: string[];
  missingSkills: string[];
  roadmap: {
    skill: string;
    priority: string;
    estimatedWeeks: number;
    recommendedAction: string;
  }[];
}

export function InternshipsExplorePage() {
  const [internships, setInternships] = useState<InternshipItem[]>([]);
  const [matchMap, setMatchMap] = useState<Map<string, MatchItem>>(new Map());
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const [applyTarget, setApplyTarget] = useState<InternshipItem | null>(null);
  const [coverLetter, setCoverLetter] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [gapTarget, setGapTarget] = useState<SkillGapData | null>(null);
  const [gapLoading, setGapLoading] = useState(false);

  const loadData = async (query?: string) => {
    setLoading(true);
    setError(null);
    try {
      const [listRes, recRes] = await Promise.allSettled([
        apiClient.get('/api/v1/internships', {
          params: { status: 'OPEN', ...(query ? { search: query } : {}) },
        }),
        apiClient.get('/api/v1/ai/recommendations/internships'),
      ]);

      if (listRes.status === 'fulfilled') {
        setInternships(listRes.value.data.data.items ?? []);
      } else {
        throw listRes.reason;
      }

      if (recRes.status === 'fulfilled') {
        const ranked: MatchItem[] = recRes.value.data.data.rankedInternships ?? [];
        setMatchMap(new Map(ranked.map((r) => [r.internshipId, r])));
      }
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to load internship opportunities'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const handleApply = async () => {
    if (!applyTarget) return;
    setSubmitting(true);
    setError(null);
    setMessage(null);
    try {
      await apiClient.post('/api/v1/applications', {
        programId: applyTarget.id,
        ...(coverLetter.trim() ? { coverLetter: coverLetter.trim() } : {}),
      });
      setMessage(`Successfully applied to "${applyTarget.title}"!`);
      setApplyTarget(null);
      setCoverLetter('');
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Application failed'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenSkillGap = async (program: InternshipItem) => {
    setGapLoading(true);
    setError(null);
    try {
      const res = await apiClient.post(`/api/v1/ai/skill-gap/${program.id}`);
      setGapTarget(res.data.data);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Could not load AI skill gap analysis'));
    } finally {
      setGapLoading(false);
    }
  };

  const sortedInternships = [...internships].sort((a, b) => {
    const scoreA = matchMap.get(a.id)?.matchScore ?? -1;
    const scoreB = matchMap.get(b.id)?.matchScore ?? -1;
    return scoreB - scoreA;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Explore Internships</h2>
          <p className="text-sm text-muted-foreground">
            Ranked automatically by offline AI match score based on your profile skills and goals.
          </p>
        </div>
        <div className="flex gap-2">
          <Input
            placeholder="Search internships..."
            className="w-60"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <Button variant="outline" onClick={() => loadData(search.trim() || undefined)}>
            Search
          </Button>
        </div>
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

      {loading ? (
        <div className="flex items-center gap-2 p-8 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading opportunities & AI scores...
        </div>
      ) : sortedInternships.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center text-sm text-muted-foreground">
            No open internship opportunities found right now.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {sortedInternships.map((item) => {
            const match = matchMap.get(item.id);
            return (
              <Card key={item.id} className="flex flex-col">
                <CardHeader>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <CardTitle className="text-base">{item.title}</CardTitle>
                      <CardDescription className="mt-1">{item.organization.name}</CardDescription>
                    </div>
                    {match && (
                      <Badge variant={match.matchScore >= 70 ? 'success' : 'info'}>
                        <Sparkles className="mr-1 h-3 w-3" />
                        {match.matchScore}% Match
                      </Badge>
                    )}
                  </div>
                </CardHeader>
                <CardContent className="flex-1 space-y-3 text-sm">
                  <p className="line-clamp-3 text-muted-foreground">{item.description}</p>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5" />
                      {item.isRemote ? 'Remote' : item.location ?? 'On-site'}
                    </span>
                    <StatusBadge status={item.status} />
                    <span>
                      {item.remainingSlots} / {item.slots} slots left
                    </span>
                    {item.minCgpa && <span>Min CGPA: {item.minCgpa}</span>}
                  </div>
                  {item.requiredSkills.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {item.requiredSkills.map((skill) => {
                        const matched = match?.matchedSkills?.includes(skill);
                        return (
                          <Badge key={skill} variant={matched ? 'success' : 'outline'}>
                            {skill}
                          </Badge>
                        );
                      })}
                    </div>
                  )}
                </CardContent>
                <CardFooter className="flex justify-between gap-2 border-t pt-4">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={gapLoading}
                    onClick={() => handleOpenSkillGap(item)}
                  >
                    <Sparkles className="h-3.5 w-3.5" /> Skill Gap
                  </Button>
                  <Button
                    size="sm"
                    disabled={item.remainingSlots <= 0}
                    onClick={() => setApplyTarget(item)}
                  >
                    {item.remainingSlots > 0 ? 'Apply Now' : 'Full'}
                  </Button>
                </CardFooter>
              </Card>
            );
          })}
        </div>
      )}

      {/* Apply Dialog */}
      <Dialog open={Boolean(applyTarget)} onOpenChange={(open) => !open && setApplyTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Apply to {applyTarget?.title}</DialogTitle>
            <DialogDescription>{applyTarget?.organization.name}</DialogDescription>
          </DialogHeader>
          <div className="mt-4 space-y-2">
            <Label htmlFor="cover-letter">Cover Letter (optional)</Label>
            <Textarea
              id="cover-letter"
              placeholder="Explain why you are a strong fit for this internship..."
              value={coverLetter}
              onChange={(e) => setCoverLetter(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setApplyTarget(null)}>
              Cancel
            </Button>
            <Button disabled={submitting} onClick={handleApply}>
              {submitting ? 'Submitting...' : 'Submit Application'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* AI Skill Gap Dialog */}
      <Dialog open={Boolean(gapTarget)} onOpenChange={(open) => !open && setGapTarget(null)}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary" />
              AI Skill Gap Roadmap
            </DialogTitle>
            <DialogDescription>
              {gapTarget?.targetTitle} · Readiness Score: {gapTarget?.readinessScore}%
            </DialogDescription>
          </DialogHeader>
          {gapTarget && (
            <div className="mt-4 space-y-4">
              <div>
                <p className="text-xs font-semibold uppercase text-muted-foreground">
                  Matched Skills
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {gapTarget.matchedSkills.length > 0 ? (
                    gapTarget.matchedSkills.map((s) => (
                      <Badge key={s} variant="success">
                        {s}
                      </Badge>
                    ))
                  ) : (
                    <span className="text-xs text-muted-foreground">None yet</span>
                  )}
                </div>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase text-muted-foreground">
                  Missing Skills & Roadmap
                </p>
                <div className="mt-2 space-y-2">
                  {gapTarget.roadmap.length > 0 ? (
                    gapTarget.roadmap.map((step) => (
                      <div key={step.skill} className="rounded-lg border p-3 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-foreground">{step.skill}</span>
                          <Badge variant={step.priority === 'HIGH' ? 'destructive' : 'warning'}>
                            {step.priority} · ~{step.estimatedWeeks}w
                          </Badge>
                        </div>
                        <p className="mt-1 text-muted-foreground">{step.recommendedAction}</p>
                      </div>
                    ))
                  ) : (
                    <p className="text-sm text-emerald-700">
                      Great match! You already cover all listed skills for this role.
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

