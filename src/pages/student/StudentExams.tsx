import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { examAPI, attemptAPI } from '@/services/api';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import {
  Clock, FileQuestion, ChevronRight, Play, Loader2,
  BookOpen, ArrowLeft, Hash, Zap, RotateCcw, Lock,
  Swords, FlaskConical, Infinity,
} from 'lucide-react';
import { toast } from 'sonner';

export default function StudentExams() {
  const navigate = useNavigate();
  const { user }  = useAuth();

  const [exams, setExams]               = useState<any[]>([]);
  const [selectedExam, setSelectedExam] = useState<any | null>(null);
  const [loading, setLoading]           = useState(true);
  const [activeMode, setActiveMode]     = useState<'competitive' | 'practice'>('competitive');

  // Map of examId → completed attempt count (for the current student)
  const [attemptCounts, setAttemptCounts] = useState<Record<string, number>>({});
  const [countsLoading, setCountsLoading] = useState(false);

  // ── Load published exams ──────────────────────────────────────────────────
  useEffect(() => {
    examAPI.getPublished()
      .then(res => setExams(res.data?.data || []))
      .catch(err => toast.error('Failed to load exams: ' + (err.response?.data?.message || err.message)))
      .finally(() => setLoading(false));
  }, []);

  // ── Load attempt counts for each exam ────────────────────────────────────
  useEffect(() => {
    if (!exams.length) return;
    setCountsLoading(true);
    Promise.allSettled(
      exams.map(e =>
        attemptAPI.getAttemptCount(e._id)
          .then(res => ({ examId: e._id, count: res.data?.data?.count ?? 0 }))
          .catch(() => ({ examId: e._id, count: 0 }))
      )
    ).then(results => {
      const map: Record<string, number> = {};
      results.forEach(r => {
        if (r.status === 'fulfilled') map[r.value.examId] = r.value.count;
      });
      setAttemptCounts(map);
    }).finally(() => setCountsLoading(false));
  }, [exams]);

  // ── Section access filter ─────────────────────────────────────────────────
  const canAccessSection = (sec: any): boolean => {
    if (sec.isAccessible === false) return false;
    const u = user as any;
    const stuCourse  = u?.course  || '';
    const stuBranch  = u?.branch  || '';
    const stuCollege = u?.collegeId?._id || u?.collegeId || '';
    if (sec.allowedCourses?.length > 0 && stuCourse && !sec.allowedCourses.includes(stuCourse)) return false;
    if (sec.allowedBranches?.length > 0 && stuBranch && !sec.allowedBranches.includes(stuBranch)) return false;
    if (sec.allowedColleges?.length > 0 && stuCollege) {
      const ids = sec.allowedColleges.map((c: any) => c._id || c);
      if (!ids.includes(stuCollege)) return false;
    }
    return true;
  };

  // ── Compute whether student can still attempt an exam ────────────────────
  const getExamMaxAttempts = (exam: any): number => {
    const secs = exam.sections || [];
    const nonZero = secs.map((s: any) => s.maxAttempts || 0).filter((v: number) => v > 0);
    return nonZero.length ? Math.min(...nonZero) : 0;
  };

  const canStartExam = (exam: any): boolean => {
    // Practice mode: always unlimited
    if ((exam.mode || 'competitive') === 'practice') return true;
    const maxAttempts = getExamMaxAttempts(exam);
    if (maxAttempts === 0) return true;
    return (attemptCounts[exam._id] ?? 0) < maxAttempts;
  };

  const competitiveExams = exams.filter(e => (e.mode || 'competitive') === 'competitive');
  const practiceExams    = exams.filter(e => (e.mode || 'competitive') === 'practice');
  const displayedExams   = activeMode === 'competitive' ? competitiveExams : practiceExams;

  // ────────────────────────────────────────────────────────────────────────
  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <div className="flex flex-col items-center gap-3">
        <Loader2 className="w-8 h-8 animate-spin text-violet-400" />
        <p className="text-sm text-slate-400">Loading exams...</p>
      </div>
    </div>
  );

  // ── Exam list ─────────────────────────────────────────────────────────────
  if (!selectedExam) {
    return (
      <div className="space-y-6 animate-fade-in">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Exams</h1>
            <p className="text-slate-400 text-sm mt-0.5">{displayedExams.length} exam{displayedExams.length !== 1 ? 's' : ''} available</p>
          </div>
          <div className="flex items-center gap-2 bg-violet-50 border border-violet-100 px-3.5 py-2 rounded-xl">
            <Zap className="w-4 h-4 text-violet-500" />
            <span className="text-sm font-bold text-violet-600">{displayedExams.length} Active</span>
          </div>
        </div>

        {/* Mode toggle tabs */}
        <div className="flex gap-1 p-1 bg-muted/50 rounded-xl w-full sm:w-fit border">
          <button
            onClick={() => setActiveMode('competitive')}
            className={`flex items-center gap-2 flex-1 sm:flex-none px-4 py-2.5 rounded-lg text-sm font-semibold transition-all ${activeMode === 'competitive' ? 'bg-white shadow-sm text-violet-700 border border-violet-200' : 'text-muted-foreground hover:text-foreground'}`}
          >
            <Swords className="w-4 h-4" />
            Competitive
            <span className={`text-xs px-1.5 py-0.5 rounded-full ${activeMode === 'competitive' ? 'bg-violet-100 text-violet-700' : 'bg-muted text-muted-foreground'}`}>
              {competitiveExams.length}
            </span>
          </button>
          <button
            onClick={() => setActiveMode('practice')}
            className={`flex items-center gap-2 flex-1 sm:flex-none px-4 py-2.5 rounded-lg text-sm font-semibold transition-all ${activeMode === 'practice' ? 'bg-white shadow-sm text-emerald-700 border border-emerald-200' : 'text-muted-foreground hover:text-foreground'}`}
          >
            <FlaskConical className="w-4 h-4" />
            Practice
            <span className={`text-xs px-1.5 py-0.5 rounded-full ${activeMode === 'practice' ? 'bg-emerald-100 text-emerald-700' : 'bg-muted text-muted-foreground'}`}>
              {practiceExams.length}
            </span>
          </button>
        </div>

        {/* Mode description */}
        <div className={`flex items-center gap-2.5 rounded-xl px-4 py-2.5 text-sm border ${activeMode === 'competitive' ? 'bg-violet-50 border-violet-200 text-violet-800' : 'bg-emerald-50 border-emerald-200 text-emerald-800'}`}>
          {activeMode === 'competitive'
            ? <><Swords className="w-4 h-4 shrink-0 text-violet-500" /><span><strong>Competitive:</strong> Your scores count toward the rank table. Attempt limits apply.</span></>
            : <><FlaskConical className="w-4 h-4 shrink-0 text-emerald-500" /><span><strong>Practice:</strong> Attempt as many times as you want. Scores are <strong>not</strong> counted in rankings — just for learning!</span></>
          }
        </div>

        {displayedExams.length === 0 ? (
          <div className="glass-card p-16 text-center">
            <div className="w-20 h-20 rounded-3xl bg-violet-50 border border-violet-100 flex items-center justify-center mx-auto mb-4">
              {activeMode === 'competitive'
                ? <Swords className="w-10 h-10 text-violet-300" />
                : <FlaskConical className="w-10 h-10 text-emerald-300" />
              }
            </div>
            <h3 className="font-bold text-slate-600 mb-1">No {activeMode} exams available yet</h3>
            <p className="text-slate-400 text-sm">Your teacher will publish {activeMode} exams soon.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 xs:grid-cols-2 xl:grid-cols-3 gap-5">
            {displayedExams.map((exam, idx) => {
              const isPractice   = (exam.mode || 'competitive') === 'practice';
              const maxAttempts  = isPractice ? 0 : getExamMaxAttempts(exam);
              const usedAttempts = attemptCounts[exam._id] ?? 0;
              const allowed      = canStartExam(exam);
              return (
                <div
                  key={exam._id}
                  onClick={() => allowed && setSelectedExam(exam)}
                  className={`glass-card card-accent-bottom group p-6 flex flex-col gap-4 animate-fade-up ${allowed ? 'cursor-pointer hover:border-violet-200' : 'opacity-75 cursor-not-allowed'}`}
                  style={{ animationDelay: `${idx * 0.07}s`, opacity: 0, animationFillMode: 'forwards' }}
                >
                  <div className="flex items-start justify-between">
                    <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shadow-md shrink-0 transition-transform duration-200 ${
                      !allowed ? 'bg-slate-200' : isPractice
                        ? 'bg-gradient-to-br from-emerald-500 to-teal-500 shadow-emerald-100 group-hover:scale-110'
                        : 'bg-gradient-to-br from-violet-500 to-indigo-500 shadow-violet-100 group-hover:scale-110'
                    }`}>
                      {!allowed
                        ? <Lock className="w-5 h-5 text-slate-400" />
                        : isPractice
                          ? <FlaskConical className="w-5 h-5 text-white" />
                          : <Swords className="w-5 h-5 text-white" />
                      }
                    </div>
                    <span className={`text-xs font-bold px-2.5 py-1 rounded-full border ${
                      isPractice
                        ? 'bg-emerald-50 text-emerald-600 border-emerald-100'
                        : 'bg-violet-50 text-violet-600 border-violet-100'
                    }`}>
                      {exam.sections?.length || 0} Tests
                    </span>
                  </div>
                  <div>
                    <h3 className={`font-bold mb-1 ${allowed ? (isPractice ? 'text-slate-800 group-hover:text-emerald-600' : 'text-slate-800 group-hover:text-violet-600') : 'text-slate-500'} transition-colors`}>
                      {exam.title}
                    </h3>
                    {exam.description && <p className="text-slate-400 text-xs line-clamp-2">{exam.description}</p>}
                  </div>

                  {/* Practice: unlimited badge */}
                  {isPractice && (
                    <div className="flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1.5 rounded-lg w-fit bg-emerald-50 border border-emerald-200 text-emerald-700">
                      <Infinity className="w-3.5 h-3.5" />Unlimited attempts
                    </div>
                  )}

                  {/* Competitive: attempt usage badge */}
                  {!isPractice && maxAttempts > 0 && (
                    <div className={`flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1.5 rounded-lg w-fit ${allowed ? 'bg-amber-50 border border-amber-200 text-amber-700' : 'bg-red-50 border border-red-200 text-red-600'}`}>
                      <RotateCcw className="w-3.5 h-3.5" />
                      {allowed
                        ? `${usedAttempts} / ${maxAttempts} attempts used`
                        : `Max ${maxAttempts} attempt${maxAttempts > 1 ? 's' : ''} reached`
                      }
                    </div>
                  )}

                  <div className="flex items-center justify-between pt-3 border-t border-violet-50 mt-auto">
                    <span className="text-xs text-slate-400">{exam.sections?.length || 0} section{(exam.sections?.length || 0) !== 1 ? 's' : ''}</span>
                    {allowed
                      ? <div className={`flex items-center gap-1 text-xs font-semibold ${isPractice ? 'text-emerald-500' : 'text-violet-500'} group-hover:gap-2 transition-all`}>
                          View Tests <ChevronRight className="w-3.5 h-3.5" />
                        </div>
                      : <span className="text-xs text-red-400 font-semibold flex items-center gap-1"><Lock className="w-3 h-3" />Locked</span>
                    }
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // ── Section list ──────────────────────────────────────────────────────────
  const isPracticeExam   = (selectedExam.mode || 'competitive') === 'practice';
  const maxAttempts      = isPracticeExam ? 0 : getExamMaxAttempts(selectedExam);
  const usedAttempts     = attemptCounts[selectedExam._id] ?? 0;

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center gap-3">
        <button
          onClick={() => setSelectedExam(null)}
          className="w-10 h-10 rounded-xl bg-white border border-violet-100 flex items-center justify-center text-slate-400 hover:bg-violet-50 hover:border-violet-200 hover:text-violet-600 transition-all shadow-sm"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{selectedExam.title}</h1>
          <p className="text-slate-400 text-sm">{selectedExam.sections?.length || 0} section{(selectedExam.sections?.length || 0) !== 1 ? 's' : ''}</p>
        </div>
        {/* Mode badge */}
        <div className={`ml-auto flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-xl border ${
          isPracticeExam
            ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
            : 'bg-violet-50 border-violet-200 text-violet-700'
        }`}>
          {isPracticeExam
            ? <><FlaskConical className="w-3.5 h-3.5" />Practice</>
            : <><Swords className="w-3.5 h-3.5" />Competitive</>
          }
        </div>
        {!isPracticeExam && maxAttempts > 0 && (
          <div className={`flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-xl ${usedAttempts < maxAttempts ? 'bg-amber-50 border border-amber-200 text-amber-700' : 'bg-red-50 border border-red-200 text-red-600'}`}>
            <RotateCcw className="w-3.5 h-3.5" />
            {usedAttempts} / {maxAttempts} attempts used
          </div>
        )}
        {isPracticeExam && (
          <div className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700">
            <Infinity className="w-3.5 h-3.5" />Unlimited
          </div>
        )}
      </div>

      {/* Practice notice */}
      {isPracticeExam && (
        <div className="flex items-center gap-2.5 bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3 text-sm text-emerald-800">
          <FlaskConical className="w-4 h-4 shrink-0 text-emerald-500" />
          <span>This is a <strong>Practice exam</strong> — attempt as many times as you like. Your scores will <strong>not</strong> be counted in the rank table.</span>
        </div>
      )}

      {(() => {
        const visibleSections = (selectedExam.sections || []).filter(canAccessSection);
        if (!visibleSections.length) return (
          <div className="glass-card p-12 text-center">
            <FileQuestion className="w-10 h-10 text-violet-200 mx-auto mb-3" />
            <p className="text-slate-400 font-medium">No sections available for your course/branch.</p>
          </div>
        );

        return (
          <div className="grid grid-cols-1 xs:grid-cols-2 gap-3 sm:gap-4">
            {visibleSections.map((sec: any, i: number) => {
              const qCount   = sec.questionsToAttempt > 0 ? sec.questionsToAttempt : (sec.questions?.length || 0);
              const secMax   = isPracticeExam ? 0 : (sec.maxAttempts || 0);
              const canStart = secMax === 0 || usedAttempts < secMax;

              return (
                <div
                  key={sec._id}
                  className="glass-card p-6 flex flex-col gap-4 hover:border-violet-200 animate-fade-up"
                  style={{ animationDelay: `${i * 0.08}s`, opacity: 0, animationFillMode: 'forwards' }}
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <h3 className="font-bold text-slate-800 mb-1">{sec.name}</h3>
                      {sec.questionsToAttempt > 0 && sec.questions?.length > 0 && (
                        <p className="text-xs text-slate-400">
                          {sec.questionsToAttempt} of {sec.questions.length} questions will be shown
                        </p>
                      )}
                    </div>
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      canStart
                        ? isPracticeExam ? 'bg-emerald-50 border border-emerald-100' : 'bg-violet-50 border border-violet-100'
                        : 'bg-red-50 border border-red-100'
                    }`}>
                      {canStart
                        ? isPracticeExam
                          ? <FlaskConical className="w-4 h-4 text-emerald-500" />
                          : <Play className="w-4 h-4 text-violet-500" />
                        : <Lock className="w-4 h-4 text-red-400" />
                      }
                    </div>
                  </div>

                  {/* Stats row */}
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { icon: Clock,        val: `${sec.duration}m`, label: 'Duration'  },
                      { icon: Hash,         val: qCount,             label: 'Questions' },
                      { icon: FileQuestion, val: sec.totalMarks || 0, label: 'Marks'   },
                    ].map(s => (
                      <div key={s.label} className={`border rounded-xl p-2.5 text-center ${isPracticeExam ? 'bg-emerald-50/60 border-emerald-100/60' : 'bg-violet-50/60 border-violet-100/60'}`}>
                        <s.icon className={`w-4 h-4 mx-auto mb-1 ${isPracticeExam ? 'text-emerald-400' : 'text-violet-400'}`} />
                        <div className="text-sm font-bold text-slate-700">{s.val}</div>
                        <div className="text-[10px] text-slate-400">{s.label}</div>
                      </div>
                    ))}
                  </div>

                  {/* Practice: unlimited */}
                  {isPracticeExam && (
                    <div className="flex items-center gap-1.5 text-xs font-medium px-2.5 py-1.5 rounded-lg w-fit bg-emerald-50 border border-emerald-200 text-emerald-700">
                      <Infinity className="w-3 h-3" />Unlimited attempts
                    </div>
                  )}

                  {/* Competitive: attempt limit badge */}
                  {!isPracticeExam && secMax > 0 && (
                    <div className={`flex items-center gap-1.5 text-xs font-medium px-2.5 py-1.5 rounded-lg w-fit ${canStart ? 'bg-amber-50 border border-amber-200 text-amber-700' : 'bg-red-50 border border-red-200 text-red-600'}`}>
                      <RotateCcw className="w-3 h-3" />
                      {canStart
                        ? `${usedAttempts}/${secMax} attempts used`
                        : `Limit reached (${secMax} attempt${secMax > 1 ? 's' : ''})`
                      }
                    </div>
                  )}

                  {canStart ? (
                    <Button
                      onClick={() => navigate(`/test/${selectedExam._id}/${sec._id}`)}
                      className={`w-full h-11 rounded-xl text-white font-semibold border-0 shadow-md gap-2 hover:-translate-y-0.5 transition-all duration-200 ${
                        isPracticeExam
                          ? 'bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 shadow-emerald-100'
                          : 'bg-gradient-to-r from-violet-500 to-indigo-500 hover:from-violet-600 hover:to-indigo-600 shadow-violet-100'
                      }`}
                    >
                      {isPracticeExam
                        ? <><FlaskConical className="w-4 h-4" />Practice Now</>
                        : <><Play className="w-4 h-4" />Start Test</>
                      }
                    </Button>
                  ) : (
                    <Button disabled className="w-full h-11 rounded-xl gap-2 bg-slate-100 text-slate-400 cursor-not-allowed">
                      <Lock className="w-4 h-4" />Attempts Exhausted
                    </Button>
                  )}
                </div>
              );
            })}
          </div>
        );
      })()}
    </div>
  );
}
