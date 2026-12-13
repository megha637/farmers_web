import { useCallback, useEffect, useState } from 'react';
import { getSupabaseClient } from './lib/supabase';
import { getCurrentProfile, signOutUser } from './lib/marketData';
import type { Profile, UserRole } from './types/database';
import { Navbar, type ActiveView } from './components/Navbar';
import { AuthPage } from './components/AuthPage';
import { FarmerDashboard, type FarmerTab } from './components/FarmerDashboard';
import { BuyerMarketplace } from './components/BuyerMarketplace';
import { BuyerOrders } from './components/BuyerOrders';

export default function App() {
  const [initializing, setInitializing] = useState(true);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [activeView, setActiveView] = useState<ActiveView>('marketplace');
  const [authPreferredRole, setAuthPreferredRole] = useState<UserRole>('buyer');
  const [authPromptNotice, setAuthPromptNotice] = useState<string | null>(null);
  const [pendingOrdersCount, setPendingOrdersCount] = useState(0);

  const syncSession = useCallback(async () => {
    try {
      const current = await getCurrentProfile();
      setProfile(current);
      if (current?.role === 'farmer') {
        setActiveView((prev) =>
          prev === 'auth' ? 'farmer-crops' : prev
        );
      } else if (current?.role === 'buyer') {
        setActiveView((prev) => (prev === 'auth' ? 'marketplace' : prev));
      }
    } catch {
      setProfile(null);
    } finally {
      setInitializing(false);
    }
  }, []);

  useEffect(() => {
    void syncSession();

    const supabase = getSupabaseClient();
    if (!supabase) return;

    const { data: authListener } = supabase.auth.onAuthStateChange(() => {
      void syncSession();
    });

    return () => {
      authListener.subscription.unsubscribe();
    };
  }, [syncSession]);

  const handleNavigate = (view: ActiveView, preferredRole?: UserRole) => {
    if (view === 'auth') {
      setAuthPreferredRole(preferredRole || 'buyer');
      setAuthPromptNotice(null);
    }
    setActiveView(view);
  };

  const handleSignOut = async () => {
    await signOutUser();
    setProfile(null);
    setPendingOrdersCount(0);
    setActiveView('marketplace');
  };

  const handleAuthSuccess = (loadedProfile: Profile) => {
    setProfile(loadedProfile);
    setAuthPromptNotice(null);
    if (loadedProfile.role === 'farmer') {
      setActiveView('farmer-crops');
    } else {
      setActiveView('marketplace');
    }
  };

  if (initializing) {
    return (
      <div className="min-h-screen bg-[#F6F7F4] flex items-center justify-center p-6">
        <div className="bg-white border border-[#DCE3D8] rounded-xl px-8 py-6 text-center space-y-2">
          <div className="w-7 h-7 border-2 border-[#1B5E3A] border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm font-medium text-[#4C5B50]">
            Loading Local Farmer Market...
          </p>
        </div>
      </div>
    );
  }

  const farmerTab: FarmerTab =
    activeView === 'farmer-add-crop'
      ? 'add-crop'
      : activeView === 'farmer-orders'
        ? 'orders'
        : 'crops';

  return (
    <div className="min-h-screen bg-[#F6F7F4] text-[#18221B] flex flex-col">
      <Navbar
        profile={profile}
        activeView={activeView}
        onNavigate={handleNavigate}
        onSignOut={handleSignOut}
        pendingOrdersCount={pendingOrdersCount}
      />

      <main className="flex-1">
        {activeView === 'auth' ? (
          <AuthPage
            initialRole={authPreferredRole}
            promptNotice={authPromptNotice}
            onAuthSuccess={handleAuthSuccess}
            onBackToMarketplace={() => {
              setAuthPromptNotice(null);
              setActiveView('marketplace');
            }}
          />
        ) : profile?.role === 'farmer' &&
          (activeView === 'farmer-crops' ||
            activeView === 'farmer-add-crop' ||
            activeView === 'farmer-orders') ? (
          <FarmerDashboard
            profile={profile}
            activeTab={farmerTab}
            onTabChange={(tab) => {
              if (tab === 'add-crop') setActiveView('farmer-add-crop');
              else if (tab === 'orders') setActiveView('farmer-orders');
              else setActiveView('farmer-crops');
            }}
            onPendingOrdersCountChange={setPendingOrdersCount}
          />
        ) : activeView === 'my-orders' && profile ? (
          <BuyerOrders
            buyerProfile={profile}
            onBrowseMarketplace={() => setActiveView('marketplace')}
          />
        ) : (
          <BuyerMarketplace
            buyerProfile={profile}
            onNavigateToOrders={() => {
              if (profile) {
                setActiveView('my-orders');
              } else {
                setAuthPreferredRole('buyer');
                setAuthPromptNotice('Sign in or register to view your orders.');
                setActiveView('auth');
              }
            }}
            onRequireBuyerSignIn={(cropName) => {
              setAuthPreferredRole('buyer');
              setAuthPromptNotice(
                `Sign in or create a Buyer account to place an order for ${cropName}.`
              );
              setActiveView('auth');
            }}
            onSellCropsClick={() => {
              setAuthPreferredRole('farmer');
              setAuthPromptNotice(null);
              setActiveView('auth');
            }}
          />
        )}
      </main>

      <footer className="border-t border-[#DFE5DC] bg-white mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#526056]">
          <span>Local Farmer Market Information System</span>
          <span>Direct Farm-to-Buyer Harvest Exchange</span>
        </div>
      </footer>
    </div>
  );
}
