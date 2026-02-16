import React from 'react';
import { Sidebar } from 'react-admin';

export const DraftlySidebar = (props: any) => (
  <Sidebar
    {...props}
    size={260}
    closedSize={72}
    sx={{
      '& .MuiPaper-root': {
        backgroundColor: 'background.paper',
        borderRight: '1px solid',
        borderColor: 'divider',
      },
      '& .RaSidebar-fixed': {
        display: 'flex',
        flexDirection: 'column',
      },
    }}
  />
);
