import React from 'react';
import { Layout } from 'react-admin';
import { DraftlyMenu } from './Menu';

export const DraftlyLayout = (props: any) => (
  <Layout {...props} menu={DraftlyMenu} />
);
