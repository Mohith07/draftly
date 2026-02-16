import React from 'react';
import { MenuItemLink, useSidebarState, useBasename } from 'react-admin';
import { Box, Divider, Typography } from '@mui/material';
import MailOutlineIcon from '@mui/icons-material/MailOutline';
import LinkIcon from '@mui/icons-material/Link';
import SourceIcon from '@mui/icons-material/Source';
import DraftsIcon from '@mui/icons-material/Drafts';
import PeopleIcon from '@mui/icons-material/People';
import SettingsOutlinedIcon from '@mui/icons-material/SettingsOutlined';
import LogoutIcon from '@mui/icons-material/Logout';
import logoUrl from '../logo.svg';

const menuItems = [
  { to: '/connect', label: 'Connect', icon: <LinkIcon fontSize="small" /> },
  { to: '/inbox', label: 'Inbox', icon: <MailOutlineIcon fontSize="small" /> },
  { to: '/knowledge', label: 'Knowledge', icon: <SourceIcon fontSize="small" /> },
  { to: '/drafts', label: 'Drafts', icon: <DraftsIcon fontSize="small" /> },
  { to: '/users', label: 'Users', icon: <PeopleIcon fontSize="small" /> },
  { to: '/settings', label: 'Settings', icon: <SettingsOutlinedIcon fontSize="small" /> },
];

const logoutItem = { to: '/logout', label: 'Log out', icon: <LogoutIcon fontSize="small" /> };

const menuItemSx = {
  borderRadius: 2,
  mx: 1.5,
  my: 0.5,
  py: 1,
  fontWeight: 600,
  color: 'text.secondary',
  '&.RaMenuItemLink-active': {
    backgroundColor: 'rgba(15,118,110,0.12)',
    color: 'primary.main',
    '& .MuiListItemIcon-root': {
      color: 'primary.main',
    },
  },
  '& .MuiListItemIcon-root': {
    minWidth: 36,
  },
};

export const DraftlyMenu = () => {
  const [open] = useSidebarState();
  const basename = useBasename();

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <Box sx={{ px: 2, py: 2, borderBottom: '1px solid', borderColor: 'divider' }}>
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 1.5,
            justifyContent: open ? 'flex-start' : 'center',
          }}
        >
          <Box component="img" src={logoUrl} alt="Draftly logo" sx={{ width: 32, height: 32 }} />
          {open && (
            <Box>
              <Typography variant="subtitle1" fontWeight={700}>
                Draftly
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Content workspace
              </Typography>
            </Box>
          )}
        </Box>
      </Box>

      <Box sx={{ flex: 1, py: 1 }}>
        {menuItems.map((item) => (
          <MenuItemLink
            key={item.to}
            to={`${basename}${item.to}`}
            primaryText={item.label}
            leftIcon={item.icon}
            sx={menuItemSx}
          />
        ))}
      </Box>

      <Divider />
      <Box sx={{ py: 1 }}>
        <MenuItemLink
          to={logoutItem.to}
          primaryText={logoutItem.label}
          leftIcon={logoutItem.icon}
          sx={menuItemSx}
        />
      </Box>
    </Box>
  );
};
