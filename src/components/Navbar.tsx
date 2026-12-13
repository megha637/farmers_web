import { useState } from 'react';
import { Menu, X, MapPin, LogOut, LogIn } from 'lucide-react';
import type { Profile } from '../types/database';

export type ActiveView =
  | 'marketplace'
  | 'my-orders'
  | 'farmer-crops'
  | 'farmer-add-crop'
  | 'farmer-orders'
  | 'auth';

interface NavbarProps {
  profile: Profile | null;
  activeView: ActiveView;
  onNavigate: (view: ActiveView, preferredAuthRole?: 'farmer' | 'buyer') => void;
  onSignOut: () => void;
  pendingOrdersCount?: number;
}

export function Navbar({
  profile,
  activeView,
  onNavigate,
  onSignOut,
  pendingOrdersCount = 0,
}: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems: Array<{
    id: ActiveView;
    label: string;
    roleHint?: 'farmer' | 'buyer';
  }> = !profile
    ? [
        { id: 'marketplace', label: 'Marketplace' },
        { id: 'auth', label: 'Sell Crops', roleHint: 'farmer' },
        { id: 'auth', label: 'My Orders', roleHint: 'buyer' },
      ]
    : profile.role === 'farmer'
      ? [
          { id: 'farmer-crops', label: 'My Crops' },
          { id: 'farmer-add-crop', label: 'Add Crop' },
          {
            id: 'farmer-orders',
            label:
              pendingOrdersCount > 0
                ? `Incoming Orders (${pendingOrdersCount})`
                : 'Incoming Orders',
          },
          { id: 'marketplace', label: 'Marketplace' },
        ]
      : [
          { id: 'marketplace', label: 'Marketplace' },
          { id: 'my-orders', label: 'My Orders' },
        ];

  const handleNavClick = (
    view: ActiveView,
    roleHint?: 'farmer' | 'buyer'
  ) => {
    onNavigate(view, roleHint);
    setMobileOpen(false);
  };

  return (
    <div className="sticky top-0 z-30 bg-white">
      <header className="border-b border-[#DFE5DC]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() =>
              handleNavClick(
                profile?.role === 'farmer' ? 'farmer-crops' : 'marketplace'
              )
            }
            className="font-display text-lg font-bold tracking-tight text-[#18221B] whitespace-nowrap shrink-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B5E3A] rounded"
          >
            Local Farmer Market
          </button>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7"
          >
            {navItems.map((item) => {
              const isActive =
                activeView === item.id &&
                (item.id !== 'auth' || false);
              return (
                <button
                  key={`${item.id}-${item.label}`}
                  type="button"
                  onClick={() => handleNavClick(item.id, item.roleHint)}
                  className={`py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                    isActive
                      ? 'text-[#1B5E3A] border-[#1B5E3A] font-semibold'
                      : 'text-[#526056] border-transparent hover:text-[#18221B]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            {profile ? (
              <button
                type="button"
                onClick={onSignOut}
                className="hidden md:inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#18221B] bg-[#F1F4EF] hover:bg-[#E3E9DF] rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Sign Out</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleNavClick('auth', 'buyer')}
                className="hidden md:inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#1B5E3A] hover:bg-[#14472C] rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Sign In</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileOpen}
              className="md:hidden p-2 rounded-lg text-[#2A382E] hover:bg-[#F1F4EF]"
            >
              {mobileOpen ? (
                <X className="w-5 h-5" aria-hidden="true" />
              ) : (
                <Menu className="w-5 h-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div className="md:hidden border-t border-[#DFE5DC] bg-white px-4 py-3 space-y-1">
            {navItems.map((item) => {
              const isActive = activeView === item.id;
              return (
                <button
                  key={`${item.id}-${item.label}`}
                  type="button"
                  onClick={() => handleNavClick(item.id, item.roleHint)}
                  className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium ${
                    isActive
                      ? 'bg-[#E9F2EC] text-[#1B5E3A] font-semibold'
                      : 'text-[#425046] hover:bg-[#F6F7F4]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
            <div className="pt-2 border-t border-[#EAEFEA]">
              {profile ? (
                <button
                  type="button"
                  onClick={onSignOut}
                  className="w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-[#9B2226] hover:bg-[#FCEAEA]"
                >
                  Sign Out
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleNavClick('auth', 'buyer')}
                  className="w-full text-left px-3 py-2.5 rounded-lg text-sm font-semibold text-[#1B5E3A] hover:bg-[#E9F2EC]"
                >
                  Sign In / Register
                </button>
              )}
            </div>
          </div>
        )}
      </header>

      {profile && (
        <div className="bg-[#F4F6F1] border-b border-[#E3E8DF]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-x-6 gap-y-1 text-xs text-[#4C5B50]">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-[#18221B]">{profile.full_name}</span>
              <span aria-hidden="true">·</span>
              <span className="font-semibold text-[#1B5E3A]">
                {profile.role === 'farmer' ? 'Farmer Account' : 'Buyer Account'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-[#8C5A2B] shrink-0" aria-hidden="true" />
                <span>
                  {[profile.village, profile.district, profile.state]
                    .filter(Boolean)
                    .join(', ')}{' '}
                  {profile.pincode ? `· PIN ${profile.pincode}` : ''}
                </span>
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
