import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  TrendingUp,
  LayoutDashboard,
  Building2,
  Users2,
  WalletCards,
  FileText,
  UserCheck,
  X,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { cn } from '@/utils/cn';

interface SidebarProps {
  onCloseMobile?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ onCloseMobile }) => {
  const { user, refreshProfile } = useAuth();

  const navItems = [
    { name: 'Dashboard', to: '/dashboard', icon: LayoutDashboard },
    { name: 'IPOs', to: '/ipos', icon: Building2 },
    { name: 'Demate Accounts', to: '/demat-accounts', icon: Users2 },
    { name: 'Funding Source', to: '/funding-sources', icon: WalletCards },
    { name: 'Applications', to: '/applications', icon: FileText },
    { name: 'My Profile', to: '/profile', icon: UserCheck },
  ];

  return (
    <aside className="w-64 flex-shrink-0 bg-white border-r border-slate-200/80 flex flex-col h-full select-none">
      <div className="h-16 flex items-center justify-between px-6 border-b border-slate-100">
        <NavLink to="/dashboard" className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-forest-800 flex items-center justify-center text-white shadow-sm">
            <TrendingUp className="w-5 h-5" />
          </div>
          <span className="font-bold text-lg text-forest-900 tracking-tight">IPO Manager</span>
        </NavLink>
        {onCloseMobile && (
          <button
            onClick={onCloseMobile}
            className="md:hidden p-1 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      <nav className="flex-1 px-3 py-6 space-y-1.5 overflow-y-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => {
                onCloseMobile?.();
                if (item.to === '/profile') {
                  refreshProfile().catch((err) => {
                    console.warn('Profile sync on click failed:', err);
                  });
                }
              }}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-all duration-150 relative group',
                  isActive
                    ? 'bg-forest-100 text-forest-900 font-semibold shadow-sm'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                )
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <div className="absolute left-0 top-1.5 bottom-1.5 w-1 bg-forest-800 rounded-r-full" />
                  )}
                  <Icon
                    className={cn(
                      'w-4 h-4 transition-colors',
                      isActive ? 'text-forest-800' : 'text-slate-400 group-hover:text-slate-600'
                    )}
                  />
                  <span>{item.name}</span>
                </>
              )}
            </NavLink>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-100">
        <NavLink
          to="/profile"
          onClick={() => {
            onCloseMobile?.();
            refreshProfile().catch((err) => {
              console.warn('Profile sync on click failed:', err);
            });
          }}
          className="flex items-center gap-3 p-2 rounded-lg hover:bg-slate-50 transition-colors group"
        >
          <div className="w-9 h-9 rounded-full bg-forest-100 border border-forest-300 text-forest-900 font-bold flex items-center justify-center text-xs">
            {user?.name
              ? user.name
                  .split(' ')
                  .map((n: string) => n[0])
                  .slice(0, 2)
                  .join('')
              : 'RK'}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-slate-800 truncate group-hover:text-forest-900">
              {user?.name || 'User'}
            </p>
          </div>
        </NavLink>
      </div>
    </aside>
  );
};
