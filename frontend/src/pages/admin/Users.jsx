import { useState } from 'react';
import toast from 'react-hot-toast';
import { Search, Trash2, UserX, UserCheck, Users as UsersIcon } from 'lucide-react';
import useFetch from '../../hooks/useFetch';
import useDebounce from '../../hooks/useDebounce';
import api, { errMsg } from '../../services/api';
import Loader from '../../components/Loader';
import EmptyState from '../../components/EmptyState';
import Pagination from '../../components/Pagination';
import PageHeader from '../../components/PageHeader';
import StatusBadge from '../../components/StatusBadge';
import Avatar from '../../components/Avatar';
import { useAuth } from '../../context/AuthContext';
import { fmtDate } from '../../services/utils';

// role="patient" => Manage patients; no role => Manage all user accounts
export default function AdminUsers({ role }) {
  const { user: me } = useAuth();
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [page, setPage] = useState(1);
  const d = useDebounce(search);
  const effectiveRole = role || roleFilter;
  const { data, loading, error, pagination, reload } = useFetch(
    () => api.get('/admin/users', { params: { search: d, role: effectiveRole, page, limit: 10 } }),
    [d, effectiveRole, page]
  );
  const list = data || [];

  const toggle = async (u) => {
    try {
      await api.patch(`/admin/users/${u._id}/status`, { isActive: !u.isActive });
      toast.success(u.isActive ? 'User deactivated' : 'User activated');
      reload();
    } catch (e) { toast.error(errMsg(e)); }
  };
  const remove = async (u) => {
    if (!window.confirm(`Delete ${u.name}? This also removes their related data.`)) return;
    try { await api.delete(`/admin/users/${u._id}`); toast.success('User deleted'); reload(); } catch (e) { toast.error(errMsg(e)); }
  };

  return (
    <>
      <PageHeader title={role === 'patient' ? 'Manage patients' : 'Manage user accounts'} subtitle="Search, activate, deactivate or remove accounts." />
      <div className="card mb-5 flex flex-wrap gap-3">
        <div className="relative min-w-[220px] flex-1"><Search size={16} className="absolute left-3 top-3 text-slate-400" />
          <input className="input pl-9" placeholder="Search name or email" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} /></div>
        {!role && (
          <select className="input !w-44" value={roleFilter} onChange={(e) => { setRoleFilter(e.target.value); setPage(1); }}>
            <option value="">All roles</option><option value="patient">Patients</option><option value="doctor">Doctors</option><option value="admin">Admins</option>
          </select>
        )}
      </div>
      {loading ? <Loader /> : error && !data ? <EmptyState icon={UsersIcon} title="Could not load users" text={error} /> : list.length === 0 ? <EmptyState icon={UsersIcon} title="No users found" /> : (
        <>
          <div className="card overflow-x-auto p-0">
            <table className="w-full">
              <thead className="border-b bg-slate-50"><tr><th className="th">User</th><th className="th">Role</th><th className="th">Phone</th><th className="th">Joined</th><th className="th">Status</th><th className="th" /></tr></thead>
              <tbody className="divide-y">
                {list.map((u) => (
                  <tr key={u._id} className="hover:bg-slate-50">
                    <td className="td"><div className="flex items-center gap-3"><Avatar name={u.name} src={u.avatar} size="h-9 w-9" /><div><p className="font-semibold">{u.name}</p><p className="text-xs text-slate-500">{u.email}</p></div></div></td>
                    <td className="td capitalize">{u.role}</td>
                    <td className="td">{u.phone || '-'}</td>
                    <td className="td">{fmtDate(u.createdAt)}</td>
                    <td className="td"><StatusBadge status={u.isActive ? 'active' : 'inactive'} /></td>
                    <td className="td">
                      {u._id !== me?._id && u.role !== 'admin' && (
                        <div className="flex justify-end gap-2">
                          <button className="btn btn-outline btn-sm" onClick={() => toggle(u)}>{u.isActive ? <><UserX size={14} /> Deactivate</> : <><UserCheck size={14} /> Activate</>}</button>
                          <button className="btn btn-outline btn-sm text-red-600" onClick={() => remove(u)} aria-label="Delete"><Trash2 size={14} /></button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination pagination={pagination} onPage={setPage} />
        </>
      )}
    </>
  );
}
