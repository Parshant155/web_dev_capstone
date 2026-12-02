import { useState, useRef } from 'react';
import toast from 'react-hot-toast';
import { Camera, Save, Lock } from 'lucide-react';
import Avatar from './Avatar';
import api, { errMsg } from '../services/api';
import { useAuth } from '../context/AuthContext';

// Shared account settings for every role (personal info, avatar, password)
export default function ProfileForm({ showMedical = false }) {
  const { user, setUser } = useAuth();
  const [form, setForm] = useState({
    name: user?.name || '', phone: user?.phone || '', gender: user?.gender || '',
    dob: user?.dob ? user.dob.slice(0, 10) : '', address: user?.address || '', bloodGroup: user?.bloodGroup || '',
  });
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '' });
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef();
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { data } = await api.put('/users/profile', form);
      setUser((u) => ({ ...u, ...data.data }));
      toast.success('Profile updated');
    } catch (err) { toast.error(errMsg(err)); } finally { setSaving(false); }
  };

  const upload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) return toast.error('Image must be under 2 MB');
    const fd = new FormData();
    fd.append('avatar', file);
    setUploading(true);
    try {
      const { data } = await api.post('/users/avatar', fd);
      setUser((u) => ({ ...u, ...data.data }));
      toast.success('Profile picture updated');
    } catch (err) { toast.error(errMsg(err)); } finally { setUploading(false); e.target.value = ''; }
  };

  const changePw = async (e) => {
    e.preventDefault();
    try {
      await api.put('/users/password', pw);
      toast.success('Password changed');
      setPw({ currentPassword: '', newPassword: '' });
    } catch (err) { toast.error(errMsg(err)); }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="card flex flex-col items-center text-center">
        <Avatar name={user?.name} src={user?.avatar} size="h-28 w-28" text="text-3xl" />
        <h3 className="mt-3 font-bold">{user?.name}</h3>
        <p className="text-sm capitalize text-slate-500">{user?.role} • {user?.email}</p>
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={upload} />
        <button className="btn btn-soft mt-4" disabled={uploading} onClick={() => fileRef.current.click()}>
          <Camera size={16} /> {uploading ? 'Uploading...' : 'Change picture'}
        </button>
      </div>

      <div className="space-y-6 lg:col-span-2">
        <form onSubmit={save} className="card">
          <h3 className="mb-4 font-bold">Personal information</h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <div><label className="label">Full name</label><input className="input" value={form.name} onChange={set('name')} required /></div>
            <div><label className="label">Phone</label><input className="input" value={form.phone} onChange={set('phone')} placeholder="+91 98765 43210" /></div>
            <div><label className="label">Gender</label>
              <select className="input" value={form.gender} onChange={set('gender')}>
                <option value="">Select</option><option value="male">Male</option><option value="female">Female</option><option value="other">Other</option>
              </select>
            </div>
            <div><label className="label">Date of birth</label><input type="date" className="input" value={form.dob} onChange={set('dob')} /></div>
            {showMedical && (
              <div><label className="label">Blood group</label>
                <select className="input" value={form.bloodGroup} onChange={set('bloodGroup')}>
                  <option value="">Select</option>{['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((b) => <option key={b}>{b}</option>)}
                </select>
              </div>
            )}
            <div className={showMedical ? '' : 'sm:col-span-2'}><label className="label">Address</label><input className="input" value={form.address} onChange={set('address')} /></div>
          </div>
          <button className="btn btn-primary mt-5" disabled={saving}><Save size={16} /> {saving ? 'Saving...' : 'Save changes'}</button>
        </form>

        <form onSubmit={changePw} className="card">
          <h3 className="mb-4 font-bold">Change password</h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <div><label className="label">Current password</label><input type="password" className="input" value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} required /></div>
            <div><label className="label">New password</label><input type="password" className="input" minLength={8} value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} required /></div>
          </div>
          <button className="btn btn-outline mt-5"><Lock size={16} /> Update password</button>
        </form>
      </div>
    </div>
  );
}
