import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { isAuthenticated, readAuthToken } from '../lib/auth';
import { getMe } from '../lib/api';

export function useAuthCheck(redirectTo = '/') {
  const navigate = useNavigate();

  useEffect(() => {
    const checkAuth = async () => {
      if (!isAuthenticated() || !readAuthToken()) {
        navigate(redirectTo, { replace: true });
        return;
      }

      try {
        await getMe();
      } catch (error) {
        // Token invalid or expired
        navigate(redirectTo, { replace: true });
      }
    };

    checkAuth();
  }, [navigate, redirectTo]);
}
