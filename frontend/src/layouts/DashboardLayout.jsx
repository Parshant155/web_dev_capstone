import { useState } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import { Menu, LogOut } from 'lucide-react';
import Sidebar from '../components/Sidebar';
import NotificationBell from '../components/NotificationBell';
import Avatar from '../components/Avatar';
import { useAuth } from '../context/AuthContext';

export default function DashboardLayout({ links, role }) {
  const [open, setOpen] = useState(false);
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const doctorPending = role === 'doctor' && user?.doctor?.verificationStatus !== 'approved';

  return (
    <div className="min-h-screen">
      <Sidebar links={links} open={open} onClose={() => setOpen(false)} role={role} />
      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b bg-white/90 px-4 backdrop-blur sm:px-6">
          <button className="rounded-lg p-2 hover:bg-slate-100 lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu"><Menu /></button>
          <p className="hidden text-sm text-slate-500 lg:block">Welcome back, <span className="font-semibold text-ink">{user?.name}</span></p>
          <div className="flex items-center gap-2 sm:gap-3">
            <NotificationBell />
            <div className="hidden items-center gap-2 sm:flex">
              <Avatar name={user?.name} src={user?.avatar} size="h-9 w-9" />
              <div className="leading-tight">
                <p className="text-sm font-semibold">{user?.name}</p>
                <p className="text-xs capitalize text-slate-500">{role}</p>
              </div>
            </div>
            <button className="btn btn-outline btn-sm" onClick={async () => { await logout(); navigate('/login'); }}><LogOut size={14} /> Logout</button>
          </div>
        </header>
        <main className="p-4 sm:p-6">
          {doctorPending && (
            <div className="mb-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
              {user?.doctor?.verificationStatus === 'rejected'
                ? 'Your verification was rejected. Update your profile or contact support.'
                : 'Your profile is awaiting admin verification. Patients can book you only after approval.'}
            </div>
          )}
          <Outlet />
        </main>
      </div>
    </div>
  );
}
