import React, { FC, useEffect, useState } from 'react';
import { Routes as RouterRoutes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';

import { Login, SignUp, LandingPage } from './views';
import { Admin } from './admin';
import { bootstrapSession, logoutAndRevoke } from './utils/auth';

const Logout: FC = () => {
  const navigate = useNavigate();

  useEffect(() => {
    void logoutAndRevoke().finally(() => {
      navigate('/login', { replace: true });
    });
  }, [navigate]);

  return null;
};

const AdminLoginRedirect: FC = () => {
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const rawNext = params.get('next');
  const next = rawNext && rawNext.startsWith('/') && rawNext !== '/admin/login' ? rawNext : '/admin';
  const target = `/login?next=${encodeURIComponent(next)}`;
  return <Navigate to={target} replace />;
};

export const Routes: FC = () => {
  const [bootstrapped, setBootstrapped] = useState(false);

  useEffect(() => {
    let active = true;
    void bootstrapSession().finally(() => {
      if (active) {
        setBootstrapped(true);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  if (!bootstrapped) {
    return null;
  }

  return (
    <RouterRoutes>
      <Route path="/admin/login" element={<AdminLoginRedirect />} />
      <Route path="/admin/*" element={<Admin />} />
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<SignUp />} />
      <Route path="/logout" element={<Logout />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </RouterRoutes>
  );
};
