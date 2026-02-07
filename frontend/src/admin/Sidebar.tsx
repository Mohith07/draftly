import React from 'react';
import { Sidebar } from 'react-admin';

export const DraftlySidebar = (props: any) => (
  <Sidebar
    {...props}
    sx={{
      '& .MuiDrawer-paper': {
        width: 240,
        borderRight: '1px solid #E5E7EB',
        background: '#FFFFFF',
      },
    }}
  />
);
