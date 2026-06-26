import { useEffect, useState } from 'react';
import {
  Building2, Users, BookOpen, ClipboardList, Loader2,
  ArrowLeft, TrendingUp, Download, FileSpreadsheet,
  BarChart3, Trophy, Target,
} from 'lucide-react';
import StatCard from '@/components/StatCard';
import { examAPI, userAPI, attemptAPI } from '@/services/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Legend, PieChart, Pie, Cell,
} from 'recharts';
import { toast } from 'sonner';

const COLORS = [
  '#6366f1','#22c55e','#f59e0b','#a855f7','#ef4444',
  '#3b82f6','#14b8a6','#f97316','#ec4899','#8b5cf6',
];

// ── helpers ───────────────────────────────────────────────────────────────────
function downloadCSV(rows: any[][], filename: string) {
  const csv = rows.map(r =>
    r.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')
  ).join('\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}

function PctBadge({ pct }: { pct: number }) {
  const cls = pct >= 70 ? 'bg-emerald-100 text-emerald-700'
            : pct >= 40 ? 'bg-amber-100 text-amber-700'
            :             'bg-rose-100 text-rose-600';
  return (
    <span className={`inline-block text-xs font-bold px-2 py-0.5 rounded-full ${cls}`}>
      {pct.toFixed(1)}%
    </span>
  );
}

// Custom tooltip for the exam performance chart
function ExamTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white border rounded-xl p-3 shadow-lg text-sm space-y-1.5 min-w-[160px]">
      <p className="font-bold text-slate-800 border-b pb-1 mb-1">{label}</p>
      {payload.map((p: any) => (
        <div key={p.dataKey} className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-muted-foreground">
            <span className="w-2.5 h-2.5 rounded-full inline-block" style={{ background: p.fill || p.color }} />
            {p.name}
          </span>
          <span className="font-semibold text-slate-800">
            {p.dataKey === 'avgPct' ? `${p.value}%` : p.value}
          </span>
        </div>
      ))}
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────
export default function AdminAnalytics() {
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({ colleges: 0, students: 0, exams: 0, attempts: 0, avgPct: 0 });
  const [examPerf, setExamPerf] = useState<any[]>([]);
  const [collegePerf, setCollegePerf] = useState<any[]>([]);
  const [allStudents, setAllStudents] = useState<any[]>([]);
  const [allColleges, setAllColleges] = useState<any[]>([]);

  // Drill-down
  const [selectedCollege, setSelectedCollege] = useState<any | null>(null);
  const [collegeStudents, setCollegeStudents] = useState<any[]>([]);
  const [collegeExamPerf, setCollegeExamPerf] = useState<any[]>([]);
  const [drillLoading, setDrillLoading] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const [examsRes, usersRes, collegesRes] = await Promise.all([
          examAPI.getAll(),
          userAPI.getAll(),
          userAPI.getAllColleges(),
        ]);

        const exams    = examsRes.data?.data    || [];
        const users    = usersRes.data?.data    || [];
        const colleges = collegesRes.data?.data || [];
        const students = users.filter((u: any) => u.role === 'student');

        setAllStudents(students);
        setAllColleges(colleges);

        // ── Fetch exam stats in parallel, show ALL exams (0 if no attempts) ──
        let totalAttempts = 0;
        let totalCorrect  = 0;
        let totalAnswered = 0;

        const statsResults = await Promise.allSettled(
          exams.slice(0, 10).map(async (exam: any) => {
            try {
              const r = await attemptAPI.getExamStats(exam._id);
              return { exam, stats: r.data?.data };
            } catch {
              return { exam, stats: null };
            }
          })
        );

        const ePerf: any[] = [];

        statsResults.forEach(result => {
          if (result.status !== 'fulfilled') return;
          const { exam, stats: s } = result.value;
          const attempts   = s?.totalAttempts   || 0;
          const correct    = s?.totalCorrect    || 0;
          const wrong      = s?.totalIncorrect  || 0;
          const unanswered = s?.totalUnanswered || 0;
          const answered   = correct + wrong + unanswered;
          const avgPct     = answered > 0 ? Math.round((correct / answered) * 100) : 0;
          const avgScore   = s?.averageScore ? parseFloat(s.averageScore.toFixed(1)) : 0;

          totalAttempts += attempts;
          totalCorrect  += correct;
          totalAnswered += answered;

          // Include ALL exams in the chart — zero if no attempts
          ePerf.push({
            name:     (exam.title || 'Exam').substring(0, 16),
            fullName: exam.title || 'Exam',
            avgPct,
            avgScore,
            attempts,
            correct,
            wrong,
            mode:     exam.mode || 'competitive',
          });
        });

        // Sort by attempts descending so busiest exams appear first
        ePerf.sort((a, b) => b.attempts - a.attempts);

        const overallAvgPct = totalAnswered > 0
          ? Math.round((totalCorrect / totalAnswered) * 100)
          : 0;

        // College bars — all colleges with students
        const cPerf = colleges
          .map((c: any) => {
            const studs = students.filter(
              (s: any) => (s.collegeId?._id || s.collegeId) === c._id
            );
            return { id: c._id, name: c.name?.substring(0, 16), fullName: c.name, students: studs.length };
          })
          .filter(c => c.students > 0)
          .sort((a, b) => b.students - a.students);

        setStats({
          colleges: colleges.length,
          students:  students.length,
          exams:     exams.length,
          attempts:  totalAttempts,
          avgPct:    overallAvgPct,
        });
        setExamPerf(ePerf);
        setCollegePerf(cPerf);
      } catch (err: any) {
        toast.error('Failed to load analytics: ' + (err.response?.data?.message || err.message));
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  // ── Drill-down ──
  const handleCollegeClick = async (data: any) => {
    if (!data?.activePayload?.[0]) return;
    const bar     = data.activePayload[0].payload;
    const college = allColleges.find(c => c._id === bar.id);
    if (!college) return;

    setSelectedCollege(college);
    setDrillLoading(true);

    try {
      const studs = allStudents.filter(
        (s: any) => (s.collegeId?._id || s.collegeId) === college._id
      );
      setCollegeStudents(studs);

      // Real attempt data per exam for this college's students
      const perExam: Record<string, { name: string; score: number; total: number; count: number }> = {};

      await Promise.allSettled(
        studs.slice(0, 30).map(async (s: any) => {
          try {
            const r = await attemptAPI.getStudentResults(s._id);
            const done = (r.data?.data || []).filter((a: any) => a.status === 'completed');
            done.forEach((a: any) => {
              const eid   = a.examId?._id || a.examId;
              const title = (a.examId?.title || 'Exam').substring(0, 16);
              if (!perExam[eid]) perExam[eid] = { name: title, score: 0, total: 0, count: 0 };
              perExam[eid].score += a.obtainedMarks || 0;
              perExam[eid].total += a.totalDisplayedMarks || a.examId?.totalMarks || 0;
              perExam[eid].count += 1;
            });
          } catch {}
        })
      );

      const examData = Object.values(perExam)
        .map(e => ({
          name:     e.name,
          avgScore: e.total > 0 ? parseFloat((e.score / e.total * 100).toFixed(1)) : 0,
          attempts: e.count,
        }))
        .sort((a, b) => b.attempts - a.attempts);

      setCollegeExamPerf(examData);
    } catch {
      toast.error('Failed to load college details');
    } finally {
      setDrillLoading(false);
    }
  };

  // ── CSV downloads ──
  const dlExamReport = () => {
    downloadCSV(
      [
        ['Exam', 'Mode', 'Attempts', 'Avg Score %', 'Correct', 'Wrong'],
        ...examPerf.map(e => [e.fullName, e.mode, e.attempts, e.avgPct, e.correct, e.wrong]),
      ],
      `exam_performance_${new Date().toISOString().slice(0, 10)}.csv`
    );
  };

  const dlCollegeReport = () => {
    downloadCSV(
      [
        ['College', 'Students'],
        ...collegePerf.map(c => [c.fullName, c.students]),
      ],
      `college_students_${new Date().toISOString().slice(0, 10)}.csv`
    );
  };

  const dlDrillReport = () => {
    downloadCSV(
      [
        ['Student Name', 'Reg No', 'Course', 'Branch'],
        ...collegeStudents.map(s => [s.name, s.regNo || '—', s.course || '—', s.branch || '—']),
      ],
      `${selectedCollege?.name}_students_${new Date().toISOString().slice(0, 10)}.csv`
    );
  };

  // ── Loading ──
  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <div className="flex flex-col items-center gap-3">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
        <p className="text-sm text-muted-foreground">Loading analytics…</p>
      </div>
    </div>
  );

  // ─────────────────────────────────────────────────────────────────────────────
  //  DRILL-DOWN VIEW
  // ─────────────────────────────────────────────────────────────────────────────
  if (selectedCollege) {
    const courseData = Object.entries(
      collegeStudents.reduce((acc: any, s) => {
        const c = s.course || 'Unknown';
        acc[c] = (acc[c] || 0) + 1;
        return acc;
      }, {})
    ).map(([name, value]) => ({ name, value }));

    const totalDrillAttempts = collegeExamPerf.reduce((s, e) => s + e.attempts, 0);
    const avgDrillScore = collegeExamPerf.length > 0
      ? Math.round(collegeExamPerf.reduce((s, e) => s + e.avgScore, 0) / collegeExamPerf.length)
      : 0;

    return (
      <div className="space-y-6 animate-fade-in">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="sm" onClick={() => setSelectedCollege(null)} className="gap-2">
              <ArrowLeft className="w-4 h-4" />Back
            </Button>
            <div>
              <h1 className="text-xl font-bold">{selectedCollege.name}</h1>
              <p className="text-muted-foreground text-sm">Real exam performance data</p>
            </div>
          </div>
          <Button variant="outline" size="sm" className="gap-2" onClick={dlDrillReport}>
            <FileSpreadsheet className="w-4 h-4 text-emerald-600" />Download Report
          </Button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <StatCard label="Total Students"   value={collegeStudents.length}        icon={Users}        />
          <StatCard label="Total Attempts"   value={totalDrillAttempts}            icon={ClipboardList}/>
          <StatCard label="Exams Covered"    value={collegeExamPerf.length}        icon={BookOpen}     />
          <StatCard label="Avg Score"        value={`${avgDrillScore}%`}           icon={Target}       />
        </div>

        {drillLoading ? (
          <div className="flex items-center justify-center h-48">
            <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

            {/* Exam avg score chart */}
            <Card className="glass-card">
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-primary" />Avg Score by Exam
                </CardTitle>
              </CardHeader>
              <CardContent>
                {collegeExamPerf.length > 0 ? (
                  <ResponsiveContainer width="100%" height={260}>
                    <BarChart data={collegeExamPerf} barCategoryGap="30%">
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                      <XAxis dataKey="name" fontSize={11} tickLine={false} axisLine={false} />
                      <YAxis domain={[0, 100]} unit="%" fontSize={11} tickLine={false} axisLine={false} />
                      <Tooltip content={<ExamTooltip />} />
                      <Bar dataKey="avgScore" name="Avg Score %" radius={[6,6,0,0]}>
                        {collegeExamPerf.map((_, i) => (
                          <Cell key={i} fill={COLORS[i % COLORS.length]} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="flex flex-col items-center justify-center h-[260px] text-muted-foreground gap-2">
                    <BarChart3 className="w-10 h-10 opacity-20" />
                    <p className="text-sm">No exam attempts yet for this college</p>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Course distribution pie */}
            <Card className="glass-card">
              <CardHeader><CardTitle className="text-base flex items-center gap-2"><Users className="w-4 h-4 text-primary" />Course Distribution</CardTitle></CardHeader>
              <CardContent>
                {courseData.length > 0 ? (
                  <ResponsiveContainer width="100%" height={260}>
                    <PieChart>
                      <Pie data={courseData} cx="50%" cy="50%"
                        innerRadius={55} outerRadius={100}
                        paddingAngle={3} dataKey="value"
                        label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                        labelLine={false}>
                        {courseData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                      </Pie>
                      <Tooltip formatter={(v: any, _: any, p: any) => [v + ' students', p.payload.name]} />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="flex items-center justify-center h-[260px] text-muted-foreground text-sm">No course data</div>
                )}
              </CardContent>
            </Card>

            {/* Student list */}
            <Card className="glass-card lg:col-span-2">
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-base">Student List ({collegeStudents.length})</CardTitle>
                <Button variant="outline" size="sm" className="gap-2" onClick={dlDrillReport}>
                  <Download className="w-3.5 h-3.5" />CSV
                </Button>
              </CardHeader>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b bg-muted/30 text-left text-muted-foreground">
                        <th className="p-3 font-medium">#</th>
                        <th className="p-3 font-medium">Name</th>
                        <th className="p-3 font-medium">Reg No</th>
                        <th className="p-3 font-medium hidden sm:table-cell">Course</th>
                        <th className="p-3 font-medium hidden md:table-cell">Branch</th>
                      </tr>
                    </thead>
                    <tbody>
                      {collegeStudents.map((s, i) => (
                        <tr key={s._id} className="border-b last:border-0 hover:bg-muted/20 transition-colors">
                          <td className="p-3 text-muted-foreground">{i + 1}</td>
                          <td className="p-3 font-medium">{s.name}</td>
                          <td className="p-3"><Badge variant="outline" className="text-xs">{s.regNo || '—'}</Badge></td>
                          <td className="p-3 text-muted-foreground text-xs hidden sm:table-cell">{s.course || '—'}</td>
                          <td className="p-3 text-muted-foreground text-xs hidden md:table-cell">{s.branch || '—'}</td>
                        </tr>
                      ))}
                      {collegeStudents.length === 0 && (
                        <tr><td colSpan={5} className="p-8 text-center text-muted-foreground">No students in this college</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    );
  }

  // ─────────────────────────────────────────────────────────────────────────────
  //  MAIN ANALYTICS VIEW
  // ─────────────────────────────────────────────────────────────────────────────
  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl font-bold">Analytics</h1>
        <p className="text-muted-foreground text-sm">
          Platform-wide performance — click a college bar to drill down
        </p>
      </div>

      {/* Summary stats */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        <StatCard label="Total Colleges"  value={stats.colleges}               icon={Building2}    />
        <StatCard label="Total Students"  value={stats.students}               icon={Users}        />
        <StatCard label="Exams Created"   value={stats.exams}                  icon={BookOpen}     />
        <StatCard label="Tests Attempted" value={stats.attempts}               icon={ClipboardList}/>
        <StatCard label="Overall Avg %"   value={`${stats.avgPct}%`}           icon={Trophy}       />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

        {/* ── Overall Exam Performance ── */}
        <Card className="glass-card">
          <CardHeader className="flex flex-row items-center justify-between gap-3">
            <div>
              <CardTitle className="text-base flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-primary" />Overall Exam Performance
              </CardTitle>
              <p className="text-xs text-muted-foreground mt-0.5">Avg score % and attempt count per exam</p>
            </div>
            {examPerf.length > 0 && (
              <Button variant="outline" size="sm" className="gap-2 h-8 shrink-0" onClick={dlExamReport}>
                <Download className="w-3.5 h-3.5" />CSV
              </Button>
            )}
          </CardHeader>
          <CardContent>
            {examPerf.length > 0 ? (
              <>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={examPerf} barCategoryGap="25%" barGap={4}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis dataKey="name" fontSize={11} tickLine={false} axisLine={false} />
                    <YAxis
                      yAxisId="pct"
                      domain={[0, 100]}
                      unit="%"
                      fontSize={11}
                      tickLine={false}
                      axisLine={false}
                      width={40}
                    />
                    <YAxis
                      yAxisId="att"
                      orientation="right"
                      fontSize={11}
                      tickLine={false}
                      axisLine={false}
                      width={35}
                    />
                    <Tooltip content={<ExamTooltip />} />
                    <Legend iconType="circle" iconSize={8} />
                    <Bar
                      yAxisId="pct"
                      dataKey="avgPct"
                      name="Avg Score %"
                      fill="#6366f1"
                      radius={[4, 4, 0, 0]}
                    />
                    <Bar
                      yAxisId="att"
                      dataKey="attempts"
                      name="Attempts"
                      fill="#22c55e"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>

                {/* Summary table below chart */}
                <div className="mt-4 border rounded-xl overflow-hidden">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="bg-muted/30 border-b text-left text-muted-foreground">
                        <th className="px-3 py-2 font-semibold">Exam</th>
                        <th className="px-3 py-2 font-semibold text-right">Attempts</th>
                        <th className="px-3 py-2 font-semibold text-right">Avg %</th>
                        <th className="px-3 py-2 font-semibold text-right hidden sm:table-cell">Correct</th>
                        <th className="px-3 py-2 font-semibold text-right hidden sm:table-cell">Wrong</th>
                      </tr>
                    </thead>
                    <tbody>
                      {examPerf.map((e, i) => (
                        <tr key={i} className="border-b last:border-0 hover:bg-muted/10">
                          <td className="px-3 py-2 font-medium truncate max-w-[140px]">{e.fullName}</td>
                          <td className="px-3 py-2 text-right text-muted-foreground">{e.attempts}</td>
                          <td className="px-3 py-2 text-right"><PctBadge pct={e.avgPct} /></td>
                          <td className="px-3 py-2 text-right text-emerald-600 font-medium hidden sm:table-cell">{e.correct}</td>
                          <td className="px-3 py-2 text-right text-rose-500 font-medium hidden sm:table-cell">{e.wrong}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            ) : (
              <div className="flex flex-col items-center justify-center h-[300px] text-muted-foreground gap-3">
                <BarChart3 className="w-12 h-12 opacity-20" />
                <div className="text-center">
                  <p className="text-sm font-medium">No exam attempts yet</p>
                  <p className="text-xs mt-1 opacity-60">Performance data will appear here once students complete exams</p>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* ── College-wise Students ── */}
        <Card className="glass-card">
          <CardHeader className="flex flex-row items-center justify-between gap-3">
            <div>
              <CardTitle className="text-base flex items-center gap-2">
                <Building2 className="w-4 h-4 text-primary" />College-wise Students
              </CardTitle>
              <p className="text-xs text-muted-foreground mt-0.5">Click any bar to view college details</p>
            </div>
            {collegePerf.length > 0 && (
              <Button variant="outline" size="sm" className="gap-2 h-8 shrink-0" onClick={dlCollegeReport}>
                <Download className="w-3.5 h-3.5" />CSV
              </Button>
            )}
          </CardHeader>
          <CardContent>
            {collegePerf.length > 0 ? (
              <>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart
                    data={collegePerf}
                    onClick={handleCollegeClick}
                    style={{ cursor: 'pointer' }}
                    barCategoryGap="30%"
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis dataKey="name" fontSize={11} tickLine={false} axisLine={false} />
                    <YAxis fontSize={11} tickLine={false} axisLine={false} />
                    <Tooltip
                      content={({ active, payload }) => {
                        if (!active || !payload?.length) return null;
                        return (
                          <div className="bg-white border rounded-xl p-3 shadow-lg text-sm">
                            <p className="font-bold text-slate-800">{payload[0].payload.fullName}</p>
                            <p className="text-muted-foreground">{payload[0].value} students</p>
                            <p className="text-xs text-primary mt-1 font-medium">↗ Click to drill down</p>
                          </div>
                        );
                      }}
                    />
                    <Bar dataKey="students" name="Students" radius={[6, 6, 0, 0]}>
                      {collegePerf.map((_, i) => (
                        <Cell key={i} fill={COLORS[i % COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>

                {/* College list */}
                <div className="mt-4 border rounded-xl overflow-hidden">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="bg-muted/30 border-b text-left text-muted-foreground">
                        <th className="px-3 py-2 font-semibold">#</th>
                        <th className="px-3 py-2 font-semibold">College</th>
                        <th className="px-3 py-2 font-semibold text-right">Students</th>
                      </tr>
                    </thead>
                    <tbody>
                      {collegePerf.map((c, i) => (
                        <tr
                          key={c.id}
                          className="border-b last:border-0 hover:bg-muted/10 cursor-pointer"
                          onClick={() => handleCollegeClick({ activePayload: [{ payload: c }] })}
                        >
                          <td className="px-3 py-2 text-muted-foreground">{i + 1}</td>
                          <td className="px-3 py-2 font-medium">
                            <div className="flex items-center gap-2">
                              <div className="w-2 h-2 rounded-full shrink-0" style={{ background: COLORS[i % COLORS.length] }} />
                              {c.fullName}
                            </div>
                          </td>
                          <td className="px-3 py-2 text-right font-semibold">{c.students}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            ) : (
              <div className="flex flex-col items-center justify-center h-[300px] text-muted-foreground gap-3">
                <Building2 className="w-12 h-12 opacity-20" />
                <div className="text-center">
                  <p className="text-sm font-medium">No colleges with students yet</p>
                  <p className="text-xs mt-1 opacity-60">Add colleges and students to see distribution</p>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
