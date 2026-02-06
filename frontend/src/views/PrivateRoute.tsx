import React, { FC, ReactElement } from 'react';
import { Navigate } from 'react-router-dom';

import { isAuthenticated } from '../utils/auth';

type PrivateRouteProps = {
  children: ReactElement;
};

export const PrivateRoute: FC<PrivateRouteProps> = ({ children }) => {
  if (!isAuthenticated()) {
    return <Navigate to="/login" replace />;
  }

  return children;
};
