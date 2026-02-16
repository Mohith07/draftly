import React, { FC, ReactElement } from 'react';
import { Navigate, useLocation } from 'react-router-dom';

import { isAuthenticated } from '../utils/auth';

type PrivateRouteProps = {
  children: ReactElement;
};

export const PrivateRoute: FC<PrivateRouteProps> = ({ children }) => {
  const location = useLocation();

  if (!isAuthenticated()) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  return children;
};
