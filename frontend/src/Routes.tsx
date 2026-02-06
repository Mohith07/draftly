import React, { FC, useEffect } from 'react';
import { Routes as RouterRoutes, Route, Navigate, useNavigate } from 'react-router-dom';

import { Home, Login, SignUp, Protected, PrivateRoute, LandingPage } from './views';
import { Admin } from './admin';
import { logout } from './utils/auth';
import { TeamsPage } from './devmetrics/components/pages/TeamsPage';
import { ReposPage } from './devmetrics/components/pages/ReposPage';
import { FeaturesPage } from './devmetrics/components/pages/FeaturesPage';
import { CodeMetricsPage } from './devmetrics/components/pages/CodeMetricsPage';
import { DependencyMetricsPage } from './devmetrics/components/pages/DependencyMetricsPage';
import { EngineersScoringPage } from './devmetrics/components/pages/EngineersScoringPage';

const Logout: FC = () => {
  const navigate = useNavigate();

  useEffect(() => {
    logout();
    navigate('/', { replace: true });
  }, [navigate]);

  return null;
};

const LandingRoute: FC = () => {
  const navigate = useNavigate();

  return <LandingPage onLogin={() => navigate('/login')} />;
};

export const Routes: FC = () => (
  <RouterRoutes>
    <Route path="/admin/*" element={<Admin />} />
    <Route path="/" element={<LandingRoute />} />
    <Route path="/landing" element={<LandingRoute />} />
    <Route path="/login" element={<Login />} />
    <Route path="/signup" element={<SignUp />} />
    <Route path="/logout" element={<Logout />} />
    <Route
      path="/protected"
      element={(
        <PrivateRoute>
          <Protected />
        </PrivateRoute>
      )}
    />
    <Route element={<Home />}>
      <Route path="/teams" element={<TeamsPage />} />
      <Route path="/repos" element={<ReposPage />} />
      <Route path="/features" element={<FeaturesPage />} />
      <Route path="/code-metrics" element={<CodeMetricsPage />} />
      <Route path="/dependency-metrics" element={<DependencyMetricsPage />} />
      <Route path="/engineers-scoring" element={<EngineersScoringPage />} />
    </Route>
    <Route path="*" element={<Navigate to="/" replace />} />
  </RouterRoutes>
);
