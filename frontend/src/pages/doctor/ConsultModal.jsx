import { useState } from 'react';
import toast from 'react-hot-toast';
import { Plus, Trash2 } from 'lucide-react';
import Modal from '../../components/Modal';
import api, { errMsg } from '../../services/api';

const blank = { name: '', dosage: '', frequency: '', duration: '', instructions: '' };

// Add diagnosis + digital prescription for an appointment, optionally mark it completed
export default function ConsultModal({ appointment, onClose, onSaved }) {
  const [diagnosis, setDiagnosis] = useState('');
  const [notes, setNotes] = useState('');
  const [meds, setMeds] = useState([{ ...blank }]);
  const [complete, setComplete] = useState(appointment.status === 'confirmed');
  const [saving, setSaving] = useState(false);

  const setMed = (i, k, v) => setMeds(meds.map((m, idx) => (idx === i ? { ...m, [k]: v } : m)));

  const submit = async (e) => {
    e.preventDefault();
    const medicines = meds.filter((m) => m.name.trim());
    if (!diagnosis.trim()) return toast.error('Diagnosis is required');
    setSaving(true);
    try {
      await api.put(`/appointments/${appointment._id}/diagnosis`, { diagnosis, notes });
      if (medicines.length) await api.post('/prescriptions', { appointmentId: appointment._id, diagnosis, medicines, notes });
      if (complete && appointment.status === 'confirmed') await api.patch(`/appointments/${appointment._id}/status`, { status: 'completed' });
      toast.success('Consultation saved');
      onSaved();
      onClose();
    } catch (err) { toast.error(errMsg(err)); } finally { setSaving(false); }
  };

  return (
    <Modal open onClose={onClose} title={`Consultation – ${appointment.patient?.name || 'Patient'}`} wide>
      <form onSubmit={submit} className="space-y-4">
        <div><label className="label">Diagnosis *</label><input className="input" value={diagnosis} onChange={(e) => setDiagnosis(e.target.value)} required /></div>
        <div><label className="label">Doctor's notes</label><textarea className="input" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} /></div>

        <div>
          <div className="mb-2 flex items-center justify-between">
            <label className="label !mb-0">Prescription (optional)</label>
            <button type="button" className="btn btn-soft btn-sm" onClick={() => setMeds([...meds, { ...blank }])}><Plus size={14} /> Add medicine</button>
          </div>
          <div className="space-y-3">
            {meds.map((m, i) => (
              <div key={i} className="grid gap-2 rounded-xl border p-3 sm:grid-cols-12">
                <input className="input sm:col-span-4" placeholder="Medicine name" value={m.name} onChange={(e) => setMed(i, 'name', e.target.value)} />
                <input className="input sm:col-span-2" placeholder="Dosage" value={m.dosage} onChange={(e) => setMed(i, 'dosage', e.target.value)} />
                <input className="input sm:col-span-3" placeholder="Frequency (1-0-1)" value={m.frequency} onChange={(e) => setMed(i, 'frequency', e.target.value)} />
                <input className="input sm:col-span-2" placeholder="Duration" value={m.duration} onChange={(e) => setMed(i, 'duration', e.target.value)} />
                <button type="button" className="btn btn-outline btn-sm sm:col-span-1" onClick={() => setMeds(meds.filter((_, idx) => idx !== i))} disabled={meds.length === 1} aria-label="Remove"><Trash2 size={14} /></button>
                <input className="input sm:col-span-12" placeholder="Instructions (after food, etc.)" value={m.instructions} onChange={(e) => setMed(i, 'instructions', e.target.value)} />
              </div>
            ))}
          </div>
        </div>

        {appointment.status === 'confirmed' && (
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={complete} onChange={(e) => setComplete(e.target.checked)} /> Mark appointment as completed</label>
        )}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-outline" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={saving}>{saving ? 'Saving...' : 'Save consultation'}</button>
        </div>
      </form>
    </Modal>
  );
}
