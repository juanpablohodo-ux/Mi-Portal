import { useCallback, useEffect, useState } from 'react';
import { AuthPortalView } from './components/AuthPortalView.tsx';
import { PortalBrandLogo } from './components/PortalBrandLogo.tsx';
import { PrivateDashboard } from './components/PrivateDashboard.tsx';
import { apiClient } from './services/apiClient.ts';
import type { PublicUser } from './types/portal.ts';

export default function App() {
  const [user, setUser] = useState<PublicUser | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);

  useEffect(() => {
    let active = true;

    apiClient
      .getCurrentUser()
      .then((res) => {
        if (active) {
          setUser(res.user);
        }
      })
      .catch(() => {
        if (active) {
          setUser(null);
        }
      })
      .finally(() => {
        if (active) {
          setCheckingSession(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const handleLoggedOut = useCallback(() => {
    setUser(null);
  }, []);

  if (checkingSession) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6 gap-4">
        <PortalBrandLogo />
        <p className="text-sm text-slate-500">Verificando sesión en el servidor...</p>
      </div>
    );
  }

  if (!user) {
    return <AuthPortalView onAuthenticated={setUser} />;
  }

  return (
    <PrivateDashboard
      user={user}
      onUserUpdated={setUser}
      onLoggedOut={handleLoggedOut}
    />
  );
}
