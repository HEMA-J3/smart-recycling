import React, { useEffect, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, ScanLine, AlertTriangle, Route, Truck, BookOpen,
  MapPin, MessageSquareText, Trophy, ShoppingBag, BarChart3, TrendingUp,
  ShieldCheck, UserCircle, LogOut, Bell, Menu, X, Leaf, CheckCheck
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';

interface NotificationItem {
  id: number;
  title: string;
  message: string;
  type: string;
  link: string;
  is_read: number;
  created_at: string;
}

export function Layout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const loadNotifications = async () => {
    if (!user) return;
    try {
      const data = await apiFetch<{ notifications: NotificationItem[]; unreadCount: number }>('/notifications');
      setNotifications(data.notifications);
      setUnreadCount(data.unreadCount);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadNotifications();
    const timer = setInterval(loadNotifications, 20000);
    return () => clearInterval(timer);
  }, [user?.id]);

  const markRead = async (id: number, link?: string) => {
    try {
      await apiFetch(`/notifications/${id}/read`, { method: 'PATCH' });
      await loadNotifications();
      setNotifOpen(false);
      if (link) navigate(link);
    } catch {
      // ignore
    }
  };

  const markAllRead = async () => {
    try {
      await apiFetch('/notifications/read-all', { method: 'POST' });
      await loadNotifications();
    } catch {
      // ignore
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  const navItems = [
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['public_user', 'collection_worker', 'facility_manager', 'admin'] },
    { to: '/scanner', label: 'AI Waste Scanner', icon: ScanLine, roles: ['public_user', 'collection_worker', 'facility_manager', 'admin'] },
    { to: '/complaints', label: 'Report Waste Issue', icon: AlertTriangle, roles: ['public_user', 'collection_worker', 'facility_manager', 'admin'] },
    { to: '/tracker', label: 'Lifecycle Tracker', icon: Route, roles: ['public_user', 'collection_worker', 'facility_manager', 'admin'] },
    { to: '/collections', label: 'Waste Collection', icon: Truck, roles: ['public_user', 'collection_worker', 'facility_manager', 'admin'] },
    { to: '/guide', label: 'Disposal Guide', icon: BookOpen, roles: ['public_user', 'collection_worker', 'facility_manager', 'admin'] },
    { to: '/facilities', label: 'Recycling Centres', icon: MapPin, roles: ['public_user', 'collection_worker', 'facility_manager', 'admin'] },
    { to: '/assistant', label: 'AI Assistant', icon: MessageSquareText, roles: ['public_user', 'collection_worker', 'facility_manager', 'admin'] },
    { to: '/challenges', label: 'Challenges & Rewards', icon: Trophy, roles: ['public_user', 'collection_worker', 'facility_manager', 'admin'] },
    { to: '/marketplace', label: 'Reuse Marketplace', icon: ShoppingBag, roles: ['public_user', 'collection_worker', 'facility_manager', 'admin'] },
    { to: '/impact', label: 'Impact Calculator', icon: BarChart3, roles: ['public_user', 'collection_worker', 'facility_manager', 'admin'] },
    { to: '/predictions', label: 'Waste Predictions', icon: TrendingUp, roles: ['admin', 'facility_manager'] },
    { to: '/admin', label: 'Admin Authority', icon: ShieldCheck, roles: ['admin'] }
  ].filter(item => user && item.roles.includes(user.role));

  const roleLabels: Record<string, string> = {
    public_user: 'Community Member',
    collection_worker: 'Collection Worker',
    facility_manager: 'Facility Manager',
    admin: 'Community Admin'
  };

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/40 z-30 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside className={`fixed lg:static inset-y-0 left-0 z-40 w-64 bg-emerald-950 text-emerald-50 flex flex-col transition-transform duration-200 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}>
        <div className="h-16 px-5 flex items-center justify-between border-b border-emerald-900">
          <Link to="/" className="flex items-center gap-2.5 font-bold text-lg tracking-tight text-white">
            <span className="w-8 h-8 rounded-lg bg-emerald-600 flex items-center justify-center">
              <Leaf className="w-5 h-5 text-white" />
            </span>
            <span>Smart Recycling</span>
          </Link>
          <button className="lg:hidden text-emerald-200" onClick={() => setSidebarOpen(false)}>
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-1">
          {navItems.map(item => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-emerald-700 text-white shadow-sm'
                      : 'text-emerald-200 hover:bg-emerald-900/70 hover:text-white'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="p-3 border-t border-emerald-900 space-y-1">
          <NavLink
            to="/profile"
            onClick={() => setSidebarOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                isActive ? 'bg-emerald-700 text-white' : 'text-emerald-200 hover:bg-emerald-900/70'
              }`
            }
          >
            <UserCircle className="w-4 h-4 shrink-0" />
            <div className="truncate">
              <div className="text-white text-xs font-semibold truncate">{user?.name}</div>
              <div className="text-emerald-300 text-[11px]">{user ? roleLabels[user.role] : ''}</div>
            </div>
          </NavLink>
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium text-emerald-200 hover:bg-red-900/40 hover:text-red-200 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-slate-200 px-4 lg:px-8 flex items-center justify-between sticky top-0 z-20">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="text-sm font-medium text-slate-500 hidden sm:inline">
              Community Waste Management & Sustainability Platform
            </span>
          </div>

          <div className="flex items-center gap-4">
            <div className="hidden sm:flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
              <Trophy className="w-3.5 h-3.5 text-emerald-600" />
              <span>{user?.points ?? 0} Verified Pts</span>
            </div>

            {/* Notification Bell */}
            <div className="relative">
              <button
                onClick={() => setNotifOpen(!notifOpen)}
                className="relative p-2 rounded-lg text-slate-600 hover:bg-slate-100 transition-colors"
                aria-label="Notifications"
              >
                <Bell className="w-5 h-5" />
                {unreadCount > 0 && (
                  <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-xl shadow-xl border border-slate-200 z-50 overflow-hidden">
                  <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50">
                    <span className="font-semibold text-sm text-slate-800">Notifications</span>
                    {unreadCount > 0 && (
                      <button
                        onClick={markAllRead}
                        className="text-xs text-emerald-700 hover:underline flex items-center gap-1 font-medium"
                      >
                        <CheckCheck className="w-3.5 h-3.5" /> Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                    {notifications.length === 0 ? (
                      <div className="p-6 text-center text-sm text-slate-500">No notifications yet.</div>
                    ) : (
                      notifications.map(n => (
                        <button
                          key={n.id}
                          onClick={() => markRead(n.id, n.link)}
                          className={`w-full text-left px-4 py-3 hover:bg-slate-50 transition-colors ${!n.is_read ? 'bg-emerald-50/50' : ''}`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-xs font-semibold text-slate-900">{n.title}</span>
                            {!n.is_read && <span className="w-2 h-2 rounded-full bg-emerald-600 mt-1 shrink-0" />}
                          </div>
                          <p className="text-xs text-slate-600 mt-0.5 line-clamp-2">{n.message}</p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
