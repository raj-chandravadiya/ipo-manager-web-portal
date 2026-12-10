import React from 'react';
import { Menu } from 'lucide-react';
import { useLocation, Link } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';

interface HeaderProps {
  onOpenMobile?: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onOpenMobile }) => {
  const location = useLocation();
  const { user, refreshProfile } = useAuth();

  const getBreadcrumbs = () => {
    const path = location.pathname;
    if (path.startsWith('/dashboard')) return 'Personal workspace / Dashboard';
    if (path.startsWith('/ipos')) {
      if (path === '/ipos') return 'Personal workspace / IPOs';
      return 'Personal workspace / IPOs / Issue details';
    }
    if (path.startsWith('/demat-accounts')) {
      if (path === '/demat-accounts') return 'Personal workspace / Demate Accounts';
      if (path.includes('/new')) return 'Demate Accounts / Add Demat account';
      return 'Demate Accounts / View details';
    }
    if (path.startsWith('/funding-sources')) {
      if (path === '/funding-sources') return 'Personal workspace / Funding Source';
      if (path.includes('/new')) return 'Funding Source / Add funding source';
      return 'Funding Source / Edit funding source';
    }
    if (path.startsWith('/applications')) {
      if (path === '/applications') return 'Personal workspace / Applications';
      if (path.includes('/new')) return 'Applications / New application';
      if (path.includes('/bulk')) return 'Applications / Bulk applications';
      if (path.includes('/allotment')) return 'Applications / Allotment workspace';
      if (path.includes('/sale')) return 'Applications / Record share sale';
      if (path.includes('/refund')) return 'Applications / Record refund';
      if (path.includes('/settlement')) return 'Applications / Settlement';
      return 'Personal workspace / Applications';
    }
    if (path.startsWith('/profile')) return 'Personal workspace / My Profile';
    return 'Personal workspace';
  };

  const userInitials = user?.name
    ? user.name
        .split(' ')
        .map((n: string) => n[0])
        .slice(0, 2)
        .join('')
    : 'RK';

  return (
    <header className="sticky top-0 md:static h-14 sm:h-16 bg-white border-b border-slate-200/80 px-4 sm:px-8 flex items-center justify-between flex-shrink-0 z-30">
      <div className="flex items-center gap-3">
        <button
          onClick={onOpenMobile}
          className="md:hidden p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100"
          aria-label="Open menu"
        >
          <Menu className="w-5 h-5" />
        </button>
        <span className="text-xs sm:text-sm text-slate-500 font-medium tracking-normal">
          {getBreadcrumbs()}
        </span>
      </div>

      <div className="flex items-center gap-2 sm:gap-3">
        <Link
          to="/profile"
          onClick={() => {
            refreshProfile().catch((err) => {
              console.warn('Profile sync on click failed:', err);
            });
          }}
          className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg hover:bg-slate-50 transition-colors group"
          title="Go to My Profile"
        >
          <div className="w-8 h-8 rounded-full bg-forest-100 border border-forest-300 text-forest-900 font-bold flex items-center justify-center text-xs">
            {userInitials}
          </div>
          <span className="hidden sm:inline text-sm font-semibold text-slate-800 group-hover:text-forest-900 max-w-[160px] truncate">
            {user?.name || 'User'}
          </span>
        </Link>
      </div>
    </header>
  );
};
