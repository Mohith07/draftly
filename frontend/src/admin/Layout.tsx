import React from 'react';
import { Layout } from 'react-admin';
import { DraftlyMenu } from './Menu';
import { DraftlyAppBar } from './AppBar';
import { DraftlySidebar } from './Sidebar';

export const DraftlyLayout = (props: any) => (
  <Layout {...props} menu={DraftlyMenu} appBar={DraftlyAppBar} sidebar={DraftlySidebar} />
);
