import { useState, useEffect, useRef } from 'react';
import { userAPI } from '@/services/api';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import {
  Plus, Trash2, Pencil, Search, Users, Loader2, Upload,
  Download, GraduationCap, X, FileSpreadsheet, IdCard,
  KeyRound, CheckCircle2, AlertCircle, Info,
} from 'lucide-react';

interface Student {
  _id: string; name: string; regNo: string;
  course: string; branch: string; isActive: boolean;
}

const COURSES: Record<string, string[]> = {
  'B.Tech': ['CSE','ECE','EEE','ME','CE','IT','AI&ML','Data Science'],
  'Degree': ['B.Sc','B.Com','B.A','BBA','BCA'],
  'Inter':  ['MPC','BiPC','CEC','HEC','MEC'],
  'M.Tech': ['CSE','ECE','VLSI','Power Systems'],
  'MBA':    ['Finance','Marketing','HR','Operations'],
  'MCA':    ['General'],
  'Diploma':['CSE','ECE','ME','CE'],
};

export default function CollegeUserManagement() {
  const { user } = useAuth();

  // Safely extract collegeId string — it may be an object {_id, name}
  const rawCollegeId = (user as any)?.collegeId;
  const collegeId: string =
    typeof rawCollegeId === 'object' && rawCollegeId !== null
      ? rawCollegeId._id || rawCollegeId.id || String(rawCollegeId)
      : String(rawCollegeId || '');

  const [students,    setStudents]    = useState<Student[]>([]);
  const [loading,     setLoading]     = useState(true);
  const [search,      setSearch]      = useState('');
  const [showAdd,     setShowAdd]     = useState(false);
  const [editStudent, setEditStudent] = useState<Student | null>(null);
  const [saving,      setSaving]      = useState(false);

  // Add student form
  const [name,    setName]    = useState('');
  const [regNo,   setRegNo]   = useState('');
  const [course,  setCourse]  = useState('');
  const [branch,  setBranch]  = useState('');

  // Bulk upload
  const [bulkFile,    setBulkFile]    = useState<File | null>(null);
  const [bulkLoading, setBulkLoading] = useState(false);
  const [bulkResult,  setBulkResult]  = useState<{ created: number; skipped: number; errors: string[] } | null>(null);
  const [showBulk,    setShowBulk]    = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => { loadStudents(); }, []);

  async function loadStudents() {
    if (!collegeId) return;
    setLoading(true);
    try {
      const res = await userAPI.getByCollege(collegeId);
      setStudents(res.data?.data || []);
    } catch { toast.error('Failed to load students'); }
    finally { setLoading(false); }
  }

  async function createStudent() {
    if (!name.trim() || !regNo.trim()) return toast.error('Name and Reg No are required');
    if (!collegeId) return toast.error('College not found — please re-login');
    setSaving(true);
    try {
      // Auto-generate email; password defaults to regNo
      const systemEmail = `${regNo.toLowerCase().replace(/[^a-z0-9]/g, '')}_${Date.now()}@student.examportal.com`;
      const res = await userAPI.create({
        name, regNo, email: systemEmail,
        password: regNo,           // default password = reg no
        role: 'student',
        collegeId,
        course: course || null,
        branch: branch || null,
      });
      setStudents(p => [...p, res.data.data]);
      setName(''); setRegNo(''); setCourse(''); setBranch('');
      setShowAdd(false);
      toast.success('Student added ✓');
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Failed to add student');
    } finally { setSaving(false); }
  }

  async function updateStudent() {
    if (!editStudent || !editStudent.name.trim()) return toast.error('Name is required');
    setSaving(true);
    try {
      await userAPI.update(editStudent._id, {
        name: editStudent.name,
        course: editStudent.course || null,
        branch: editStudent.branch || null,
      });
      setStudents(p => p.map(s => s._id === editStudent._id ? { ...s, ...editStudent } : s));
      setEditStudent(null);
      toast.success('Student updated ✓');
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Failed to update');
    } finally { setSaving(false); }
  }

  async function deleteStudent(id: string) {
    if (!confirm('Delete this student? This cannot be undone.')) return;
    try {
      await userAPI.delete(id);
      setStudents(p => p.filter(s => s._id !== id));
      toast.success('Student deleted ✓');
    } catch { toast.error('Failed to delete student'); }
  }

  async function handleBulkUpload() {
    if (!bulkFile) return toast.error('Select a file first');
    if (!collegeId) return toast.error('College not found — please re-login');
    setBulkLoading(true);
    setBulkResult(null);
    try {
      const res = await userAPI.bulkUploadStudents(bulkFile, collegeId);
      const result = res.data?.data;
      setBulkResult(result);
      if (result?.created > 0) loadStudents();
      toast.success(`${result?.created || 0} students uploaded!`);
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Bulk upload failed');
    } finally { setBulkLoading(false); }
  }

  function downloadTemplate() {
    const csv = 'Name,RegNo,Course,Branch\nJohn Doe,21CS001,B.Tech,CSE\nJane Smith,21CS002,Degree,B.Com';
    const blob = new Blob([csv], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'students_template.csv';
    a.click();
    URL.revokeObjectURL(a.href);
  }

  const filtered = students.filter(s =>
    !search ||
    s.name?.toLowerCase().includes(search.toLowerCase()) ||
    s.regNo?.toLowerCase().includes(search.toLowerCase()) ||
    s.course?.toLowerCase().includes(search.toLowerCase())
  );

  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Student Management</h1>
          <p className="text-sm text-slate-500 mt-1">
            {students.length} student{students.length !== 1 ? 's' : ''} enrolled
          </p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Button variant="outline" size="sm" className="gap-2" onClick={() => setShowBulk(true)}>
            <FileSpreadsheet className="w-4 h-4 text-emerald-600" />Bulk Upload
          </Button>
          <Button size="sm" className="gap-2 bg-violet-600 hover:bg-violet-700" onClick={() => setShowAdd(true)}>
            <Plus className="w-4 h-4" />Add Student
          </Button>
        </div>
      </div>

      {/* Password policy note */}
      <div className="flex items-start gap-2 bg-blue-50 border border-blue-200 rounded-xl px-4 py-3 text-xs text-blue-700">
        <KeyRound className="w-3.5 h-3.5 shrink-0 mt-0.5 text-blue-500" />
        <span>Default password for every student = their <strong>Registration Number</strong>. They can change it after first login.</span>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input className="pl-9" placeholder="Search by name, reg no or course…"
          value={search} onChange={e => setSearch(e.target.value)} />
      </div>

      {/* Students table */}
      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/30 text-left text-muted-foreground">
                  <th className="px-4 py-3 text-xs font-bold uppercase tracking-wider">#</th>
                  <th className="px-4 py-3 text-xs font-bold uppercase tracking-wider">Student</th>
                  <th className="px-4 py-3 text-xs font-bold uppercase tracking-wider">Reg No</th>
                  <th className="px-4 py-3 text-xs font-bold uppercase tracking-wider hidden sm:table-cell">Course / Branch</th>
                  <th className="px-4 py-3 text-xs font-bold uppercase tracking-wider text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((s, i) => (
                  <tr key={s._id} className="border-b last:border-0 hover:bg-muted/20 transition-colors">
                    <td className="px-4 py-3 text-muted-foreground text-xs">{i + 1}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-full bg-violet-100 text-violet-700 flex items-center justify-center text-xs font-bold shrink-0">
                          {s.name?.charAt(0)?.toUpperCase()}
                        </div>
                        <span className="font-medium">{s.name}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant="outline" className="text-xs font-mono">{s.regNo || '—'}</Badge>
                    </td>
                    <td className="px-4 py-3 hidden sm:table-cell">
                      <div className="flex gap-1 flex-wrap">
                        {s.course && <Badge variant="secondary" className="text-xs">{s.course}</Badge>}
                        {s.branch && <Badge variant="outline" className="text-xs">{s.branch}</Badge>}
                        {!s.course && !s.branch && <span className="text-muted-foreground text-xs">—</span>}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button variant="ghost" size="icon" className="w-7 h-7 text-primary"
                          onClick={() => setEditStudent({ ...s })}>
                          <Pencil className="w-3.5 h-3.5" />
                        </Button>
                        <Button variant="ghost" size="icon" className="w-7 h-7 text-destructive"
                          onClick={() => deleteStudent(s._id)}>
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-14 text-center text-muted-foreground">
                      <Users className="w-10 h-10 mx-auto mb-3 opacity-20" />
                      <p className="font-medium text-sm">
                        {search ? 'No students match your search' : 'No students yet — add one or upload via Excel'}
                      </p>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* ── Add Student Dialog ── */}
      <Dialog open={showAdd} onOpenChange={v => { setShowAdd(v); if (!v) { setName(''); setRegNo(''); setCourse(''); setBranch(''); } }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <GraduationCap className="w-5 h-5 text-violet-500" />Add Student
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <Label>Full Name <span className="text-destructive">*</span></Label>
              <Input value={name} onChange={e => setName(e.target.value)} placeholder="Student's full name" />
            </div>
            <div className="space-y-1.5">
              <Label className="flex items-center gap-1.5">
                <IdCard className="w-3.5 h-3.5 text-primary" />
                Registration No <span className="text-destructive">*</span>
              </Label>
              <Input value={regNo} onChange={e => setRegNo(e.target.value)} placeholder="e.g. 21CS001" />
              <p className="text-xs text-muted-foreground flex items-center gap-1">
                <KeyRound className="w-3 h-3" />Default password = Reg No
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Course</Label>
                <Select value={course} onValueChange={v => { setCourse(v); setBranch(''); }}>
                  <SelectTrigger className="text-sm"><SelectValue placeholder="Select" /></SelectTrigger>
                  <SelectContent>
                    {Object.keys(COURSES).map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Branch</Label>
                <Select value={branch} onValueChange={setBranch} disabled={!course}>
                  <SelectTrigger className="text-sm"><SelectValue placeholder="Select" /></SelectTrigger>
                  <SelectContent>
                    {(COURSES[course] || []).map(b => <SelectItem key={b} value={b}>{b}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <Button onClick={createStudent} className="w-full" disabled={saving || !name.trim() || !regNo.trim()}>
              {saving ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <CheckCircle2 className="w-4 h-4 mr-2" />}
              Save Student
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* ── Edit Student Dialog ── */}
      <Dialog open={!!editStudent} onOpenChange={v => { if (!v) setEditStudent(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Pencil className="w-5 h-5 text-primary" />Edit Student
            </DialogTitle>
          </DialogHeader>
          {editStudent && (
            <div className="space-y-4 pt-2">
              <div className="space-y-1.5">
                <Label>Full Name</Label>
                <Input value={editStudent.name} onChange={e => setEditStudent(p => p ? { ...p, name: e.target.value } : p)} />
              </div>
              <div className="space-y-1.5">
                <Label>Reg No <span className="text-xs text-muted-foreground">(cannot change)</span></Label>
                <Input value={editStudent.regNo || ''} disabled className="bg-muted/30 text-muted-foreground" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Course</Label>
                  <Select value={editStudent.course || ''} onValueChange={v => setEditStudent(p => p ? { ...p, course: v, branch: '' } : p)}>
                    <SelectTrigger className="text-sm"><SelectValue placeholder="Select" /></SelectTrigger>
                    <SelectContent>
                      {Object.keys(COURSES).map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Branch</Label>
                  <Select value={editStudent.branch || ''} onValueChange={v => setEditStudent(p => p ? { ...p, branch: v } : p)} disabled={!editStudent.course}>
                    <SelectTrigger className="text-sm"><SelectValue placeholder="Select" /></SelectTrigger>
                    <SelectContent>
                      {(COURSES[editStudent.course] || []).map(b => <SelectItem key={b} value={b}>{b}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" className="flex-1" onClick={() => setEditStudent(null)}>Cancel</Button>
                <Button className="flex-1" onClick={updateStudent} disabled={saving}>
                  {saving && <Loader2 className="w-4 h-4 animate-spin mr-2" />}Save Changes
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* ── Bulk Upload Dialog ── */}
      <Dialog open={showBulk} onOpenChange={v => { setShowBulk(v); if (!v) { setBulkFile(null); setBulkResult(null); if (fileRef.current) fileRef.current.value = ''; } }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileSpreadsheet className="w-5 h-5 text-emerald-600" />Bulk Upload Students
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-2">
            {/* Template info */}
            <div className="bg-slate-50 border rounded-xl p-3 space-y-2">
              <p className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                <Info className="w-3.5 h-3.5" />Excel / CSV Format
              </p>
              <div className="font-mono text-xs bg-white border rounded p-2 space-y-0.5">
                <div className="font-bold">Name | RegNo | Course | Branch</div>
                <div className="text-muted-foreground">John Doe | 21CS001 | B.Tech | CSE</div>
                <div className="text-muted-foreground">Jane Smith | 21CS002 | Degree | B.Com</div>
                <div className="text-[10px] text-muted-foreground mt-1">Password auto-set to RegNo · Duplicates are skipped</div>
              </div>
              <Button variant="ghost" size="sm" className="text-xs gap-1.5 h-7 text-emerald-700" onClick={downloadTemplate}>
                <Download className="w-3 h-3" />Download Template
              </Button>
            </div>

            {/* Drop zone */}
            <div
              className={`border-2 border-dashed rounded-xl p-5 text-center cursor-pointer transition-colors ${bulkFile ? 'border-emerald-400 bg-emerald-50/50' : 'border-border hover:border-emerald-300 hover:bg-muted/20'}`}
              onClick={() => fileRef.current?.click()}
            >
              {bulkFile ? (
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <FileSpreadsheet className="w-7 h-7 text-emerald-500 shrink-0" />
                    <div className="text-left min-w-0">
                      <p className="text-sm font-medium truncate">{bulkFile.name}</p>
                      <p className="text-xs text-muted-foreground">{(bulkFile.size / 1024).toFixed(1)} KB</p>
                    </div>
                  </div>
                  <button onClick={e => { e.stopPropagation(); setBulkFile(null); if (fileRef.current) fileRef.current.value = ''; }}
                    className="w-6 h-6 rounded-full bg-muted flex items-center justify-center shrink-0">
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  <FileSpreadsheet className="w-8 h-8 mx-auto text-emerald-400" />
                  <p className="text-sm text-muted-foreground">Click to select .xlsx, .xls, or .csv</p>
                </div>
              )}
              <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv" className="hidden"
                onChange={e => { if (e.target.files?.[0]) { setBulkFile(e.target.files[0]); setBulkResult(null); } }} />
            </div>

            {/* Result */}
            {bulkResult && (
              <div className={`rounded-xl p-3 border space-y-1.5 ${bulkResult.created > 0 ? 'bg-emerald-50 border-emerald-200' : 'bg-red-50 border-red-200'}`}>
                <div className="flex items-center gap-2 font-semibold text-sm">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                  {bulkResult.created} created · {bulkResult.skipped} skipped
                </div>
                {bulkResult.errors.slice(0, 5).map((e, i) => (
                  <p key={i} className="text-xs text-red-600 flex items-start gap-1">
                    <AlertCircle className="w-3 h-3 shrink-0 mt-0.5" />{e}
                  </p>
                ))}
                {bulkResult.errors.length > 5 && (
                  <p className="text-xs text-muted-foreground">+{bulkResult.errors.length - 5} more issues</p>
                )}
              </div>
            )}

            {bulkResult && bulkResult.created > 0 ? (
              <Button onClick={() => { setShowBulk(false); setBulkFile(null); setBulkResult(null); if (fileRef.current) fileRef.current.value = ''; }}
                className="w-full gap-2 bg-emerald-600 hover:bg-emerald-700">
                <CheckCircle2 className="w-4 h-4" />Done — View Students
              </Button>
            ) : (
              <Button onClick={handleBulkUpload} className="w-full gap-2 bg-emerald-600 hover:bg-emerald-700"
                disabled={bulkLoading || !bulkFile}>
                {bulkLoading
                  ? <><Loader2 className="w-4 h-4 animate-spin" />Uploading…</>
                  : <><Upload className="w-4 h-4" />Upload Students</>
                }
              </Button>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
