import React from 'react';
import { Menu } from 'react-admin';
import MailOutlineIcon from '@mui/icons-material/MailOutline';
import SourceIcon from '@mui/icons-material/Source';
import DraftsIcon from '@mui/icons-material/Drafts';
import PeopleIcon from '@mui/icons-material/People';

export const DraftlyMenu = () => (
  <Menu>
    <Menu.Item to="/admin/inbox" primaryText="Inbox" leftIcon={<MailOutlineIcon />} />
    <Menu.Item to="/admin/knowledge" primaryText="Knowledge" leftIcon={<SourceIcon />} />
    <Menu.Item to="/admin/drafts" primaryText="Drafts" leftIcon={<DraftsIcon />} />
    <Menu.Item to="/admin/users" primaryText="Users" leftIcon={<PeopleIcon />} />
  </Menu>
);
