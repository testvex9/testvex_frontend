import { useEffect, useState, useCallback } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { ranksAPI } from '@/services/api';
import {
  Trophy, Loader2, TrendingUp, Users,
  BookOpen, Hash, RefreshCw, Swords, Clock,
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


// ── helpers ────────────────────────────────────────────────────────────────────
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

// ── Leaderboard table component ────────────────────────────────────────────────
function LeaderboardTable({
  rows, mode, loading,
}: { rows: any[]; mode: 'overall' | 'per-exam'; loading: boolean }) {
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
            return (
              <tr key={r.studentId + '-' + r.rank + '-' + mode}
                className={`border-b border-muted/40 last:border-0 transition-colors hover:bg-muted/10 ${idx % 2 !== 0 ? 'bg-muted/5' : ''}`}>
                <td className="px-4 py-3">
                  <div className="flex justify-center">
                    {medal
                      ? <span className="text-xl leading-none">{medal}</span>
                      : <span className="inline-flex items-center justify-center w-7 h-7 rounded-full text-xs font-bold bg-muted text-muted-foreground">{r.rank}</span>
                    }
                  </div>
                </td>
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
                {mode === 'overall' ? (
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
                ) : (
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
export default function CollegeRanks() {
  const { user } = useAuth();
  // collegeId may be string or object — extract safely
  const rawCollegeId = (user as any)?.collegeId;
  const collegeId: string | undefined =
    typeof rawCollegeId === 'object' && rawCollegeId !== null
      ? rawCollegeId._id || rawCollegeId.id
      : rawCollegeId;

  const [allExams,      setAllExams]      = useState<any[]>([]);
  const [selExam,       setSelExam]       = useState('');

  const [overall,       setOverall]       = useState<any[]>([]);
  const [loadingAll,    setLoadingAll]    = useState(true);

  const [latestExam,    setLatestExam]    = useState<{ _id: string; title: string } | null>(null);
  const [latestRows,    setLatestRows]    = useState<any[]>([]);
  const [loadingLatest, setLoadingLatest] = useState(false);

  const [perExam,       setPerExam]       = useState<any[]>([]);
  const [loadingExam,   setLoadingExam]   = useState(false);
  const [showPerExam,   setShowPerExam]   = useState(false);

  const param = useCallback(() =>
    collegeId ? { collegeId } : undefined, [collegeId]);

  // Load overall
  const loadOverall = useCallback(() => {
    setLoadingAll(true);
    ranksAPI.getOverall(param())
      .then(r => {
        setOverall(r.data?.data || []);
        // Use the exams list returned by /ranks — it uses the correct $ne:'practice' query
        const examList = r.data?.exams || [];
        setAllExams(examList);
        if (examList.length) {
          setSelExam(prev => prev || examList[0]._id);
          loadLatest(examList);
        }
      })
      .catch(err => toast.error('Failed: ' + (err.response?.data?.message || err.message)))
      .finally(() => setLoadingAll(false));
  }, [collegeId]);

  // Load latest exam leaderboard
  const loadLatest = useCallback((examList: any[]) => {
    if (!examList.length) return;
    const latest = examList[0];
    setLatestExam({ _id: latest._id, title: latest.title });
    setLoadingLatest(true);
    ranksAPI.getByExam(latest._id, param())
      .then(r => setLatestRows(r.data?.data || []))
      .catch(err => toast.error('Failed: ' + (err.response?.data?.message || err.message)))
      .finally(() => setLoadingLatest(false));
  }, [collegeId]);

  // Load per-exam for selector
  const loadPerExam = useCallback((examId: string) => {
    if (!examId) return;
    setLoadingExam(true);
    ranksAPI.getByExam(examId, param())
      .then(r => setPerExam(r.data?.data || []))
      .catch(err => toast.error('Failed: ' + (err.response?.data?.message || err.message)))
      .finally(() => setLoadingExam(false));
  }, [collegeId]);

  // Initial load — exams list comes from the ranks response
  useEffect(() => {
    loadOverall();
  }, []);

  const refresh = () => {
    loadOverall();
    if (allExams.length) loadLatest(allExams);
    if (showPerExam && selExam) loadPerExam(selExam);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold flex items-center gap-2">
            <Trophy className="w-5 h-5 text-amber-500" />Rank Table
          </h1>
          <p className="text-muted-foreground text-sm mt-0.5">
            Your college students — competitive exams only
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={refresh} className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-primary transition-colors">
            <RefreshCw className="w-3.5 h-3.5" />Refresh
          </button>
          <button
            onClick={() => {
              const data = tab === 'overall' ? overall : (latestRows.length ? latestRows : []);
              if (!data.length) return;
              const isOverall = tab === 'overall';
              const rows = [
                isOverall
                  ? ['Rank','Student','Reg No','Course','Branch','Exams','Total Score','Max Score','%']
                  : ['Rank','Student','Reg No','Course','Branch','Score','Total Marks','Correct','Wrong','%'],
                ...data.map(r => isOverall
                  ? [r.rank, r.studentName, r.regNo, r.course, r.branch, r.examCount, r.totalScore?.toFixed(0), r.totalMax, r.percentage?.toFixed(1)]
                  : [r.rank, r.studentName, r.regNo, r.course, r.branch, r.obtainedMarks, r.totalMarks, r.correctAnswers, r.wrongAnswers, r.percentage?.toFixed(1)]
                ),
              ];
              downloadCSV(rows, `rank_table_${tab}_${new Date().toISOString().slice(0,10)}.csv`);
            }}
            className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-primary transition-colors"
          >
            <Download className="w-3.5 h-3.5" />Download
          </button>
        </div>
      </div>

      {/* Two leaderboards */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">

        {/* Overall */}
        <div className="border rounded-xl overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b bg-violet-50/60 flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-violet-100 flex items-center justify-center shrink-0">
              <TrendingUp className="w-4 h-4 text-violet-600" />
            </div>
            <div className="flex-1 min-w-0">
              <h2 className="text-sm font-bold">Overall Leaderboard</h2>
              <p className="text-[11px] text-muted-foreground">All competitive exams — best score per exam summed</p>
            </div>
            <span className="text-xs font-semibold text-violet-700 bg-violet-100 px-2 py-0.5 rounded-full shrink-0">
              {overall.length} students
            </span>
          </div>
          <div className="flex-1">
            <LeaderboardTable rows={overall} mode="overall" loading={loadingAll} />
          </div>
          {!loadingAll && overall.length > 0 && (
            <div className="px-4 py-2 border-t bg-muted/10 flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <Users className="w-3 h-3" />{overall.length} students ranked
            </div>
          )}
        </div>

        {/* Latest exam */}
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
              <LeaderboardTable rows={latestRows} mode="per-exam" loading={loadingLatest} />
            )}
          </div>
          {!loadingLatest && latestRows.length > 0 && (
            <div className="px-4 py-2 border-t bg-muted/10 flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <BookOpen className="w-3 h-3 text-amber-400" />Best attempt per student · Practice excluded
            </div>
          )}
        </div>
      </div>

      {/* Optional per-exam selector */}
      <div className="border rounded-xl overflow-hidden">
        <button
          onClick={() => {
            const next = !showPerExam;
            setShowPerExam(next);
            if (next && selExam) loadPerExam(selExam);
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
              <Select value={selExam} onValueChange={v => { setSelExam(v); loadPerExam(v); }}>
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
            <LeaderboardTable rows={perExam} mode="per-exam" loading={loadingExam} />
          </>
        )}
      </div>

      <div className="flex items-center gap-2 text-xs text-muted-foreground px-1">
        <Swords className="w-3.5 h-3.5 text-violet-400 shrink-0" />
        Only <strong>competitive</strong> exam scores count. Practice mode is excluded from all rankings.
      </div>
    </div>
  );
}
