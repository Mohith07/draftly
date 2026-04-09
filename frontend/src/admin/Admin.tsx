import React, { FC } from 'react';
import { Admin as ReactAdmin, Resource, CustomRoutes, HttpError } from 'react-admin';
import { Route } from 'react-router-dom';
import simpleRestProvider from 'ra-data-simple-rest';
import authProvider from './authProvider';
import { authFetch } from '../utils/auth';

import { UserList, UserEdit, UserCreate } from './Users';
import { InboxPage } from './pages/InboxPage';
import { ConnectPage } from './pages/ConnectPage';
import { SettingsPage } from './pages/SettingsPage';
import { KnowledgePage } from './pages/KnowledgePage';
import { DailySummaryPage } from './pages/DailySummaryPage';
import { KnowledgeList, KnowledgeEdit, KnowledgeCreate } from './resources/Knowledge';
import { DraftList, DraftEdit, DraftCreate } from './resources/Drafts';
import { DraftlyLayout } from './Layout';
import { draftlyTheme } from './theme';

const httpClient = async (url: any, options: any = {}) => {
  const headers = new Headers(options.headers ?? { Accept: 'application/json' });
  const response = await authFetch(url, { ...options, headers });
  const body = await response.text();
  let json;
  try {
    json = body ? JSON.parse(body) : undefined;
  } catch {
    json = undefined;
  }

  if (response.status < 200 || response.status >= 300) {
    throw new HttpError(
      json?.message || json?.detail || response.statusText || 'API error',
      response.status,
      json
    );
  }

  return {
    status: response.status,
    headers: response.headers,
    body,
    json,
  };
};

const dataProvider = simpleRestProvider('/api/v1', httpClient);

export const Admin: FC = () => {
  return (
    <ReactAdmin
      basename="/admin"
      dataProvider={dataProvider}
      authProvider={authProvider}
      layout={DraftlyLayout}
      theme={draftlyTheme}
    >
      <CustomRoutes>
        <Route path="/connect" element={<ConnectPage />} />
        <Route path="/inbox" element={<InboxPage />} />
        <Route path="/knowledge" element={<KnowledgePage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/daily-summary" element={<DailySummaryPage />} />
      </CustomRoutes>
      <Resource name="knowledge" list={KnowledgeList} edit={KnowledgeEdit} create={KnowledgeCreate} />
      <Resource name="drafts" list={DraftList} edit={DraftEdit} create={DraftCreate} />
      <Resource name="users" list={UserList} edit={UserEdit} create={UserCreate} />
    </ReactAdmin>
  );
};
