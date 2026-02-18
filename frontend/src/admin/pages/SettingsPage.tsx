import React, { useState } from 'react';
import { Box, Paper, Stack, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import { AutoSendSettings } from '../components/AutoSendSettings';

const STORAGE_KEY = 'draftly.defaultTone';

const toneOptions = [
  { value: 'concise', label: 'Concise', helper: 'Short, direct, and to the point.' },
  { value: 'friendly', label: 'Friendly', helper: 'Warm and empathetic with a human touch.' },
  { value: 'proactive', label: 'Proactive', helper: 'Suggests next steps and offers to help.' },
  { value: 'formal', label: 'Formal', helper: 'Professional and policy-forward.' },
];

export const SettingsPage: React.FC = () => {
  const [tone, setTone] = useState(() => localStorage.getItem(STORAGE_KEY) || 'concise');

  const selectedHelper = toneOptions.find((option) => option.value === tone)?.helper;

  return (
    <Box sx={{ p: { xs: 2, sm: 3 }, bgcolor: 'background.default', minHeight: '100%' }}>
      <Box mb={{ xs: 1.5, sm: 2 }}>
        <Typography variant="h5" fontWeight={700}>Settings</Typography>
        <Typography variant="body2" color="text.secondary">
          Manage defaults that shape how drafts are generated.
        </Typography>
      </Box>

      <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 }, maxWidth: 720 }}>
        <Stack spacing={1.5}>
          <Box>
            <Typography variant="subtitle1" fontWeight={600}>Draft tone</Typography>
            <Typography variant="body2" color="text.secondary">
              Choose the default tone for new drafts. You can still edit every reply before sending.
            </Typography>
          </Box>

          <ToggleButtonGroup
            color="primary"
            size="small"
            value={tone}
            exclusive
            onChange={(_, value) => {
              if (!value) return;
              setTone(value);
              localStorage.setItem(STORAGE_KEY, value);
            }}
            sx={{ flexWrap: 'wrap' }}
          >
            {toneOptions.map((option) => (
              <ToggleButton key={option.value} value={option.value}>
                {option.label}
              </ToggleButton>
            ))}
          </ToggleButtonGroup>

          {selectedHelper && (
            <Typography variant="caption" color="text.secondary">
              {selectedHelper}
            </Typography>
          )}
        </Stack>
      </Paper>

      <Box mt={3}>
        <AutoSendSettings />
      </Box>
    </Box>
  );
};
