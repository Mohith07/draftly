import React, { FC } from 'react';
import { fetchUtils, Admin as ReactAdmin, Resource, CustomRoutes } from 'react-admin';
import { Route } from 'react-router-dom';
import simpleRestProvider from 'ra-data-simple-rest';
import authProvider from './authProvider';

import { UserList, UserEdit, UserCreate } from './Users';
import { InboxPage } from './pages/InboxPage';
import { KnowledgeList, KnowledgeEdit, KnowledgeCreate } from './resources/Knowledge';
import { DraftList, DraftEdit, DraftCreate } from './resources/Drafts';
import { DraftlyLayout } from './Layout';
import { draftlyTheme } from './theme';

const httpClient = (url: any, options: any) => {
  if (!options) {
    options = {};
  }
  if (!options.headers) {
    options.headers = new Headers({ Accept: 'application/json' });
  }
  const token = localStorage.getItem('token');
  if (token) {
    options.headers.set('Authorization', `Bearer ${token}`);
  }
  return fetchUtils.fetchJson(url, options).catch((err: any) => {
    throw new fetchUtils.HttpError(err?.message || 'API error', err?.status || 500, err?.body);
  });
};

const dataProvider = simpleRestProvider('/api/v1', httpClient);

export const Admin: FC = () => {
  return (
    <ReactAdmin dataProvider={dataProvider} authProvider={authProvider} layout={DraftlyLayout} theme={draftlyTheme}>
      <CustomRoutes>
        <Route path="/inbox" element={<InboxPage />} />
      </CustomRoutes>
      <Resource name="knowledge" list={KnowledgeList} edit={KnowledgeEdit} create={KnowledgeCreate} />
      <Resource name="drafts" list={DraftList} edit={DraftEdit} create={DraftCreate} />
      <Resource name="users" list={UserList} edit={UserEdit} create={UserCreate} />
    </ReactAdmin>
  );
};
