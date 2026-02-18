import React from 'react';
import { Sidebar } from 'react-admin';

export const DraftlySidebar = (props: any) => (
  <Sidebar
    {...props}
    size={260}
    closedSize={72}
    sx={{
      '& .MuiPaper-root': {
        backgroundColor: '#F4F2EE',
        borderRight: '1px solid rgba(0,0,0,0.07)',
      },
      '& .RaSidebar-fixed': {
        display: 'flex',
        flexDirection: 'column',
        width: 'inherit',
      },
    }}
  />
);
