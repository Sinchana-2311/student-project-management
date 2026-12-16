import { LogOut, Menu } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

interface NavbarProps {
  title: string;
  onOpenMobileMenu: () => void;
}

export function Navbar({ title, onOpenMobileMenu }: NavbarProps) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-[#E8E8E5] bg-[#FAFAF9] px-4 sm:px-6">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-[#E8E8E5] bg-white text-[#252525] hover:bg-[#F7F7F5] lg:hidden"
        >
          <Menu className="h-4 w-4" />
        </button>
        <h1 className="truncate font-display text-sm font-semibold text-[#252525] sm:text-base">
          {title}
        </h1>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        {user && (
          <Link
            to="/profile"
            className="hidden text-xs font-medium text-[#777777] hover:text-[#252525] sm:inline whitespace-nowrap"
          >
            {user.email}
          </Link>
        )}
        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex items-center gap-1.5 rounded-md border border-[#E8E8E5] bg-white px-3 py-1.5 text-xs font-medium text-[#252525] hover:bg-[#F7F7F5] whitespace-nowrap shrink-0"
        >
          <LogOut className="h-3.5 w-3.5 text-[#777777]" />
          <span>Sign out</span>
        </button>
      </div>
    </header>
  );
}
