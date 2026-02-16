import * as React from 'react';
import { AppBar } from 'react-admin';
import { Box, Chip } from '@mui/material';

export const DraftlyAppBar = (props: any) => (
  <AppBar
    {...props}
    color="inherit"
    elevation={0}
    sx={{
      borderBottom: '1px solid',
      borderColor: 'divider',
    }}
  >
    <Box sx={{ flex: 1 }} />
    <Box display="flex" alignItems="center" gap={1}>
      <Chip size="small" label="Draft only" variant="outlined" />
      <Chip size="small" label="Human approval required" variant="outlined" />
    </Box>
  </AppBar>
);
