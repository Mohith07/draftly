import React, { FC, useEffect } from 'react';
import { Routes as RouterRoutes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';

import { Login, SignUp, LandingPage } from './views';
import { Admin } from './admin';
import { logout } from './utils/auth';

const Logout: FC = () => {
  const navigate = useNavigate();

  useEffect(() => {
    logout();
    navigate('/login', { replace: true });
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

export const Routes: FC = () => (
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
