import { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { userAPI, attemptAPI, examAPI } from '@/services/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Loader2, Download, FileSpreadsheet, Users, Trophy, BookOpen, TrendingUp } from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Legend, Cell,
} from 'recharts';
import { toast } from 'sonner';

const COLORS = ['hsl(220,70%,50%)', 'hsl(160,60%,45%)', 'hsl(38,92%,50%)', 'hsl(280,65%,55%)', 'hsl(0,72%,51%)'];

function downloadCSV(rows: any[][], filename: string) {
  const csv = rows.map(r => r.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}

function PctBar({ pct }: { pct: number }) {
  const color = pct >= 70 ? 'bg-emerald-500' : pct >= 40 ? 'bg-amber-500' : 'bg-rose-500';
  return (
    <div className="flex items-center gap-2">
      <div className="flex-1 bg-muted rounded-full h-2">
        <div className={`h-2 rounded-full ${color} transition-all`} style={{ width: `${Math.min(pct, 100)}%` }} />
      </div>
      <span className={`text-xs font-bold w-10 text-right ${pct >= 70 ? 'text-emerald-600' : pct >= 40 ? 'text-amber-600' : 'text-rose-500'}`}>
        {pct}%
      </span>
    </div>
  );
}

export default function CollegePerformance() {
  const { user } = useAuth();
  const collegeId = (user as any)?.collegeId;

  const [loading, setLoading]         = useState(true);
  const [students, setStudents]       = useState<any[]>([]);
  const [exams, setExams]             = useState<any[]>([]);
  const [selExam, setSelExam]         = useState<string>('all');
  const [examStats, setExamStats]     = useState<any[]>([]); // per-exam aggregate
  const [studentStats, setStudentStats] = useState<any[]>([]); // per-student, per selected exam

  useEffect(() => {
    if (!collegeId) { setLoading(false); return; }
    (async () => {
      try {
        const [stuRes, examRes] = await Promise.all([
          userAPI.getByCollege(typeof collegeId === 'object' ? collegeId._id || collegeId.id : collegeId),
          examAPI.getAll('competitive'),
        ]);
        const studs = stuRes.data?.data || [];
        const pubExams = (examRes.data?.data || []).filter((e: any) => e.isPublished);
        setStudents(studs);
        setExams(pubExams);

        // Build per-exam aggregate: avg score, attempts across college students
        const allAttempts: any[] = [];
        await Promise.all(studs.slice(0, 50).map(async (s: any) => {
          try {
            const r = await attemptAPI.getStudentResults(s._id);
            const completed = (r.data?.data || []).filter((a: any) => a.status === 'completed');
            completed.forEach((a: any) => allAttempts.push({ ...a, studentId: s._id, studentName: s.name, regNo: s.regNo }));
          } catch {}
        }));

        // Group by exam
        const byExam: Record<string, any> = {};
        allAttempts.forEach(a => {
          const eid = a.examId?._id || a.examId;
          const title = a.examId?.title || eid;
          if (!byExam[eid]) byExam[eid] = { eid, title, attempts: 0, totalScore: 0, totalMax: 0, students: new Set() };
          byExam[eid].attempts++;
          byExam[eid].totalScore += a.obtainedMarks || 0;
          byExam[eid].totalMax   += a.totalDisplayedMarks || a.examId?.totalMarks || 0;
          byExam[eid].students.add(a.studentId);
        });

        const eStats = Object.values(byExam).map((e: any) => ({
          eid: e.eid,
          title: e.title,
          name: e.title?.substring(0, 16),
          attempts: e.attempts,
          studentCount: e.students.size,
          avgPct: e.totalMax > 0 ? Math.round(e.totalScore / e.totalMax * 100) : 0,
          totalScore: e.totalScore,
          totalMax: e.totalMax,
        }));
        setExamStats(eStats);

        // Build per-student stats for the "all" view (best score across all exams)
        const stuMap: Record<string, any> = {};
        studs.forEach(s => { stuMap[s._id] = { ...s, totalScore: 0, totalMax: 0, examCount: 0, attempts: [] }; });
        allAttempts.forEach(a => {
          if (stuMap[a.studentId]) {
            stuMap[a.studentId].totalScore += a.obtainedMarks || 0;
            stuMap[a.studentId].totalMax   += a.totalDisplayedMarks || a.examId?.totalMarks || 0;
            stuMap[a.studentId].examCount  += 1;
            stuMap[a.studentId].attempts.push(a);
          }
        });
        const sStats = Object.values(stuMap).map((s: any) => ({
          ...s,
          percentage: s.totalMax > 0 ? Math.round(s.totalScore / s.totalMax * 100) : 0,
        })).sort((a, b) => b.percentage - a.percentage);
        setStudentStats(sStats);
      } catch (err: any) {
        toast.error('Failed to load: ' + (err.response?.data?.message || err.message));
      } finally { setLoading(false); }
    })();
  }, [collegeId]);

  // Filter student stats for a specific exam
  const filteredStudentStats = selExam === 'all' ? studentStats : (() => {
    // Recompute for the selected exam
    const byStudent: Record<string, any> = {};
    students.forEach(s => { byStudent[s._id] = { ...s, totalScore: 0, totalMax: 0, examCount: 0 }; });
    // We need to filter studentStats attempts by exam — use examStats to find
    // For simplicity recompute from studentStats.attempts
    studentStats.forEach(s => {
      const examAttempts = (s.attempts || []).filter((a: any) => (a.examId?._id || a.examId) === selExam);
      if (byStudent[s._id]) {
        examAttempts.forEach((a: any) => {
          byStudent[s._id].totalScore += a.obtainedMarks || 0;
          byStudent[s._id].totalMax   += a.totalDisplayedMarks || a.examId?.totalMarks || 0;
          byStudent[s._id].examCount  += 1;
        });
      }
    });
    return Object.values(byStudent)
      .filter((s: any) => s.examCount > 0)
      .map((s: any) => ({ ...s, percentage: s.totalMax > 0 ? Math.round(s.totalScore / s.totalMax * 100) : 0 }))
      .sort((a: any, b: any) => b.percentage - a.percentage);
  })();

  const downloadStudentReport = () => {
    const rows = [
      ['Rank', 'Student Name', 'Reg No', 'Course', 'Branch', 'Total Score', 'Max Score', 'Percentage %', 'Exams Attempted'],
      ...filteredStudentStats.map((s, i) => [
        i + 1, s.name, s.regNo || '—', s.course || '—', s.branch || '—',
        s.totalScore?.toFixed(1), s.totalMax, s.percentage, s.examCount,
      ]),
    ];
    const label = selExam === 'all' ? 'overall' : exams.find(e => e._id === selExam)?.title || selExam;
    downloadCSV(rows, `student_performance_${label}_${new Date().toISOString().slice(0, 10)}.csv`);
  };

  const downloadExamReport = () => {
    const rows = [
      ['Exam', 'Attempts', 'Students', 'Avg Score %'],
      ...examStats.map(e => [e.title, e.attempts, e.studentCount, e.avgPct]),
    ];
    downloadCSV(rows, `exam_performance_${new Date().toISOString().slice(0, 10)}.csv`);
  };

  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
    </div>
  );

  const totalAttempts = examStats.reduce((s, e) => s + e.attempts, 0);
  const overallAvg = examStats.length > 0
    ? Math.round(examStats.reduce((s, e) => s + e.avgPct, 0) / examStats.length)
    : 0;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold">Student Performance</h1>
          <p className="text-muted-foreground text-sm">Based on competitive exam scores — practice exams excluded</p>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: 'Total Students', value: students.length, icon: Users },
          { label: 'Exams Covered', value: examStats.length, icon: BookOpen },
          { label: 'Total Attempts', value: totalAttempts, icon: Trophy },
          { label: 'Overall Avg %', value: `${overallAvg}%`, icon: TrendingUp },
        ].map(({ label, value, icon: Icon }) => (
          <Card key={label} className="border">
            <CardContent className="p-4 flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                <Icon className="w-4 h-4 text-primary" />
              </div>
              <div>
                <p className="text-xl font-bold leading-tight">{value}</p>
                <p className="text-xs text-muted-foreground">{label}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Exam performance chart */}
      {examStats.length > 0 && (
        <Card className="glass-card">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">Avg Score by Exam (competitive only)</CardTitle>
            <Button variant="outline" size="sm" className="gap-2 h-8" onClick={downloadExamReport}>
              <Download className="w-3.5 h-3.5" />CSV
            </Button>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={examStats}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(220,15%,90%)" />
                <XAxis dataKey="name" fontSize={11} />
                <YAxis fontSize={11} domain={[0, 100]} unit="%" />
                <Tooltip formatter={(v: any) => [`${v}%`, 'Avg Score']} />
                <Legend />
                <Bar dataKey="avgPct" name="Avg Score %" radius={[4,4,0,0]}>
                  {examStats.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}

      {/* Student leaderboard */}
      <Card className="glass-card">
        <CardHeader className="flex flex-row items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3">
            <CardTitle className="text-base">Student Leaderboard</CardTitle>
            <Select value={selExam} onValueChange={setSelExam}>
              <SelectTrigger className="w-52 text-sm h-8">
                <SelectValue placeholder="All Exams" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Exams (Overall)</SelectItem>
                {exams.map(e => <SelectItem key={e._id} value={e._id}>{e.title}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <Button variant="outline" size="sm" className="gap-2 h-8" onClick={downloadStudentReport} disabled={filteredStudentStats.length === 0}>
            <FileSpreadsheet className="w-4 h-4 text-emerald-600" />Download Report
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          {filteredStudentStats.length === 0 ? (
            <div className="py-14 text-center text-muted-foreground">
              <Trophy className="w-10 h-10 mx-auto mb-3 opacity-20" />
              <p className="text-sm">{selExam === 'all' ? 'No exam attempts yet' : 'No students attempted this exam'}</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/30 text-left text-muted-foreground">
                    <th className="px-4 py-3 text-xs font-bold uppercase tracking-wider">Rank</th>
                    <th className="px-4 py-3 text-xs font-bold uppercase tracking-wider">Student</th>
                    <th className="px-4 py-3 text-xs font-bold uppercase tracking-wider hidden sm:table-cell">Reg No</th>
                    <th className="px-4 py-3 text-xs font-bold uppercase tracking-wider hidden md:table-cell">Course</th>
                    <th className="px-4 py-3 text-xs font-bold uppercase tracking-wider">Score</th>
                    <th className="px-4 py-3 text-xs font-bold uppercase tracking-wider w-40">Progress</th>
                    <th className="px-4 py-3 text-xs font-bold uppercase tracking-wider hidden sm:table-cell">Exams</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredStudentStats.map((s, i) => {
                    const medal = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : null;
                    return (
                      <tr key={s._id} className="border-b last:border-0 hover:bg-muted/20 transition-colors">
                        <td className="px-4 py-3">
                          {medal
                            ? <span className="text-xl">{medal}</span>
                            : <span className="inline-flex items-center justify-center w-7 h-7 rounded-full text-xs font-bold bg-muted text-muted-foreground">{i + 1}</span>
                          }
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-primary text-xs font-bold shrink-0">
                              {s.name?.charAt(0)?.toUpperCase()}
                            </div>
                            <span className="font-medium">{s.name}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 hidden sm:table-cell">
                          <Badge variant="outline" className="text-xs">{s.regNo || '—'}</Badge>
                        </td>
                        <td className="px-4 py-3 text-muted-foreground text-xs hidden md:table-cell">
                          {s.course || '—'} {s.branch ? `· ${s.branch}` : ''}
                        </td>
                        <td className="px-4 py-3 font-semibold">
                          {s.totalScore?.toFixed(0) ?? '—'}
                          <span className="text-muted-foreground font-normal text-xs">/{s.totalMax}</span>
                        </td>
                        <td className="px-4 py-3 min-w-[120px]">
                          <PctBar pct={s.percentage} />
                        </td>
                        <td className="px-4 py-3 hidden sm:table-cell">
                          <span className="text-xs text-muted-foreground">{s.examCount}</span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
