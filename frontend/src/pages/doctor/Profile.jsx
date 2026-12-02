import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { Plus, Trash2, Save, UserCircle } from 'lucide-react';
import useFetch from '../../hooks/useFetch';
import api, { errMsg } from '../../services/api';
import Loader from '../../components/Loader';
import EmptyState from '../../components/EmptyState';
import PageHeader from '../../components/PageHeader';
import ProfileForm from '../../components/ProfileForm';
import { DAYS } from '../../services/utils';

function ProfessionalForm() {
  const specs = useFetch(() => api.get('/specializations'), []);
  const { data, loading, error } = useFetch(() => api.get('/doctors/me/profile'), []);
  const [f, setF] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (data) setF({
      specialization: data.specialization?._id || '', qualifications: (data.qualifications || []).join(', '),
      experience: data.experience, consultationFee: data.consultationFee, location: data.location, bio: data.bio,
      slotDuration: data.slotDuration, schedule: data.schedule || [],
    });
  }, [data]);

  if (loading) return <Loader />;
  if (error && !data) return <EmptyState icon={UserCircle} title="Could not load profile" text={error} />;
  if (!f) return <Loader />;
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const setSlot = (i, k, v) => setF({ ...f, schedule: f.schedule.map((s, idx) => (idx === i ? { ...s, [k]: k === 'day' ? Number(v) : v } : s)) });

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.put('/doctors/me/profile', { ...f, slotDuration: Number(f.slotDuration) });
      toast.success('Professional profile saved');
    } catch (err) { toast.error(errMsg(err)); } finally { setSaving(false); }
  };

  return (
    <form onSubmit={save} className="space-y-6">
      <div className="card">
        <h3 className="mb-4 font-bold">Professional details</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label className="label">Specialization</label>
            <select className="input" value={f.specialization} onChange={set('specialization')} required>
              {(specs.data || []).map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
            </select></div>
          <div><label className="label">Qualifications (comma separated)</label><input className="input" value={f.qualifications} onChange={set('qualifications')} placeholder="MBBS, MD Cardiology" /></div>
          <div><label className="label">Experience (years)</label><input type="number" min="0" className="input" value={f.experience} onChange={set('experience')} /></div>
          <div><label className="label">Consultation fee (₹)</label><input type="number" min="0" className="input" value={f.consultationFee} onChange={set('consultationFee')} /></div>
          <div className="sm:col-span-2"><label className="label">Clinic location / city</label><input className="input" value={f.location} onChange={set('location')} /></div>
          <div className="sm:col-span-2"><label className="label">About you</label><textarea className="input" rows={3} maxLength={1000} value={f.bio} onChange={set('bio')} /></div>
        </div>
      </div>

      <div className="card">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-bold">Available schedule</h3>
          <div className="flex items-center gap-2">
            <label className="text-sm text-slate-600">Slot length</label>
            <select className="input !w-auto" value={f.slotDuration} onChange={set('slotDuration')}>
              {[15, 20, 30, 45, 60].map((m) => <option key={m} value={m}>{m} min</option>)}
            </select>
            <button type="button" className="btn btn-soft btn-sm" onClick={() => setF({ ...f, schedule: [...f.schedule, { day: 1, startTime: '09:00', endTime: '17:00' }] })}><Plus size={14} /> Add</button>
          </div>
        </div>
        {f.schedule.length === 0 && <p className="text-sm text-amber-700">No schedule set – patients can't book you until you add working hours.</p>}
        <div className="space-y-2">
          {f.schedule.map((s, i) => (
            <div key={i} className="flex flex-wrap items-center gap-2">
              <select className="input !w-40" value={s.day} onChange={(e) => setSlot(i, 'day', e.target.value)}>{DAYS.map((d, idx) => <option key={d} value={idx}>{d}</option>)}</select>
              <input type="time" className="input !w-36" value={s.startTime} onChange={(e) => setSlot(i, 'startTime', e.target.value)} />
              <span className="text-slate-400">to</span>
              <input type="time" className="input !w-36" value={s.endTime} onChange={(e) => setSlot(i, 'endTime', e.target.value)} />
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setF({ ...f, schedule: f.schedule.filter((_, idx) => idx !== i) })} aria-label="Remove"><Trash2 size={14} /></button>
            </div>
          ))}
        </div>
      </div>
      <button className="btn btn-primary" disabled={saving}><Save size={16} /> {saving ? 'Saving...' : 'Save professional profile'}</button>
    </form>
  );
}

export default function DoctorProfilePage() {
  const [tab, setTab] = useState('pro');
  return (
    <>
      <PageHeader title="My profile" subtitle="Keep your profile and availability up to date." />
      <div className="mb-5 inline-flex rounded-xl bg-white p-1 shadow-sm">
        {[['pro', 'Professional & schedule'], ['account', 'Account & picture']].map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${tab === k ? 'bg-primary text-white' : 'text-slate-600'}`}>{l}</button>
        ))}
      </div>
      {tab === 'pro' ? <ProfessionalForm /> : <ProfileForm />}
    </>
  );
}
