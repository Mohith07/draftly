import React from 'react';
import { Box, Typography, Button } from '@mui/material';

export const EmptyState = ({ title, description, actionLabel, onAction }: any) => (
  <Box textAlign="center" py={6} px={2}>
    <Typography variant="h6" fontWeight={600}>{title}</Typography>
    <Typography variant="body2" color="text.secondary" mt={1}>{description}</Typography>
    {actionLabel && (
      <Button variant="contained" sx={{ mt: 2 }} onClick={onAction}>
        {actionLabel}
      </Button>
    )}
  </Box>
);
