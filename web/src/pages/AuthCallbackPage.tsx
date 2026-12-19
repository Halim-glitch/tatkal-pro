import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { fetchAuthSession, signOutSession } from '../lib/auth';
import { ROLE_ROUTE_MAP } from '../lib/types';
import { BrandLogo } from '../components/BrandLogo';

export function AuthCallbackPage() {
  const navigate = useNavigate();
  const [message, setMessage] = useState('Completing authentication…');

  useEffect(() => {
    (async () => {
      try {
        const res = await fetchAuthSession();
        if (!res.authenticated || !res.profile) {
          setMessage('Session could not be verified. Redirecting to login…');
          setTimeout(() => navigate('/', { replace: true }), 1400);
          return;
        }
        if (!res.profile.is_active) {
          await signOutSession();
          setMessage('Account is inactive or unavailable. Redirecting…');
          setTimeout(() => navigate('/', { replace: true }), 1400);
          return;
        }
        navigate(ROLE_ROUTE_MAP[res.profile.role], { replace: true });
      } catch {
        setMessage('Session could not be verified. Redirecting to login…');
        setTimeout(() => navigate('/', { replace: true }), 1400);
      }
    })();
  }, [navigate]);

  return (
    <div className="cyber-shell" style={{ display: 'grid', placeItems: 'center', padding: 24 }}>
      <div className="cyber-grid-overlay" />
      <div className="glass-card" style={{ padding: 28, maxWidth: 400, textAlign: 'center' }}>
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 12 }}>
          <BrandLogo height={28} />
        </div>
        <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: 13 }}>{message}</p>
      </div>
    </div>
  );
}
