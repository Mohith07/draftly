import * as React from 'react';
import { AppBar, TitlePortal } from 'react-admin';
import { Box, Chip, Typography } from '@mui/material';

export const DraftlyAppBar = (props: any) => (
  <AppBar {...props} color="inherit" elevation={0} sx={{ borderBottom: '1px solid #E5E7EB' }}>
    <TitlePortal />
    <Box display="flex" alignItems="center" gap={2} ml={1}>
      <Typography variant="h6" fontWeight={700}>Draftly</Typography>
      <Chip size="small" label="Draft only" color="secondary" variant="outlined" />
      <Chip size="small" label="Human approval required" color="secondary" variant="outlined" />
    </Box>
  </AppBar>
);
