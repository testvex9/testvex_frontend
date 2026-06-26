import { useEffect, useState, useCallback, useRef } from 'react';
import { ranksAPI, attemptAPI } from '@/services/api';
import { useAuth } from '@/contexts/AuthContext';
import {
  Trophy, Loader2, Swords, Users, TrendingUp,
  Star, RefreshCw, BookOpen, Hash, Navigation, Clock,
} from 'lucide-react';
import {
  Select, SelectContent, SelectItem,
  SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { toast } from 'sonner';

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
    pct >= 40 ? 'bg-amber-50 text-amber-700 border-amber-200' :
                'bg-rose-50 text-rose-600 border-rose-200';
  return (
    <span className={`text-xs font-bold px-2 py-0.5 rounded-full border ${cls}`}>
      {pct.toFixed(1)}%
    </span>
  );
}

function Avatar({ name, rank, isSelf }: { name: string; rank: number; isSelf: boolean }) {
  const bg =
    isSelf     ? 'bg-violet-500 text-white ring-2 ring-violet-300 ring-offset-1' :
    rank === 1 ? 'bg-amber-400  text-white' :
    rank === 2 ? 'bg-slate-400  text-white' :
    rank === 3 ? 'bg-orange-400 text-white' :
                 'bg-slate-100  text-slate-500';
  return (
    <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-extrabold shrink-0 ${bg}`}>
      {name?.charAt(0)?.toUpperCase() || '?'}
    </div>
  );
}

// ── My-position strip ──────────────────────────────────────────────────────────
function MyStrip({ myRow, total, mode, onFind }: {
  myRow: any; total: number; mode: 'overall' | 'per-exam'; onFind: () => void;
}) {
  if (!myRow) return (
    <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-400 text-xs">
      <Star className="w-3.5 h-3.5 text-slate-300 shrink-0" />
      Complete a competitive exam to appear on this leaderboard.
    </div>
  );
  return (
    <div className="flex items-center gap-3 bg-violet-600 text-white rounded-lg px-3 py-2">
      <Star className="w-4 h-4 text-violet-200 shrink-0" />
      <div className="flex-1 min-w-0">
        <span className="font-extrabold text-sm">Your rank: #{myRow.rank}</span>
        <span className="text-violet-300 text-xs ml-2">of {total}</span>
      </div>
      {mode === 'overall'
        ? <span className="text-xs font-bold text-violet-100 shrink-0">{myRow.totalScore?.toFixed(0) ?? '—'} pts · {myRow.percentage?.toFixed(1)}%</span>
        : <span className="text-xs font-bold text-violet-100 shrink-0">{myRow.obtainedMarks ?? '—'}/{myRow.totalMarks ?? '—'} · {myRow.percentage?.toFixed(1)}%</span>
      }
      <button onClick={onFind}
        className="shrink-0 flex items-center gap-1 text-[11px] font-bold bg-white/20 hover:bg-white/30 px-2 py-1 rounded-md transition-colors">
        <Navigation className="w-3 h-3" />Find me
      </button>
    </div>
  );
}

// ── Leaderboard table ──────────────────────────────────────────────────────────
function LeaderboardTable({ rows, mode, loading, myId, myRowRef }: {
  rows: any[]; mode: 'overall' | 'per-exam'; loading: boolean;
  myId: string; myRowRef?: React.RefObject<HTMLTableRowElement>;
}) {
  if (loading) return (
    <div className="py-16 flex justify-center">
      <Loader2 className="w-5 h-5 animate-spin text-violet-300" />
    </div>
  );
  if (rows.length === 0) return (
    <div className="py-14 text-center">
      <Trophy className="w-10 h-10 text-violet-100 mx-auto mb-3" />
      <p className="text-slate-500 font-bold text-sm">No results yet</p>
      <p className="text-slate-400 text-xs mt-1">
        {mode === 'per-exam' ? 'No one has attempted this exam yet.' : 'Complete a competitive exam to appear here.'}
      </p>
    </div>
  );
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-violet-50 bg-slate-50/60">
            <th className="px-4 py-2.5 text-left text-[10px] font-black text-slate-400 uppercase tracking-wider w-14">Rank</th>
            <th className="px-4 py-2.5 text-left text-[10px] font-black text-slate-400 uppercase tracking-wider">Student</th>
            {mode === 'overall' ? (
              <>
                <th className="px-4 py-2.5 text-right text-[10px] font-black text-slate-400 uppercase tracking-wider hidden sm:table-cell">Exams</th>
                <th className="px-4 py-2.5 text-right text-[10px] font-black text-slate-400 uppercase tracking-wider">Score</th>
              </>
            ) : (
              <>
                <th className="px-4 py-2.5 text-center text-[10px] font-black text-slate-400 uppercase tracking-wider hidden sm:table-cell">✓ / ✗</th>
                <th className="px-4 py-2.5 text-right text-[10px] font-black text-slate-400 uppercase tracking-wider">Score</th>
              </>
            )}
            <th className="px-4 py-2.5 text-right text-[10px] font-black text-slate-400 uppercase tracking-wider">%</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r: any, idx: number) => {
            const isSelf = r.studentId === myId;
            const medal  = medalIcon(r.rank);
            const rowCls = isSelf
              ? 'bg-violet-50/80 border-l-4 border-l-violet-500'
              : idx % 2 === 0 ? 'bg-white' : 'bg-slate-50/30';
            return (
              <tr key={r.studentId + '-' + r.rank + '-' + mode}
                ref={isSelf && myRowRef ? myRowRef : undefined}
                className={`${rowCls} border-b border-slate-100/60 last:border-0 transition-colors hover:bg-violet-50/20`}>
                <td className="px-4 py-3">
                  <div className="flex justify-center">
                    {medal
                      ? <span className="text-xl leading-none">{medal}</span>
                      : <span className={`inline-flex items-center justify-center w-7 h-7 rounded-full text-xs font-extrabold ${isSelf ? 'bg-violet-500 text-white' : 'bg-slate-100 text-slate-600'}`}>{r.rank}</span>
                    }
                  </div>
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <Avatar name={r.studentName} rank={r.rank} isSelf={isSelf} />
                    <div className="min-w-0">
                      <p className={`font-bold text-sm truncate leading-snug ${isSelf ? 'text-violet-700' : 'text-slate-800'}`}>
                        {r.studentName}
                        {isSelf && <span className="ml-1.5 text-[9px] font-extrabold bg-violet-500 text-white px-1.5 py-0.5 rounded-full align-middle">YOU</span>}
                      </p>
                      <p className="text-[11px] text-slate-400 truncate">
                        {r.regNo}{r.course ? ` · ${r.course}` : ''}{r.branch ? ` ${r.branch}` : ''}
                      </p>
                    </div>
                  </div>
                </td>
                {mode === 'overall' ? (
                  <>
                    <td className="px-4 py-3 text-right hidden sm:table-cell">
                      <span className="text-[11px] font-semibold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full whitespace-nowrap">
                        <Hash className="w-2.5 h-2.5 inline mr-0.5" />{r.examCount}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <span className={`font-extrabold text-sm ${isSelf ? 'text-violet-700' : 'text-slate-800'}`}>{r.totalScore?.toFixed(0) ?? '—'}</span>
                      {r.totalMax > 0 && <span className="text-[11px] text-slate-400 font-normal">/{r.totalMax}</span>}
                    </td>
                  </>
                ) : (
                  <>
                    <td className="px-4 py-3 text-center hidden sm:table-cell">
                      <span className="text-[11px] font-bold text-emerald-600">{r.correctAnswers ?? '—'}</span>
                      <span className="text-[11px] text-slate-300 mx-0.5">/</span>
                      <span className="text-[11px] font-bold text-rose-500">{r.wrongAnswers ?? '—'}</span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <span className={`font-extrabold text-sm ${isSelf ? 'text-violet-700' : 'text-slate-800'}`}>{r.obtainedMarks ?? '—'}</span>
                      <span className="text-[11px] text-slate-400 font-normal">/{r.totalMarks ?? '—'}</span>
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

// ── Main ──────────────────────────────────────────────────────────────────────
export default function StudentRanks() {
  const { user } = useAuth();
  const myId = (user as any)?._id || (user as any)?.id || '';

  const [allExams,      setAllExams]      = useState<any[]>([]);
  const [selExam,       setSelExam]       = useState('');
  const [showPerExam,   setShowPerExam]   = useState(false);

  const [overall,       setOverall]       = useState<any[]>([]);
  const [loadingAll,    setLoadingAll]    = useState(true);

  const [latestExam,    setLatestExam]    = useState<{ _id: string; title: string } | null>(null);
  const [latestRows,    setLatestRows]    = useState<any[]>([]);
  const [loadingLatest, setLoadingLatest] = useState(false);

  const [perExam,       setPerExam]       = useState<any[]>([]);
  const [loadingExam,   setLoadingExam]   = useState(false);

  const myOverallRef = useRef<HTMLTableRowElement>(null);
  const myLatestRef  = useRef<HTMLTableRowElement>(null);

  // Load overall leaderboard — also get the competitive exam list from this response
  const loadOverall = useCallback(() => {
    setLoadingAll(true);
    ranksAPI.getOverall()
      .then(r => {
        setOverall(r.data?.data || []);
        // /ranks returns the correct exam list using $ne:'practice' query
        const examList = r.data?.exams || [];
        setAllExams(examList);
        if (examList.length) setSelExam(prev => prev || examList[0]._id);
      })
      .catch(err => toast.error('Failed to load rankings: ' + (err.response?.data?.message || err.message)))
      .finally(() => setLoadingAll(false));
  }, []);

  // Load latest exam leaderboard — detect from student's own attempts
  const loadLatest = useCallback(() => {
    if (!myId) return;
    setLoadingLatest(true);
    attemptAPI.getStudentResults(myId)
      .then(res => {
        const competitive = (res.data?.data || [])
          .filter((a: any) => a.status === 'completed' && (a.examId?.mode || 'competitive') === 'competitive')
          .sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        if (!competitive.length) { setLoadingLatest(false); return; }
        const latest = competitive[0];
        const examId = latest.examId?._id || latest.examId;
        setLatestExam({ _id: examId, title: latest.examId?.title || 'Recent Exam' });
        return ranksAPI.getByExam(examId);
      })
      .then(r => { if (r) setLatestRows(r.data?.data || []); })
      .catch(err => toast.error('Failed: ' + (err.response?.data?.message || err.message)))
      .finally(() => setLoadingLatest(false));
  }, [myId]);

  // Load per-exam for selector
  const loadPerExam = useCallback((examId: string) => {
    if (!examId) return;
    setLoadingExam(true);
    ranksAPI.getByExam(examId)
      .then(r => setPerExam(r.data?.data || []))
      .catch(err => toast.error('Failed: ' + (err.response?.data?.message || err.message)))
      .finally(() => setLoadingExam(false));
  }, []);

  useEffect(() => {
    loadOverall();
    loadLatest();
  }, []);

  const myOverallRow = overall.find(r => r.studentId === myId);
  const myLatestRow  = latestRows.find(r => r.studentId === myId);
  const myPerRow     = perExam.find(r => r.studentId === myId);

  return (
    <div className="space-y-6 animate-fade-in">

      {/* Header */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
            <Trophy className="w-6 h-6 text-amber-500" />Rank Table
          </h1>
          <p className="text-slate-400 text-sm mt-0.5">All students — competitive exams only. Practice scores are not counted.</p>
        </div>
        <button onClick={() => { loadOverall(); loadLatest(); }}
          className="flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-violet-600 transition-colors">
          <RefreshCw className="w-3.5 h-3.5" />Refresh
        </button>
      </div>

      {/* Two leaderboards */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">

        {/* ── OVERALL ── */}
        <div className="glass-card overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-violet-50 bg-violet-50/50">
            <div className="flex items-center gap-2 mb-3">
              <div className="w-8 h-8 rounded-lg bg-violet-100 flex items-center justify-center shrink-0">
                <TrendingUp className="w-4 h-4 text-violet-600" />
              </div>
              <div className="flex-1 min-w-0">
                <h2 className="text-sm font-extrabold text-slate-800">Overall Leaderboard</h2>
                <p className="text-[11px] text-slate-400">All competitive exams — best score per exam summed</p>
              </div>
              <span className="text-xs font-semibold text-violet-600 bg-violet-100 px-2 py-0.5 rounded-full shrink-0">
                {overall.length} students
              </span>
            </div>
            <MyStrip myRow={myOverallRow} total={overall.length} mode="overall"
              onFind={() => myOverallRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })} />
          </div>
          <div className="flex-1">
            <LeaderboardTable rows={overall} mode="overall" loading={loadingAll} myId={myId} myRowRef={myOverallRef} />
          </div>
          {!loadingAll && overall.length > 0 && (
            <div className="px-4 py-2 border-t border-violet-50 bg-slate-50/40 flex items-center gap-1.5 text-[11px] text-slate-400">
              <Users className="w-3 h-3 text-violet-300" />
              {overall.length} students · ranked by total score across all competitive exams
            </div>
          )}
        </div>

        {/* ── LATEST EXAM ── */}
        <div className="glass-card overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-amber-50 bg-amber-50/50">
            <div className="flex items-center gap-2 mb-3">
              <div className="w-8 h-8 rounded-lg bg-amber-100 flex items-center justify-center shrink-0">
                <Clock className="w-4 h-4 text-amber-600" />
              </div>
              <div className="flex-1 min-w-0">
                <h2 className="text-sm font-extrabold text-slate-800">My Latest Exam Leaderboard</h2>
                <p className="text-[11px] text-amber-600 font-semibold truncate">
                  {loadingLatest ? 'Detecting your latest exam…'
                    : latestExam?.title || 'No competitive exam attempted yet'}
                </p>
              </div>
              {!loadingLatest && latestRows.length > 0 && (
                <span className="text-xs font-semibold text-amber-700 bg-amber-100 px-2 py-0.5 rounded-full shrink-0">
                  {latestRows.length} students
                </span>
              )}
            </div>
            <MyStrip myRow={myLatestRow} total={latestRows.length} mode="per-exam"
              onFind={() => myLatestRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })} />
          </div>
          <div className="flex-1">
            {!latestExam && !loadingLatest ? (
              <div className="py-14 text-center">
                <BookOpen className="w-10 h-10 text-amber-100 mx-auto mb-3" />
                <p className="text-slate-500 font-bold text-sm">No exam attempted yet</p>
                <p className="text-slate-400 text-xs mt-1">Complete a competitive exam to see its leaderboard here.</p>
              </div>
            ) : (
              <LeaderboardTable rows={latestRows} mode="per-exam" loading={loadingLatest} myId={myId} myRowRef={myLatestRef} />
            )}
          </div>
          {!loadingLatest && latestRows.length > 0 && (
            <div className="px-4 py-2 border-t border-amber-50 bg-slate-50/40 flex items-center gap-1.5 text-[11px] text-slate-400">
              <BookOpen className="w-3 h-3 text-amber-300" />
              Best attempt per student · Practice scores excluded
            </div>
          )}
        </div>
      </div>

      {/* ── Specific exam selector ── */}
      <div className="glass-card overflow-hidden">
        <button
          onClick={() => { const next = !showPerExam; setShowPerExam(next); if (next && selExam) loadPerExam(selExam); }}
          className="w-full px-5 py-3.5 flex items-center gap-3 text-sm font-extrabold text-slate-700 hover:bg-violet-50/30 transition-colors"
        >
          <BookOpen className="w-4 h-4 text-amber-500" />
          View Leaderboard for a Specific Exam
          <span className="ml-auto text-slate-400 text-xs font-medium">{showPerExam ? '▲ Hide' : '▼ Show'}</span>
        </button>
        {showPerExam && (
          <>
            <div className="px-5 py-4 border-t border-violet-50 flex items-center gap-3 flex-wrap bg-violet-50/20">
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
            {myPerRow && (
              <div className="px-5 py-2 border-t border-violet-50 bg-violet-50/30">
                <MyStrip myRow={myPerRow} total={perExam.length} mode="per-exam" onFind={() => {}} />
              </div>
            )}
            <LeaderboardTable rows={perExam} mode="per-exam" loading={loadingExam} myId={myId} />
          </>
        )}
      </div>

      {/* Footer */}
      <div className="flex items-center gap-2 text-xs text-slate-400 px-1">
        <Swords className="w-3.5 h-3.5 text-violet-400 shrink-0" />
        Only <strong className="text-slate-500">competitive</strong> exam scores count toward ranks.
        Practice mode attempts are excluded from all leaderboards.
      </div>
    </div>
  );
}
