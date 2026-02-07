import React from 'react';
import { Box, Skeleton } from '@mui/material';

export const ListSkeleton = ({ rows = 6, columns = 4 }: any) => (
  <Box p={2}>
    {[...Array(rows)].map((_, r) => (
      <Box key={r} display="grid" gridTemplateColumns={`repeat(${columns},1fr)`} gap={2} mb={1}>
        {[...Array(columns)].map((_, c) => (
          <Skeleton key={c} height={28} />
        ))}
      </Box>
    ))}
  </Box>
);
