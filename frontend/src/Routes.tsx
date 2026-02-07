import React, { FC, useEffect } from 'react';
import { Routes as RouterRoutes, Route, Navigate, useNavigate } from 'react-router-dom';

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

export const Routes: FC = () => (
  <RouterRoutes>
    <Route path="/admin/*" element={<Admin />} />
    <Route path="/" element={<LandingPage />} />
    <Route path="/login" element={<Login />} />
    <Route path="/signup" element={<SignUp />} />
    <Route path="/logout" element={<Logout />} />
    <Route path="*" element={<Navigate to="/" replace />} />
  </RouterRoutes>
);
