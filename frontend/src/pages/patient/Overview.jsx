import { Link } from 'react-router-dom';
import { CalendarCheck, History, Pill, FileText, ArrowRight } from 'lucide-react';
import useFetch from '../../hooks/useFetch';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import StatCard from '../../components/StatCard';
import StatusBadge from '../../components/StatusBadge';
import Loader from '../../components/Loader';
import PageHeader from '../../components/PageHeader';
import { fmtDate, fmtTime, isUpcoming } from '../../services/utils';

export default function PatientOverview() {
  const { user } = useAuth();
  const appts = useFetch(() => api.get('/appointments/mine'), []);
  const rx = useFetch(() => api.get('/prescriptions/mine'), []);
  const rec = useFetch(() => api.get('/records/mine'), []);

  if (appts.loading) return <Loader />;
  const list = appts.data || [];
  const upcoming = list.filter(isUpcoming).sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`));

  return (
    <>
      <PageHeader title={`Hello, ${(user?.name || 'there').split(' ')[0]} 👋`} subtitle="Here's a summary of your health activity.">
        <Link to="/patient/doctors" className="btn btn-primary">Find a doctor <ArrowRight size={16} /></Link>
      </PageHeader>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={CalendarCheck} label="Upcoming" value={upcoming.length} />
        <StatCard icon={History} label="Total appointments" value={list.length} />
        <StatCard icon={Pill} label="Prescriptions" value={rx.data?.length ?? '-'} />
        <StatCard icon={FileText} label="Medical records" value={rec.data?.length ?? '-'} />
      </div>
      <div className="card mt-6">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="font-bold">Upcoming appointments</h3>
          <Link to="/patient/appointments" className="text-sm font-medium text-primary hover:underline">View all</Link>
        </div>
        {upcoming.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">No upcoming appointments. <Link to="/patient/doctors" className="font-semibold text-primary">Book one now</Link></p>
        ) : (
          <div className="divide-y">
            {upcoming.slice(0, 5).map((a) => (
              <div key={a._id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div>
                  <p className="font-semibold">{a.doctor?.user?.name ? `Dr. ${a.doctor.user.name}` : 'Former Doctor'}</p>
                  <p className="text-xs text-slate-500">{a.doctor?.specialization?.name}</p>
                </div>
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
