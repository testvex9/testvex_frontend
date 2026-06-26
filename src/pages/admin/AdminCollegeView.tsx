/**
 * AdminCollegeView — admin sees every college and can drill into any college
 * to view/edit/delete that college's exams, students, PDFs, PPTs and magazines.
 * All API calls use the same routes as the college dashboard but with admin auth
 * (backend allows admin for all these routes).
 */
import { useState, useEffect, useRef } from 'react';
import {
  examAPI, questionAPI, userAPI, materialAPI,
  magazineAPI,
} from '@/services/api';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Switch } from '@/components/ui/switch';
import { toast } from 'sonner';
import {
  Building2, Users, BookOpen, FileText, Presentation, BookMarked,
  ChevronRight, Search, Loader2, Trash2, Pencil,
  Globe, GlobeLock, Plus, ArrowLeft, FileQuestion, Clock, Hash,
  Layers, ShieldCheck, ShieldOff, Eye, Upload, AlertCircle,
  CheckCircle2, RotateCcw, ImageIcon, Images, FolderOpen,
  GraduationCap, X,
} from 'lucide-react';

/* ─────────────────────────────────────────────────────────────────────────── */
/*  Types                                                                       */
/* ─────────────────────────────────────────────────────────────────────────── */
interface College { _id: string; name: string; regNo?: string; city?: string; state?: string; isAccessGranted: boolean; createdAt: string; }
interface Exam    { _id: string; title: string; description: string; sections: any[]; totalQuestions: number; totalMarks: number; isPublished: boolean; collegeId?: string; }
interface Student { _id: string; name: string; regNo?: string; course?: string; branch?: string; isActive: boolean; }
interface Material{ _id: string; title: string; originalName: string; size: string; category: string; type: string; createdAt: string; }
interface Magazine { _id: string; title: string; edition: string; category: string; size: string; isActive: boolean; description: string; createdAt: string; }

/* ─────────────────────────────────────────────────────────────────────────── */
/*  Main Component                                                              */
/* ─────────────────────────────────────────────────────────────────────────── */
export default function AdminCollegeView() {
  const [colleges, setColleges]           = useState<College[]>([]);
  const [loading, setLoading]             = useState(true);
  const [search, setSearch]               = useState('');
  const [selectedCollege, setSelectedCollege] = useState<College | null>(null);
  const [activeTab, setActiveTab]         = useState('exams');

  useEffect(() => { loadColleges(); }, []);

  async function loadColleges() {
    setLoading(true);
    try {
      const res = await userAPI.getAllColleges();
      setColleges(res.data.data || []);
    } catch { toast.error('Failed to load colleges'); }
    finally { setLoading(false); }
  }

  const filtered = colleges.filter(c =>
    c.name.toLowerCase().includes(search.toLowerCase()) ||
    c.city?.toLowerCase().includes(search.toLowerCase()) ||
    c.state?.toLowerCase().includes(search.toLowerCase())
  );

  /* ── College picker ── */
  if (!selectedCollege) {
    return (
      <div className="space-y-5 animate-fade-in">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight">College Management</h1>
          <p className="text-muted-foreground text-xs sm:text-sm mt-0.5">Select a college to view and manage its content</p>
        </div>

        <div className="relative max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder="Search colleges…" value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
        </div>

        {loading ? (
          <div className="flex items-center justify-center h-48 gap-3">
            <Loader2 className="w-6 h-6 animate-spin text-primary" />
            <span className="text-muted-foreground">Loading colleges…</span>
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
            <Building2 className="w-12 h-12 opacity-30 mb-3" />
            <p className="font-medium">No colleges found</p>
            <p className="text-sm mt-1">Add colleges in User Management first</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
            {filtered.map(college => (
              <Card key={college._id} className="exam-card exam-card-draft cursor-pointer hover:shadow-md transition-all"
                onClick={() => { setSelectedCollege(college); setActiveTab('exams'); }}>
                <CardContent className="p-4 sm:p-5">
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div className="w-10 h-10 rounded-xl bg-sky-100 flex items-center justify-center shrink-0">
                      <Building2 className="w-5 h-5 text-sky-600" />
                    </div>
                    <Badge variant={college.isAccessGranted ? 'default' : 'secondary'}
                      className={college.isAccessGranted ? 'bg-emerald-100 text-emerald-700 text-xs' : 'text-xs'}>
                      {college.isAccessGranted ? 'Access Granted' : 'Access Denied'}
                    </Badge>
                  </div>
                  <h3 className="font-bold text-sm sm:text-base truncate">{college.name}</h3>
                  {(college.city || college.state) && (
                    <p className="text-xs text-muted-foreground mt-1">{[college.city, college.state].filter(Boolean).join(', ')}</p>
                  )}
                  <div className="mt-3 flex items-center justify-end text-xs text-muted-foreground gap-1">
                    View Content <ChevronRight className="w-3 h-3" />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    );
  }

  /* ── College detail view ── */
  return (
    <div className="space-y-5 animate-fade-in">
      {/* Header */}
      <div className="flex items-center gap-3 flex-wrap">
        <Button variant="outline" size="sm" onClick={() => setSelectedCollege(null)} className="gap-1.5 text-xs sm:text-sm">
          <ArrowLeft className="w-4 h-4" />Back
        </Button>
        <div className="flex items-center gap-3 flex-1 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-sky-100 flex items-center justify-center shrink-0">
            <Building2 className="w-5 h-5 text-sky-600" />
          </div>
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-bold truncate">{selectedCollege.name}</h1>
            {(selectedCollege.city || selectedCollege.state) && (
              <p className="text-xs text-muted-foreground">{[selectedCollege.city, selectedCollege.state].filter(Boolean).join(', ')}</p>
            )}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <div className="overflow-x-auto pb-1">
          <TabsList className="flex w-max gap-1 min-w-full sm:min-w-0">
            <TabsTrigger value="exams"     className="gap-1.5 text-xs sm:text-sm whitespace-nowrap"><BookOpen className="w-3.5 h-3.5" />Exams</TabsTrigger>
            <TabsTrigger value="students"  className="gap-1.5 text-xs sm:text-sm whitespace-nowrap"><Users className="w-3.5 h-3.5" />Students</TabsTrigger>
            <TabsTrigger value="pdfs"      className="gap-1.5 text-xs sm:text-sm whitespace-nowrap"><FileText className="w-3.5 h-3.5" />PDFs</TabsTrigger>
            <TabsTrigger value="ppts"      className="gap-1.5 text-xs sm:text-sm whitespace-nowrap"><Presentation className="w-3.5 h-3.5" />PPTs</TabsTrigger>
            <TabsTrigger value="magazines" className="gap-1.5 text-xs sm:text-sm whitespace-nowrap"><BookMarked className="w-3.5 h-3.5" />Magazines</TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="exams"     className="mt-4"><CollegeExamsTab     college={selectedCollege} /></TabsContent>
        <TabsContent value="students"  className="mt-4"><CollegeStudentsTab  college={selectedCollege} /></TabsContent>
        <TabsContent value="pdfs"      className="mt-4"><CollegeMaterialsTab college={selectedCollege} type="pdf" /></TabsContent>
        <TabsContent value="ppts"      className="mt-4"><CollegeMaterialsTab college={selectedCollege} type="ppt" /></TabsContent>
        <TabsContent value="magazines" className="mt-4"><CollegeMagazinesTab college={selectedCollege} /></TabsContent>
      </Tabs>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────────────────── */
/*  Exams Tab                                                                   */
/* ─────────────────────────────────────────────────────────────────────────── */
function CollegeExamsTab({ college }: { college: College }) {
  const [exams, setExams]                   = useState<Exam[]>([]);
  const [loading, setLoading]               = useState(true);
  const [selectedExam, setSelectedExam]     = useState<Exam | null>(null);
  const [selectedSection, setSelectedSection] = useState<any | null>(null);
  const [questions, setQuestions]           = useState<any[]>([]);
  const [editExam, setEditExam]             = useState<Exam | null>(null);
  const [saving, setSaving]                 = useState(false);

  useEffect(() => { load(); }, [college._id]);

  async function load() {
    setLoading(true);
    try {
      // Admin sees all exams; filter client-side by collegeId
      const res = await examAPI.getAll();
      const all: Exam[] = res.data.data || [];
      setExams(all.filter(e => e.collegeId === college._id || (e as any).collegeId?._id === college._id));
    } catch { toast.error('Failed to load exams'); }
    finally { setLoading(false); }
  }

  async function togglePublish(exam: Exam, e: React.MouseEvent) {
    e.stopPropagation();
    try {
      const res = exam.isPublished ? await examAPI.unpublish(exam._id) : await examAPI.publish(exam._id);
      const updated = res.data.data;
      setExams(p => p.map(ex => ex._id === updated._id ? updated : ex));
      if (selectedExam?._id === updated._id) setSelectedExam(updated);
      toast.success(updated.isPublished ? 'Published ✓' : 'Unpublished ✓');
    } catch (err: any) { toast.error(err.response?.data?.message || 'Failed'); }
  }

  async function deleteExam(id: string, e: React.MouseEvent) {
    e.stopPropagation();
    if (!confirm('Delete this exam and all its questions?')) return;
    try {
      await examAPI.delete(id);
      setExams(p => p.filter(ex => ex._id !== id));
      if (selectedExam?._id === id) { setSelectedExam(null); setSelectedSection(null); setQuestions([]); }
      toast.success('Exam deleted ✓');
    } catch (err: any) { toast.error(err.response?.data?.message || 'Failed'); }
  }

  async function saveExamEdit() {
    if (!editExam) return;
    setSaving(true);
    try {
      const res = await examAPI.update(editExam._id, { title: editExam.title, description: editExam.description });
      const updated = res.data.data;
      setExams(p => p.map(ex => ex._id === updated._id ? updated : ex));
      if (selectedExam?._id === updated._id) setSelectedExam(updated);
      setEditExam(null);
      toast.success('Exam updated ✓');
    } catch (err: any) { toast.error(err.response?.data?.message || 'Failed'); }
    finally { setSaving(false); }
  }

  async function loadQuestions(examId: string, sectionId: string) {
    try {
      const res = await questionAPI.getByExamAndSection(examId, sectionId);
      setQuestions(res.data.data || []);
    } catch { setQuestions([]); }
  }

  async function deleteQuestion(id: string) {
    if (!confirm('Delete this question?')) return;
    try {
      await questionAPI.delete(id);
      setQuestions(p => p.filter(q => q._id !== id));
      if (selectedExam) {
        const res = await examAPI.getById(selectedExam._id);
        const upd = res.data.data;
        setExams(p => p.map(ex => ex._id === upd._id ? upd : ex));
        setSelectedExam(upd);
      }
      toast.success('Question deleted ✓');
    } catch (err: any) { toast.error(err.response?.data?.message || 'Failed'); }
  }

  function getImageSrc(qId: string) {
    const base  = (import.meta as any).env?.VITE_API_URL || 'http://localhost:5000/api';
    const token = localStorage.getItem('token') || '';
    return `${base}/questions/${qId}/image?token=${token}`;
  }

  if (loading) return <TabLoader />;

  /* Question view */
  if (selectedExam && selectedSection) return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 flex-wrap">
        <Button variant="outline" size="sm" onClick={() => { setSelectedSection(null); setQuestions([]); }} className="gap-1.5 text-xs">← Back</Button>
        <div className="flex-1 min-w-0">
          <h2 className="font-bold text-base truncate">{selectedSection.name}</h2>
          <p className="text-xs text-muted-foreground">{questions.length} questions</p>
        </div>
      </div>
      <div className="space-y-2 sm:space-y-3">
        {questions.map((q, i) => (
          <Card key={q._id} className="glass-card overflow-hidden">
            <CardContent className="p-3 sm:p-4">
              <div className="flex items-start gap-3">
                <div className="flex-shrink-0 w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center text-primary text-xs font-bold">{i + 1}</div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5 mb-2 flex-wrap">
                    <Badge variant="outline" className="text-[10px] uppercase font-semibold">{q.type}</Badge>
                    <span className="text-[10px] text-muted-foreground bg-muted px-1.5 py-0.5 rounded-full">+{q.marks} / -{q.negativeMarks}</span>
                    {q.imageUrl && <Badge variant="outline" className="text-[10px] border-violet-200 text-violet-700 gap-1"><ImageIcon className="w-2.5 h-2.5" />Image</Badge>}
                  </div>
                  {q.imageUrl && <img src={q.imageUrl.startsWith('http') ? q.imageUrl : getImageSrc(q._id)} alt="question" className="max-h-40 w-auto rounded-lg border object-contain bg-slate-50 mb-2" onError={e => { (e.target as HTMLImageElement).style.display = 'none'; }} />}
                  {q.text && <p className="text-xs sm:text-sm font-medium">{q.text}</p>}
                  {q.options?.length > 0 && (
                    <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-1">
                      {q.options.map((opt: any, j: number) => {
                        const id = opt.id || String.fromCharCode(65 + j);
                        const isCorrect = Array.isArray(q.correctAnswer) ? q.correctAnswer.includes(id) : q.correctAnswer === id;
                        return <span key={j} className={`text-xs rounded px-2 py-1 flex items-center gap-1 ${isCorrect ? 'bg-green-50 border border-green-200 text-green-700' : 'text-muted-foreground bg-muted/60'}`}><span className="font-bold">{id}.</span>{opt.text || opt}{isCorrect && <span className="ml-auto text-green-500 font-bold">✓</span>}</span>;
                      })}
                    </div>
                  )}
                  {q.explanation && <p className="text-xs text-muted-foreground mt-2 italic border-l-2 border-muted pl-2">{q.explanation}</p>}
                </div>
                <Button variant="ghost" size="icon" className="w-7 h-7 text-destructive shrink-0" onClick={() => deleteQuestion(q._id)}><Trash2 className="w-3.5 h-3.5" /></Button>
              </div>
            </CardContent>
          </Card>
        ))}
        {questions.length === 0 && <EmptyState icon={<FileQuestion className="w-10 h-10 opacity-30" />} text="No questions in this section" />}
      </div>
    </div>
  );

  /* Section view */
  if (selectedExam) return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 flex-wrap">
        <Button variant="outline" size="sm" onClick={() => setSelectedExam(null)} className="gap-1.5 text-xs">← Back</Button>
        <div className="flex-1 min-w-0">
          <h2 className="font-bold text-base truncate">{selectedExam.title}</h2>
          <p className="text-xs text-muted-foreground">{selectedExam.sections?.length || 0} sections · {selectedExam.totalQuestions} questions</p>
        </div>
        <Button size="sm" variant={selectedExam.isPublished ? 'outline' : 'default'}
          className={`text-xs gap-1.5 ${selectedExam.isPublished ? 'border-green-300 text-green-700 hover:bg-green-50' : ''}`}
          onClick={e => togglePublish(selectedExam, e)}>
          {selectedExam.isPublished ? <><GlobeLock className="w-3.5 h-3.5" />Unpublish</> : <><Globe className="w-3.5 h-3.5" />Publish</>}
        </Button>
        <Button size="sm" variant="ghost" className="text-xs gap-1.5" onClick={() => setEditExam({ ...selectedExam })}><Pencil className="w-3.5 h-3.5" />Edit</Button>
      </div>
      <div className={`flex items-center gap-2 rounded-xl p-3 text-xs ${!selectedExam.isPublished ? 'bg-amber-50 border border-amber-200 text-amber-800' : 'bg-green-50 border border-green-200 text-green-800'}`}>
        {!selectedExam.isPublished ? <><AlertCircle className="w-4 h-4 shrink-0 text-amber-500" />Draft — students cannot see this.</> : <><Globe className="w-4 h-4 shrink-0 text-green-500" />Published — students can see and take it.</>}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {selectedExam.sections?.map(sec => (
          <Card key={sec._id} className="glass-card cursor-pointer border-l-4 border-l-primary/40 hover:border-l-primary"
            onClick={() => { setSelectedSection(sec); loadQuestions(selectedExam._id, sec._id); }}>
            <CardContent className="p-4">
              <h3 className="font-semibold text-sm truncate">{sec.name}</h3>
              <div className="flex flex-wrap gap-2 mt-2">
                <span className="flex items-center gap-1 text-xs text-muted-foreground"><Clock className="w-3 h-3" />{sec.duration}m</span>
                <span className="flex items-center gap-1 text-xs text-muted-foreground"><FileQuestion className="w-3 h-3" />{sec.questions?.length || 0} Qs</span>
                <span className="flex items-center gap-1 text-xs font-medium text-primary"><Hash className="w-3 h-3" />{sec.questionsToAttempt > 0 ? `${sec.questionsToAttempt} shown` : 'All shown'}</span>
              </div>
              <div className="mt-2 flex flex-wrap gap-1">
                {sec.isAccessible === false
                  ? <span className="text-[10px] font-medium bg-red-50 border border-red-200 text-red-600 rounded-full px-2 py-0.5 flex items-center gap-1"><ShieldOff className="w-2.5 h-2.5" />Off</span>
                  : <span className="text-[10px] font-medium bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-full px-2 py-0.5 flex items-center gap-1"><ShieldCheck className="w-2.5 h-2.5" />Open</span>}
              </div>
            </CardContent>
          </Card>
        ))}
        {(!selectedExam.sections || selectedExam.sections.length === 0) && <EmptyState icon={<Layers className="w-10 h-10 opacity-30" />} text="No sections in this exam" />}
      </div>

      {/* Edit exam dialog */}
      <Dialog open={!!editExam} onOpenChange={v => !v && setEditExam(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle className="flex items-center gap-2"><Pencil className="w-4 h-4" />Edit Exam</DialogTitle></DialogHeader>
          {editExam && (
            <div className="space-y-4 pt-2">
              <div className="space-y-1.5"><Label>Title</Label><Input value={editExam.title} onChange={e => setEditExam(p => p ? { ...p, title: e.target.value } : p)} /></div>
              <div className="space-y-1.5"><Label>Description</Label><Textarea value={editExam.description} onChange={e => setEditExam(p => p ? { ...p, description: e.target.value } : p)} rows={3} /></div>
              <div className="flex gap-2">
                <Button variant="outline" className="flex-1" onClick={() => setEditExam(null)}>Cancel</Button>
                <Button className="flex-1" onClick={saveExamEdit} disabled={saving}>{saving && <Loader2 className="w-4 h-4 animate-spin mr-2" />}Save</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );

  /* Exam list */
  return (
    <div className="space-y-3">
      {exams.length === 0 && !loading && <EmptyState icon={<BookOpen className="w-10 h-10 opacity-30" />} text="No exams created by this college" />}
      {exams.map(exam => (
        <Card key={exam._id} className={`exam-card cursor-pointer ${exam.isPublished ? 'exam-card-published' : 'exam-card-draft'}`} onClick={() => setSelectedExam(exam)}>
          <CardContent className="p-4 sm:p-5">
            <div className="flex items-start justify-between gap-2">
              <div className="flex-1 min-w-0">
                <h3 className="font-semibold text-sm sm:text-base truncate">{exam.title}</h3>
                {exam.description && <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{exam.description}</p>}
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <Button variant="ghost" size="icon" className={`w-8 h-8 ${exam.isPublished ? 'text-green-600' : 'text-muted-foreground'}`} onClick={e => togglePublish(exam, e)}>
                  {exam.isPublished ? <Globe className="w-4 h-4" /> : <GlobeLock className="w-4 h-4" />}
                </Button>
                <Button variant="ghost" size="icon" className="w-8 h-8" onClick={e => { e.stopPropagation(); setEditExam({ ...exam }); }}><Pencil className="w-3.5 h-3.5" /></Button>
                <Button variant="ghost" size="icon" className="w-8 h-8 text-destructive" onClick={e => deleteExam(exam._id, e)}><Trash2 className="w-4 h-4" /></Button>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 mt-3">
              <Badge variant="secondary" className="gap-1 text-xs"><Layers className="w-3 h-3" />{exam.sections?.length || 0} Sections</Badge>
              <Badge variant="secondary" className="gap-1 text-xs"><FileQuestion className="w-3 h-3" />{exam.totalQuestions || 0} Qs</Badge>
              {exam.isPublished ? <Badge className="bg-green-100 text-green-700 border border-green-200 text-xs">Published</Badge> : <Badge variant="outline" className="text-amber-600 border-amber-300 text-xs">Draft</Badge>}
            </div>
            <div className="mt-3 flex items-center justify-end text-xs text-muted-foreground gap-1">Open <ChevronRight className="w-3 h-3" /></div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────────────────── */
/*  Students Tab                                                                */
/* ─────────────────────────────────────────────────────────────────────────── */
function CollegeStudentsTab({ college }: { college: College }) {
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading]   = useState(true);
  const [search, setSearch]     = useState('');
  const [editStudent, setEditStudent] = useState<Student | null>(null);
  const [saving, setSaving]     = useState(false);

  useEffect(() => { load(); }, [college._id]);
  async function load() {
    setLoading(true);
    try { const res = await userAPI.getByCollege(college._id); setStudents(res.data.data || []); }
    catch { toast.error('Failed to load students'); }
    finally { setLoading(false); }
  }

  async function deleteStudent(id: string) {
    if (!confirm('Delete this student?')) return;
    try { await userAPI.delete(id); setStudents(p => p.filter(s => s._id !== id)); toast.success('Deleted ✓'); }
    catch (err: any) { toast.error(err.response?.data?.message || 'Failed'); }
  }

  async function saveEdit() {
    if (!editStudent) return;
    setSaving(true);
    try {
      await userAPI.update(editStudent._id, { name: editStudent.name, course: editStudent.course, branch: editStudent.branch });
      setStudents(p => p.map(s => s._id === editStudent._id ? { ...s, ...editStudent } : s));
      setEditStudent(null); toast.success('Updated ✓');
    } catch (err: any) { toast.error(err.response?.data?.message || 'Failed'); }
    finally { setSaving(false); }
  }

  const filtered = students.filter(s =>
    s.name?.toLowerCase().includes(search.toLowerCase()) ||
    s.regNo?.toLowerCase().includes(search.toLowerCase())
  );

  if (loading) return <TabLoader />;
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 flex-wrap">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder="Search students…" value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
        </div>
        <Badge variant="secondary" className="text-xs">{students.length} total</Badge>
      </div>

      {filtered.length === 0 ? <EmptyState icon={<Users className="w-10 h-10 opacity-30" />} text="No students found" /> : (
        <div className="overflow-x-auto rounded-xl border">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-muted/50 border-b">
                {['#','Student','Course','Branch','Status','Actions'].map(h => (
                  <th key={h} className="text-left text-xs font-bold text-muted-foreground uppercase tracking-wider px-4 py-3 whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((s, i) => (
                <tr key={s._id} className="border-b last:border-0 hover:bg-muted/30 transition-colors">
                  <td className="px-4 py-3 text-xs text-muted-foreground">{i + 1}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center text-primary text-xs font-bold shrink-0">{s.name?.charAt(0)?.toUpperCase()}</div>
                      <div>
                        <p className="font-semibold text-xs">{s.name}</p>
                        <p className="text-[10px] text-muted-foreground">{s.regNo || 'No Reg No'}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs">{s.course || '—'}</td>
                  <td className="px-4 py-3 text-xs">{s.branch || '—'}</td>
                  <td className="px-4 py-3">
                    <Badge variant={s.isActive ? 'default' : 'secondary'} className={`text-[10px] ${s.isActive ? 'bg-emerald-100 text-emerald-700' : ''}`}>
                      {s.isActive ? 'Active' : 'Inactive'}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1">
                      <Button variant="ghost" size="icon" className="w-7 h-7" onClick={() => setEditStudent({ ...s })}><Pencil className="w-3 h-3" /></Button>
                      <Button variant="ghost" size="icon" className="w-7 h-7 text-destructive" onClick={() => deleteStudent(s._id)}><Trash2 className="w-3 h-3" /></Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Dialog open={!!editStudent} onOpenChange={v => !v && setEditStudent(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Edit Student</DialogTitle></DialogHeader>
          {editStudent && (
            <div className="space-y-4 pt-2">
              <div className="space-y-1.5"><Label>Name</Label><Input value={editStudent.name} onChange={e => setEditStudent(p => p ? { ...p, name: e.target.value } : p)} /></div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5"><Label>Course</Label><Input value={editStudent.course || ''} onChange={e => setEditStudent(p => p ? { ...p, course: e.target.value } : p)} /></div>
                <div className="space-y-1.5"><Label>Branch</Label><Input value={editStudent.branch || ''} onChange={e => setEditStudent(p => p ? { ...p, branch: e.target.value } : p)} /></div>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" className="flex-1" onClick={() => setEditStudent(null)}>Cancel</Button>
                <Button className="flex-1" onClick={saveEdit} disabled={saving}>{saving && <Loader2 className="w-4 h-4 animate-spin mr-2" />}Save</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────────────────── */
/*  PDFs / PPTs Tab — grouped by category, mirrors college dashboard           */
/* ─────────────────────────────────────────────────────────────────────────── */
function CollegeMaterialsTab({ college, type }: { college: College; type: 'pdf' | 'ppt' }) {
  const [items, setItems]           = useState<Material[]>([]);
  const [loading, setLoading]       = useState(true);
  const [openCat, setOpenCat]       = useState<string | null>(null);
  const [viewItem, setViewItem]     = useState<any | null>(null);
  const [editItem, setEditItem]     = useState<Material | null>(null);
  const [saving, setSaving]         = useState(false);

  const icon  = type === 'pdf' ? <FileText className="w-5 h-5 text-rose-500" />    : <Presentation className="w-5 h-5 text-amber-500" />;
  const color = type === 'pdf' ? 'bg-rose-50 border-rose-200 text-rose-600'        : 'bg-amber-50 border-amber-200 text-amber-600';
  const iconBg= type === 'pdf' ? 'bg-rose-100'                                     : 'bg-amber-100';

  useEffect(() => { load(); }, [college._id, type]);

  async function load() {
    setLoading(true);
    try {
      const res = await materialAPI.getAll(type);
      const all: Material[] = res.data.data || [];
      setItems(all.filter((m: any) =>
        m.uploadedByCollege === college._id || m.uploadedByCollege?._id === college._id
      ));
    } catch { toast.error('Failed to load'); }
    finally { setLoading(false); }
  }

  async function viewFull(id: string) {
    try { const res = await materialAPI.getById(id); setViewItem(res.data.data); }
    catch { toast.error('Failed to load file'); }
  }

  async function saveEdit() {
    if (!editItem) return;
    setSaving(true);
    try {
      await materialAPI.update(editItem._id, { title: editItem.title, category: editItem.category });
      setItems(p => p.map(m => m._id === editItem._id ? { ...m, title: editItem.title, category: editItem.category } : m));
      setEditItem(null); toast.success('Updated ✓');
    } catch (err: any) { toast.error(err.response?.data?.message || 'Failed'); }
    finally { setSaving(false); }
  }

  async function deleteItem(id: string) {
    if (!confirm(`Delete this ${type.toUpperCase()}?`)) return;
    try { await materialAPI.delete(id); setItems(p => p.filter(m => m._id !== id)); toast.success('Deleted ✓'); }
    catch (err: any) { toast.error(err.response?.data?.message || 'Failed'); }
  }

  if (loading) return <TabLoader />;

  // Group by category
  const grouped: Record<string, Material[]> = {};
  items.forEach(m => {
    const cat = m.category || 'Uncategorised';
    if (!grouped[cat]) grouped[cat] = [];
    grouped[cat].push(m);
  });
  const categories = Object.keys(grouped).sort();

  if (items.length === 0) return (
    <EmptyState
      icon={type === 'pdf' ? <FileText className="w-10 h-10 opacity-30" /> : <Presentation className="w-10 h-10 opacity-30" />}
      text={`No ${type.toUpperCase()} files uploaded by this college`}
    />
  );

  /* Detail — files inside a category */
  if (openCat) {
    const catItems = grouped[openCat] || [];
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setOpenCat(null)} className="gap-1.5 text-xs">
            <ArrowLeft className="w-4 h-4" />Back
          </Button>
          <div className="flex-1 min-w-0">
            <h2 className="font-bold text-base truncate flex items-center gap-2">
              <FolderOpen className="w-5 h-5 text-violet-400 shrink-0" />{openCat}
            </h2>
            <p className="text-xs text-muted-foreground">{catItems.length} file{catItems.length !== 1 ? 's' : ''}</p>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {catItems.map(m => (
            <Card key={m._id} className="border border-slate-100 hover:shadow-md transition-shadow">
              <CardContent className="p-4">
                <div className="flex items-start gap-3 mb-3">
                  <div className={`w-9 h-9 rounded-xl ${iconBg} flex items-center justify-center shrink-0`}>{icon}</div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-sm truncate">{m.title}</p>
                    <p className="text-[10px] text-muted-foreground truncate">{m.originalName}</p>
                    <p className="text-[10px] text-muted-foreground">{m.size} · {new Date(m.createdAt).toLocaleDateString()}</p>
                  </div>
                </div>
                <div className="flex gap-1">
                  <Button size="sm" variant="outline" className="flex-1 gap-1 text-xs h-8" onClick={() => viewFull(m._id)}><Eye className="w-3.5 h-3.5" />View</Button>
                  <Button size="sm" variant="ghost" className="w-8 h-8 p-0" onClick={() => setEditItem({ ...m })}><Pencil className="w-3 h-3" /></Button>
                  <Button size="sm" variant="ghost" className="w-8 h-8 p-0 text-destructive" onClick={() => deleteItem(m._id)}><Trash2 className="w-3 h-3" /></Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        <Dialog open={!!viewItem} onOpenChange={v => !v && setViewItem(null)}>
          <DialogContent className="max-w-4xl max-h-[90vh]">
            <DialogHeader><DialogTitle>{viewItem?.title}</DialogTitle></DialogHeader>
            {viewItem?.fileData && <iframe src={viewItem.fileData} className="w-full h-[70vh] rounded-xl border" title={viewItem.title} />}
          </DialogContent>
        </Dialog>
        <Dialog open={!!editItem} onOpenChange={v => !v && setEditItem(null)}>
          <DialogContent>
            <DialogHeader><DialogTitle>Edit {type.toUpperCase()}</DialogTitle></DialogHeader>
            {editItem && (
              <div className="space-y-4 pt-2">
                <div className="space-y-1.5"><Label>Title</Label><Input value={editItem.title} onChange={e => setEditItem(p => p ? { ...p, title: e.target.value } : p)} /></div>
                <div className="space-y-1.5"><Label>Category</Label><Input value={editItem.category || ''} onChange={e => setEditItem(p => p ? { ...p, category: e.target.value } : p)} /></div>
                <div className="flex gap-2">
                  <Button variant="outline" className="flex-1" onClick={() => setEditItem(null)}>Cancel</Button>
                  <Button className="flex-1" onClick={saveEdit} disabled={saving}>{saving && <Loader2 className="w-4 h-4 animate-spin mr-2" />}Save</Button>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    );
  }

  /* Category folder list */
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <span className="font-semibold text-foreground">{categories.length}</span> section{categories.length !== 1 ? 's' : ''} ·
        <span className="font-semibold text-foreground">{items.length}</span> file{items.length !== 1 ? 's' : ''} total
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {categories.map(cat => {
          const files = grouped[cat];
          return (
            <Card key={cat}
              className="cursor-pointer border hover:shadow-md hover:border-primary/40 transition-all"
              onClick={() => setOpenCat(cat)}>
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <div className={`w-10 h-10 rounded-xl ${iconBg} flex items-center justify-center shrink-0`}>
                    <FolderOpen className="w-5 h-5 text-violet-500" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-sm truncate">{cat}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">{files.length} file{files.length !== 1 ? 's' : ''}</p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0" />
                </div>
                {/* Preview of first 3 file names */}
                <div className="mt-3 space-y-1">
                  {files.slice(0, 3).map(f => (
                    <div key={f._id} className="flex items-center gap-1.5 text-[11px] text-muted-foreground truncate">
                      {icon}<span className="truncate">{f.title}</span>
                    </div>
                  ))}
                  {files.length > 3 && <p className="text-[11px] text-muted-foreground">+{files.length - 3} more</p>}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────────────────── */
/*  Magazines Tab — grouped by category                                         */
/* ─────────────────────────────────────────────────────────────────────────── */
function CollegeMagazinesTab({ college }: { college: College }) {
  const [items, setItems]         = useState<Magazine[]>([]);
  const [loading, setLoading]     = useState(true);
  const [openCat, setOpenCat]     = useState<string | null>(null);
  const [editItem, setEditItem]   = useState<Magazine | null>(null);
  const [viewUrl, setViewUrl]     = useState('');
  const [saving, setSaving]       = useState(false);

  useEffect(() => { load(); }, [college._id]);

  async function load() {
    setLoading(true);
    try {
      const res = await magazineAPI.getAll();
      const all: any[] = res.data.data || [];
      setItems(all.filter((m: any) => m.uploadedByCollege === college._id || m.uploadedByCollege?._id === college._id));
    } catch { toast.error('Failed to load magazines'); }
    finally { setLoading(false); }
  }

  async function saveEdit() {
    if (!editItem) return;
    setSaving(true);
    try {
      await magazineAPI.update(editItem._id, { title: editItem.title, description: editItem.description, edition: editItem.edition, isActive: editItem.isActive, category: editItem.category });
      setItems(p => p.map(m => m._id === editItem._id ? { ...m, ...editItem } : m));
      setEditItem(null); toast.success('Updated ✓');
    } catch (err: any) { toast.error(err.response?.data?.message || 'Failed'); }
    finally { setSaving(false); }
  }

  async function deleteItem(id: string) {
    if (!confirm('Delete this magazine?')) return;
    try { await magazineAPI.delete(id); setItems(p => p.filter(m => m._id !== id)); toast.success('Deleted ✓'); }
    catch (err: any) { toast.error(err.response?.data?.message || 'Failed'); }
  }

  if (loading) return <TabLoader />;

  const grouped: Record<string, Magazine[]> = {};
  items.forEach(m => {
    const cat = m.category || 'Uncategorised';
    if (!grouped[cat]) grouped[cat] = [];
    grouped[cat].push(m);
  });
  const categories = Object.keys(grouped).sort();

  if (items.length === 0) return <EmptyState icon={<BookMarked className="w-10 h-10 opacity-30" />} text="No magazines uploaded by this college" />;

  /* Magazine list inside a category */
  if (openCat) {
    const catItems = grouped[openCat] || [];
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setOpenCat(null)} className="gap-1.5 text-xs">
            <ArrowLeft className="w-4 h-4" />Back
          </Button>
          <div className="flex-1 min-w-0">
            <h2 className="font-bold text-base truncate flex items-center gap-2">
              <FolderOpen className="w-5 h-5 text-violet-400 shrink-0" />{openCat}
            </h2>
            <p className="text-xs text-muted-foreground">{catItems.length} magazine{catItems.length !== 1 ? 's' : ''}</p>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {catItems.map(m => (
            <Card key={m._id} className="border border-slate-100 hover:shadow-md transition-shadow">
              <CardContent className="p-4">
                <div className="flex items-start gap-3 mb-3">
                  <div className="w-9 h-9 rounded-xl bg-purple-100 flex items-center justify-center shrink-0"><BookMarked className="w-5 h-5 text-purple-600" /></div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-sm truncate">{m.title}</p>
                    {m.edition && <p className="text-[10px] text-muted-foreground">Edition: {m.edition}</p>}
                    <div className="flex items-center gap-2 mt-0.5">
                      <Badge variant={m.isActive ? 'default' : 'secondary'} className={`text-[10px] px-1.5 py-0 ${m.isActive ? 'bg-emerald-100 text-emerald-700' : ''}`}>{m.isActive ? 'Active' : 'Inactive'}</Badge>
                      <span className="text-[10px] text-muted-foreground">{m.size}</span>
                    </div>
                  </div>
                </div>
                <div className="flex gap-1">
                  <Button size="sm" variant="outline" className="flex-1 gap-1 text-xs h-8"
                    onClick={() => setViewUrl(`${magazineAPI.fileUrl(m._id)}?token=${localStorage.getItem('token')}`)}>
                    <Eye className="w-3.5 h-3.5" />View
                  </Button>
                  <Button size="sm" variant="ghost" className="w-8 h-8 p-0" onClick={() => setEditItem({ ...m })}><Pencil className="w-3 h-3" /></Button>
                  <Button size="sm" variant="ghost" className="w-8 h-8 p-0 text-destructive" onClick={() => deleteItem(m._id)}><Trash2 className="w-3 h-3" /></Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
        <Dialog open={!!viewUrl} onOpenChange={v => !v && setViewUrl('')}>
          <DialogContent className="max-w-4xl max-h-[90vh]">
            <DialogHeader><DialogTitle>Magazine Viewer</DialogTitle></DialogHeader>
            {viewUrl && <iframe src={viewUrl} className="w-full h-[70vh] rounded-xl border" title="Magazine" />}
          </DialogContent>
        </Dialog>
        <Dialog open={!!editItem} onOpenChange={v => !v && setEditItem(null)}>
          <DialogContent>
            <DialogHeader><DialogTitle>Edit Magazine</DialogTitle></DialogHeader>
            {editItem && (
              <div className="space-y-4 pt-2">
                <div className="space-y-1.5"><Label>Title</Label><Input value={editItem.title} onChange={e => setEditItem(p => p ? { ...p, title: e.target.value } : p)} /></div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5"><Label>Edition</Label><Input value={editItem.edition || ''} onChange={e => setEditItem(p => p ? { ...p, edition: e.target.value } : p)} /></div>
                  <div className="space-y-1.5"><Label>Category</Label><Input value={editItem.category || ''} onChange={e => setEditItem(p => p ? { ...p, category: e.target.value } : p)} /></div>
                </div>
                <div className="space-y-1.5"><Label>Description</Label><Textarea value={editItem.description || ''} onChange={e => setEditItem(p => p ? { ...p, description: e.target.value } : p)} rows={2} /></div>
                <div className="flex items-center justify-between p-3 bg-muted/30 rounded-xl">
                  <span className="text-sm font-medium">Active</span>
                  <Switch checked={editItem.isActive} onCheckedChange={v => setEditItem(p => p ? { ...p, isActive: v } : p)} />
                </div>
                <div className="flex gap-2">
                  <Button variant="outline" className="flex-1" onClick={() => setEditItem(null)}>Cancel</Button>
                  <Button className="flex-1" onClick={saveEdit} disabled={saving}>{saving && <Loader2 className="w-4 h-4 animate-spin mr-2" />}Save</Button>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    );
  }

  /* Category folder list */
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <span className="font-semibold text-foreground">{categories.length}</span> section{categories.length !== 1 ? 's' : ''} ·
        <span className="font-semibold text-foreground">{items.length}</span> magazine{items.length !== 1 ? 's' : ''} total
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {categories.map(cat => {
          const mags = grouped[cat];
          return (
            <Card key={cat} className="cursor-pointer border hover:shadow-md hover:border-primary/40 transition-all" onClick={() => setOpenCat(cat)}>
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-purple-100 flex items-center justify-center shrink-0">
                    <FolderOpen className="w-5 h-5 text-purple-500" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-sm truncate">{cat}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">{mags.length} magazine{mags.length !== 1 ? 's' : ''}</p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0" />
                </div>
                <div className="mt-3 space-y-1">
                  {mags.slice(0, 3).map(m => (
                    <div key={m._id} className="flex items-center gap-1.5 text-[11px] text-muted-foreground truncate">
                      <BookMarked className="w-3 h-3 shrink-0 text-purple-400" /><span className="truncate">{m.title}</span>
                    </div>
                  ))}
                  {mags.length > 3 && <p className="text-[11px] text-muted-foreground">+{mags.length - 3} more</p>}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────────────────── */
/*  Helpers                                                                     */
/* ─────────────────────────────────────────────────────────────────────────── */
function TabLoader() {
  return (
    <div className="flex items-center justify-center h-40 gap-3">
      <Loader2 className="w-5 h-5 animate-spin text-primary" />
      <span className="text-sm text-muted-foreground">Loading…</span>
    </div>
  );
}

function EmptyState({ icon, text }: { icon: React.ReactNode; text: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-14 text-muted-foreground">
      <div className="mb-3">{icon}</div>
      <p className="text-sm font-medium">{text}</p>
    </div>
  );
}
