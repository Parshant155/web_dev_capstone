import { Link } from 'react-router-dom';
import { CalendarClock, CheckCircle2, Users, Inbox } from 'lucide-react';
import useFetch from '../../hooks/useFetch';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import StatCard from '../../components/StatCard';
import StatusBadge from '../../components/StatusBadge';
import Loader from '../../components/Loader';
import PageHeader from '../../components/PageHeader';
import { fmtDate, fmtTime, todayStr } from '../../services/utils';

export default function DoctorOverview() {
  const { user } = useAuth();
  const { data, loading } = useFetch(() => api.get('/appointments/doctor'), []);
  const pts = useFetch(() => api.get('/doctors/me/patients'), []);
  if (loading) return <Loader />;
  const list = data || [];

  const today = list.filter((a) => a.date === todayStr() && a.status === 'confirmed');
  const pending = list.filter((a) => a.status === 'pending');
  const completed = list.filter((a) => a.status === 'completed');

  return (
    <>
      <PageHeader title={`Welcome, Dr. ${user?.name || ''}`} subtitle="Your practice at a glance.">
        <Link to="/doctor/appointments" className="btn btn-primary">Manage appointments</Link>
      </PageHeader>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={Inbox} label="Pending requests" value={pending.length} />
        <StatCard icon={CalendarClock} label="Today's appointments" value={today.length} />
        <StatCard icon={CheckCircle2} label="Completed" value={completed.length} />
        <StatCard icon={Users} label="Patients" value={pts.data?.length ?? '-'} />
      </div>
      <div className="card mt-6">
        <h3 className="mb-4 font-bold">Latest requests</h3>
        {pending.length === 0 ? <p className="py-6 text-center text-sm text-slate-500">No pending requests.</p> : (
          <div className="divide-y">
            {pending.slice(0, 5).map((a) => (
              <div key={a._id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div><p className="font-semibold">{a.patient?.name}</p><p className="text-xs text-slate-500">{a.reason || 'No reason given'}</p></div>
                <p className="text-sm">{fmtDate(a.date)} • {fmtTime(a.time)}</p>
                <StatusBadge status={a.status} />
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
