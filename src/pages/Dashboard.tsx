import { useAuth } from '@/contexts/AuthContext';
import { Navigate } from 'react-router-dom';
import DashboardLayout from '@/components/DashboardLayout';
import AdminDashboard from './admin/AdminDashboard';
import CollegeDashboard from './college/CollegeDashboard';
import StudentDashboard from './student/StudentDashboard';

// Defined outside Dashboard so its identity is stable across renders.
// If defined inside, React sees a new component type every render and
// unmounts/remounts it — causing the full-page refresh on sidebar clicks.
function DashboardContent({ role }: { role: string }) {
  switch (role) {
    case 'admin':   return <AdminDashboard />;
    case 'college': return <CollegeDashboard />;
    case 'student': return <StudentDashboard />;
    default:        return <Navigate to="/" replace />;
  }
}

export default function Dashboard() {
  const { user, loading } = useAuth();

  if (loading) return null;
  if (!user) return <Navigate to="/" replace />;

  return (
    <DashboardLayout>
      <DashboardContent role={user.role} />
    </DashboardLayout>
  );
}
