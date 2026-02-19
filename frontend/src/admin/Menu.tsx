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
import AssessmentOutlinedIcon from '@mui/icons-material/AssessmentOutlined';

const menuGroups = [
  {
    label: 'Workspace',
    items: [
      { to: '/connect', label: 'Connect', icon: <LinkIcon fontSize="small" /> },
      { to: '/inbox', label: 'Inbox', icon: <MailOutlineIcon fontSize="small" /> },
    ],
  },
  {
    label: 'Content',
    items: [
      { to: '/knowledge', label: 'Knowledge', icon: <SourceIcon fontSize="small" /> },
      { to: '/drafts', label: 'Drafts', icon: <DraftsIcon fontSize="small" /> },
    ],
  },
  {
    label: 'Operations',
    items: [
      { to: '/daily-summary', label: 'Daily Summary', icon: <AssessmentOutlinedIcon fontSize="small" /> },
    ],
  },
  {
    label: 'Admin',
    items: [
      { to: '/users', label: 'Users', icon: <PeopleIcon fontSize="small" /> },
      { to: '/settings', label: 'Settings', icon: <SettingsOutlinedIcon fontSize="small" /> },
    ],
  },
];

const logoutItem = { to: '/logout', label: 'Log out', icon: <LogoutIcon fontSize="small" /> };

export const DraftlyMenu = () => {
  const [open] = useSidebarState();
  const basename = useBasename();

  const menuItemSx = {
    display: 'flex',
    alignItems: 'center',
    borderRadius: '8px',
    mx: 1,
    my: 0.25,
    py: 0.75,
    width: 'calc(100% - 16px)',
    fontSize: '0.8375rem',
    fontWeight: 500,
    color: '#4A5568',
    letterSpacing: '0.005em',
    transition: 'all 0.15s ease',
    textDecoration: 'none',
    boxSizing: 'border-box',
    // Centre icon when collapsed
    ...(!open && {
      justifyContent: 'center',
      px: 1,
    }),
    '&:hover': {
      backgroundColor: 'rgba(27,67,50,0.06)',
      color: '#1B4332',
      '& .MuiListItemIcon-root': { color: '#2D6A4F' },
    },
    '&.RaMenuItemLink-active': {
      backgroundColor: 'rgba(27,67,50,0.11)',
      color: '#1B4332',
      fontWeight: 600,
      '& .MuiListItemIcon-root': { color: '#1B4332' },
    },
    '& .MuiListItemIcon-root': {
      minWidth: open ? 32 : 'unset',
      color: '#94A3B8',
      transition: 'color 0.15s ease',
    },
  };

  const logoutSx = {
    ...menuItemSx,
    color: '#94A3B8',
    '&:hover': {
      backgroundColor: 'rgba(220,38,38,0.06)',
      color: '#DC2626',
      '& .MuiListItemIcon-root': { color: '#DC2626' },
    },
    '&.RaMenuItemLink-active': {},
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      {/* Logo */}
      <Box sx={{ px: open ? 2 : 1.25, py: 1.75, borderBottom: '1px solid rgba(0,0,0,0.07)' }}>
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 1.25,
            justifyContent: open ? 'flex-start' : 'center',
          }}
        >
          <Box
            sx={{
              width: 30,
              height: 30,
              borderRadius: '8px',
              background: 'linear-gradient(145deg, #1B4332, #2D6A4F)',
              boxShadow: '0 2px 6px rgba(27,67,50,0.3)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#fff',
              fontFamily: '"Bricolage Grotesque", system-ui, sans-serif',
              fontSize: '0.95rem',
              fontWeight: 800,
              flexShrink: 0,
              userSelect: 'none',
              letterSpacing: '-0.02em',
            }}
          >
            D
          </Box>
          {open && (
            <Typography
              sx={{
                fontFamily: '"Bricolage Grotesque", system-ui, sans-serif',
                fontSize: '1.05rem',
                fontWeight: 700,
                color: '#1A1A1A',
                letterSpacing: '-0.02em',
                lineHeight: 1,
              }}
            >
              Draftly
            </Typography>
          )}
        </Box>
      </Box>

      {/* Nav groups */}
      <Box sx={{ flex: 1, py: 1.5, overflowY: 'auto' }}>
        {menuGroups.map((group, gi) => (
          <Box key={group.label} sx={{ mb: gi < menuGroups.length - 1 ? 1.5 : 0 }}>
            {open && (
              <Typography
                sx={{
                  px: 2.25,
                  mb: 0.5,
                  fontSize: '0.64rem',
                  fontWeight: 600,
                  letterSpacing: '0.1em',
                  textTransform: 'uppercase',
                  color: '#C4C0BB',
                  fontFamily: '"Manrope", system-ui, sans-serif',
                }}
              >
                {group.label}
              </Typography>
            )}
            {group.items.map((item) => (
              <MenuItemLink
                key={item.to}
                to={`${basename}${item.to}`}
                primaryText={open ? item.label : ''}
                leftIcon={item.icon}
                sx={menuItemSx}
              />
            ))}
          </Box>
        ))}
      </Box>

      {/* Log out */}
      <Divider sx={{ borderColor: 'rgba(0,0,0,0.07)' }} />
      <Box sx={{ py: 1 }}>
        <MenuItemLink
          to={logoutItem.to}
          primaryText={open ? logoutItem.label : ''}
          leftIcon={logoutItem.icon}
          sx={logoutSx}
        />
      </Box>
    </Box>
  );
};
