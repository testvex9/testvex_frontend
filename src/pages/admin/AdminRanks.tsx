import { useEffect, useState, useRef, useCallback } from 'react';
import { ranksAPI, userAPI } from '@/services/api';
import {
  Trophy, Loader2, TrendingUp, Users, BookOpen,
  Hash, RefreshCw, Swords, Building2, Clock,
  Download,
} from 'lucide-react';
import {
  Select, SelectContent, SelectItem,
  SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { toast } from 'sonner';
function downloadCSV(rows: any[][], filename: string) {
  const csv = rows.map(r => r.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}


// ── shared helpers ─────────────────────────────────────────────────────────────
function medalIcon(rank: number) {
  if (rank === 1) return '🥇';
  if (rank === 2) return '🥈';
  if (rank === 3) return '🥉';
  return null;
}

function PctBadge({ pct }: { pct: number }) {
  const cls =
    pct >= 70 ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
    pct >= 40 ? 'bg-amber-50   text-amber-700   border-amber-200'   :
                'bg-rose-50    text-rose-600     border-rose-200';
  return (
    <span className={`text-xs font-bold px-2 py-0.5 rounded-full border ${cls}`}>
      {pct.toFixed(1)}%
    </span>
  );
}

function Avatar({ name, rank }: { name: string; rank: number }) {
  const bg =
    rank === 1 ? 'bg-amber-400  text-white' :
    rank === 2 ? 'bg-slate-400  text-white' :
    rank === 3 ? 'bg-orange-400 text-white' :
                 'bg-muted      text-muted-foreground';
  return (
    <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${bg}`}>
      {name?.charAt(0)?.toUpperCase() || '?'}
    </div>
  );
}

// ── Reusable leaderboard table ─────────────────────────────────────────────────
function LeaderboardTable({
  rows, mode, loading, showCollege = true,
}: {
  rows: any[]; mode: 'overall' | 'per-exam';
  loading: boolean; showCollege?: boolean;
}) {
  if (loading) return (
    <div className="py-16 flex justify-center">
      <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
    </div>
  );
  if (rows.length === 0) return (
    <div className="py-14 text-center">
      <Trophy className="w-10 h-10 text-muted-foreground/20 mx-auto mb-3" />
      <p className="text-muted-foreground text-sm font-medium">No results yet</p>
      <p className="text-muted-foreground/60 text-xs mt-1">
        Students need to complete competitive exams first.
      </p>
    </div>
  );

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b bg-muted/30">
            <th className="px-4 py-2.5 text-left text-[10px] font-bold text-muted-foreground uppercase tracking-wider w-14">Rank</th>
            <th className="px-4 py-2.5 text-left text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Student</th>
            {showCollege && (
              <th className="px-4 py-2.5 text-left text-[10px] font-bold text-muted-foreground uppercase tracking-wider hidden lg:table-cell">College</th>
            )}
            {mode === 'overall' ? (
              <>
                <th className="px-4 py-2.5 text-right text-[10px] font-bold text-muted-foreground uppercase tracking-wider hidden sm:table-cell">Exams</th>
                <th className="px-4 py-2.5 text-right text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Score</th>
              </>
            ) : (
              <>
                <th className="px-4 py-2.5 text-center text-[10px] font-bold text-muted-foreground uppercase tracking-wider hidden sm:table-cell">✓ / ✗</th>
                <th className="px-4 py-2.5 text-right text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Score</th>
              </>
            )}
            <th className="px-4 py-2.5 text-right text-[10px] font-bold text-muted-foreground uppercase tracking-wider">%</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r: any, idx: number) => {
            const medal = medalIcon(r.rank);
            const even  = idx % 2 === 0;
            return (
              <tr key={r.studentId + '-' + r.rank + '-' + mode}
                className={`border-b border-muted/40 last:border-0 transition-colors hover:bg-muted/10 ${even ? '' : 'bg-muted/5'}`}>
                {/* Rank */}
                <td className="px-4 py-3">
                  <div className="flex justify-center">
                    {medal ? (
                      <span className="text-xl leading-none">{medal}</span>
                    ) : (
                      <span className="inline-flex items-center justify-center w-7 h-7 rounded-full text-xs font-bold bg-muted text-muted-foreground">
                        {r.rank}
                      </span>
                    )}
                  </div>
                </td>
                {/* Student */}
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <Avatar name={r.studentName} rank={r.rank} />
                    <div className="min-w-0">
                      <p className="font-semibold text-sm truncate">{r.studentName}</p>
                      <p className="text-[11px] text-muted-foreground truncate">
                        {r.regNo}{r.course ? ` · ${r.course}` : ''}{r.branch ? ` ${r.branch}` : ''}
                      </p>
                    </div>
                  </div>
                </td>
                {/* College */}
                {showCollege && (
                  <td className="px-4 py-3 text-xs text-muted-foreground hidden lg:table-cell truncate max-w-[120px]">
                    {r.collegeName}
                  </td>
                )}
                {/* Overall cols */}
                {mode === 'overall' && (
                  <>
                    <td className="px-4 py-3 text-right hidden sm:table-cell">
                      <span className="text-[11px] font-semibold text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
                        <Hash className="w-2.5 h-2.5 inline mr-0.5" />{r.examCount}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-bold">
                      {r.totalScore?.toFixed(0) ?? '—'}
                      {r.totalMax > 0 && <span className="text-[11px] text-muted-foreground font-normal">/{r.totalMax}</span>}
                    </td>
                  </>
                )}
                {/* Per-exam cols */}
                {mode === 'per-exam' && (
                  <>
                    <td className="px-4 py-3 text-center hidden sm:table-cell">
                      <span className="text-[11px] font-bold text-emerald-600">{r.correctAnswers ?? '—'}</span>
                      <span className="text-[11px] text-muted-foreground mx-0.5">/</span>
                      <span className="text-[11px] font-bold text-rose-500">{r.wrongAnswers ?? '—'}</span>
                    </td>
                    <td className="px-4 py-3 text-right font-bold">
                      {r.obtainedMarks ?? '—'}
                      <span className="text-[11px] text-muted-foreground font-normal">/{r.totalMarks ?? '—'}</span>
                    </td>
                  </>
                )}
                {/* % */}
                <td className="px-4 py-3 text-right"><PctBadge pct={r.percentage ?? 0} /></td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

// ── Main Page ──────────────────────────────────────────────────────────────────
export default function AdminRanks() {
  const [colleges,      setColleges]      = useState<any[]>([]);
  const [allExams,      setAllExams]      = useState<any[]>([]);
  const [selCollege,    setSelCollege]    = useState('all');
  const [selExam,       setSelExam]       = useState('');

  const [overall,       setOverall]       = useState<any[]>([]);
  const [loadingAll,    setLoadingAll]    = useState(true);

  const [perExam,       setPerExam]       = useState<any[]>([]);
  const [loadingExam,   setLoadingExam]   = useState(false);

  const [latestExam,    setLatestExam]    = useState<{ _id: string; title: string } | null>(null);
  const [latestRows,    setLatestRows]    = useState<any[]>([]);
  const [loadingLatest, setLoadingLatest] = useState(false);

  const [showPerExam,   setShowPerExam]   = useState(false);

  // Load colleges + exams list on mount
  useEffect(() => {
    userAPI.getAllColleges()
      .then(r => setColleges(r.data?.data || []))
      .catch(() => {});
  }, []);

  // Helper — build collegeId param from selCollege
  const collegeParam = (cid: string) => (cid !== 'all' ? { collegeId: cid } : undefined);

  // Load overall leaderboard — exams list comes from this response too
  const loadOverall = useCallback((cid: string) => {
    setLoadingAll(true);
    ranksAPI.getOverall(collegeParam(cid))
      .then(r => {
        setOverall(r.data?.data || []);
        // The /ranks endpoint returns the competitive exam list — use it for the dropdown
        const examList = r.data?.exams || [];
        setAllExams(examList);
        if (examList.length && !selExam) setSelExam(examList[0]._id);
      })
      .catch(err => toast.error('Failed: ' + (err.response?.data?.message || err.message)))
      .finally(() => setLoadingAll(false));
  }, []);

  // Load latest-exam leaderboard (most recently published competitive exam)
  const loadLatest = useCallback((cid: string, examList: any[]) => {
    if (!examList.length) return;
    const latest = examList[0]; // exams from /ranks response, sorted by createdAt desc
    setLatestExam({ _id: latest._id, title: latest.title });
    setLoadingLatest(true);
    ranksAPI.getByExam(latest._id, collegeParam(cid))
      .then(r => setLatestRows(r.data?.data || []))
      .catch(err => toast.error('Failed: ' + (err.response?.data?.message || err.message)))
      .finally(() => setLoadingLatest(false));
  }, []);

  // Load per-exam for selected exam
  const loadPerExam = useCallback((examId: string, cid: string) => {
    if (!examId) return;
    setLoadingExam(true);
    ranksAPI.getByExam(examId, collegeParam(cid))
      .then(r => setPerExam(r.data?.data || []))
      .catch(err => toast.error('Failed: ' + (err.response?.data?.message || err.message)))
      .finally(() => setLoadingExam(false));
  }, []);

  // Initial load
  useEffect(() => {
    loadOverall(selCollege);
  }, []);

  useEffect(() => {
    if (allExams.length) loadLatest(selCollege, allExams);
  }, [allExams]);

  // Refresh all when college filter changes
  const applyCollege = (cid: string) => {
    setSelCollege(cid);
    loadOverall(cid);
    if (allExams.length) loadLatest(cid, allExams);
    if (showPerExam && selExam) loadPerExam(selExam, cid);
  };

  const refresh = () => {
    loadOverall(selCollege);
    if (allExams.length) loadLatest(selCollege, allExams);
    if (showPerExam && selExam) loadPerExam(selExam, selCollege);
  };

  const showCollege = selCollege === 'all';

  return (
    <div className="space-y-5">

      {/* ── Header ── */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold flex items-center gap-2">
            <Trophy className="w-5 h-5 text-amber-500" />Rank Table
          </h1>
          <p className="text-muted-foreground text-sm mt-0.5">
            All students — competitive exams only
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={refresh} className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-primary transition-colors">
            <RefreshCw className="w-3.5 h-3.5" />Refresh
          </button>
          <button
            onClick={() => {
              const data = overall;
              if (!data.length) return;
              const rows = [
                ['Rank','Student','Reg No','Course','Branch','College','Exams','Total Score','Max Score','%'],
                ...data.map(r => [r.rank, r.studentName, r.regNo, r.course, r.branch, r.collegeName, r.examCount, r.totalScore?.toFixed(0), r.totalMax, r.percentage?.toFixed(1)]),
              ];
              downloadCSV(rows, `overall_ranks_${new Date().toISOString().slice(0,10)}.csv`);
            }}
            className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-primary transition-colors"
          >
            <Download className="w-3.5 h-3.5" />Download
          </button>
        </div>
      </div>

      {/* ── College filter ── */}
      <div className="flex items-center gap-3 flex-wrap">
        <label className="text-sm font-semibold text-slate-600 flex items-center gap-1.5">
          <Building2 className="w-4 h-4 text-muted-foreground" />Filter by College
        </label>
        <Select value={selCollege} onValueChange={applyCollege}>
          <SelectTrigger className="w-56 text-sm">
            <SelectValue placeholder="All colleges" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Colleges</SelectItem>
            {colleges.map((c: any) => (
              <SelectItem key={c._id} value={c._id}>{c.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* ── Two leaderboards side by side ── */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">

        {/* ── CARD 1: Overall leaderboard ── */}
        <div className="border rounded-xl overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b bg-violet-50/60 flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-violet-100 flex items-center justify-center shrink-0">
              <TrendingUp className="w-4 h-4 text-violet-600" />
            </div>
            <div className="flex-1 min-w-0">
              <h2 className="text-sm font-bold">Overall Leaderboard</h2>
              <p className="text-[11px] text-muted-foreground">
                Best score per exam summed across all competitive exams
              </p>
            </div>
            <span className="text-xs font-semibold text-violet-700 bg-violet-100 px-2 py-0.5 rounded-full shrink-0">
              {overall.length} students
            </span>
          </div>
          <div className="flex-1">
            <LeaderboardTable rows={overall} mode="overall" loading={loadingAll} showCollege={showCollege} />
          </div>
          {!loadingAll && overall.length > 0 && (
            <div className="px-4 py-2 border-t bg-muted/10 flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <Users className="w-3 h-3" />
              {overall.length} students ranked across all competitive exams
            </div>
          )}
        </div>

        {/* ── CARD 2: Latest exam leaderboard ── */}
        <div className="border rounded-xl overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b bg-amber-50/60 flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-amber-100 flex items-center justify-center shrink-0">
              <Clock className="w-4 h-4 text-amber-600" />
            </div>
            <div className="flex-1 min-w-0">
              <h2 className="text-sm font-bold">Latest Exam Leaderboard</h2>
              <p className="text-[11px] text-amber-600 font-semibold truncate">
                {loadingLatest ? 'Loading…' : latestExam?.title || 'No exam published yet'}
              </p>
            </div>
            {!loadingLatest && latestRows.length > 0 && (
              <span className="text-xs font-semibold text-amber-700 bg-amber-100 px-2 py-0.5 rounded-full shrink-0">
                {latestRows.length} students
              </span>
            )}
          </div>
          <div className="flex-1">
            {!latestExam && !loadingLatest ? (
              <div className="py-14 text-center">
                <BookOpen className="w-10 h-10 text-amber-100 mx-auto mb-3" />
                <p className="text-muted-foreground text-sm font-medium">No exam published yet</p>
              </div>
            ) : (
              <LeaderboardTable rows={latestRows} mode="per-exam" loading={loadingLatest} showCollege={showCollege} />
            )}
          </div>
          {!loadingLatest && latestRows.length > 0 && (
            <div className="px-4 py-2 border-t bg-muted/10 flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <BookOpen className="w-3 h-3 text-amber-400" />
              Best attempt per student · Practice scores excluded
            </div>
          )}
        </div>
      </div>

      {/* ── Optional: Per-exam selector ── */}
      <div className="border rounded-xl overflow-hidden">
        <button
          onClick={() => {
            const next = !showPerExam;
            setShowPerExam(next);
            if (next && selExam) loadPerExam(selExam, selCollege);
          }}
          className="w-full px-5 py-3.5 flex items-center gap-3 text-sm font-semibold bg-muted/20 hover:bg-muted/40 transition-colors"
        >
          <BookOpen className="w-4 h-4 text-amber-500" />
          View Leaderboard for a Specific Exam
          <span className="ml-auto text-muted-foreground text-xs">{showPerExam ? '▲ Hide' : '▼ Show'}</span>
        </button>

        {showPerExam && (
          <>
            <div className="px-5 py-4 border-t flex items-center gap-3 flex-wrap bg-muted/10">
              <label className="text-sm font-semibold text-slate-600">Select Exam</label>
              <Select value={selExam} onValueChange={v => { setSelExam(v); loadPerExam(v, selCollege); }}>
                <SelectTrigger className="w-72 text-sm">
                  <SelectValue placeholder="Choose an exam…" />
                </SelectTrigger>
                <SelectContent>
                  {allExams.map((e: any) => (
                    <SelectItem key={e._id} value={e._id}>{e.title}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {loadingExam && <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />}
            </div>
            <LeaderboardTable rows={perExam} mode="per-exam" loading={loadingExam} showCollege={showCollege} />
          </>
        )}
      </div>

      {/* ── Footer ── */}
      <div className="flex items-center gap-2 text-xs text-muted-foreground px-1">
        <Swords className="w-3.5 h-3.5 text-violet-400 shrink-0" />
        Only <strong>competitive</strong> exam scores count. Practice mode is excluded from all rankings.
      </div>
    </div>
  );
}
