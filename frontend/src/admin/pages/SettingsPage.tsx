import React, { useEffect, useState } from 'react';
import { Autocomplete, Box, Paper, Stack, TextField, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import { AutoSendSettings } from '../components/AutoSendSettings';

const STORAGE_KEY = 'draftly.defaultTone';

const toneOptions = [
  { value: 'concise', label: 'Concise', helper: 'Short, direct, and to the point.' },
  { value: 'friendly', label: 'Friendly', helper: 'Warm and empathetic with a human touch.' },
  { value: 'proactive', label: 'Proactive', helper: 'Suggests next steps and offers to help.' },
  { value: 'formal', label: 'Formal', helper: 'Professional and policy-forward.' },
];

// IANA timezone list from browser
const timezoneOptions: string[] = (Intl as any).supportedValuesOf
  ? (Intl as any).supportedValuesOf('timeZone')
  : ['UTC', 'America/New_York', 'Europe/London', 'Asia/Kolkata', 'Asia/Tokyo', 'Asia/Singapore'];

export const SettingsPage: React.FC = () => {
  const [tone, setTone] = useState(() => localStorage.getItem(STORAGE_KEY) || 'concise');

  // Timezone state
  const [userTimezone, setUserTimezone] = useState<string>(
    () => Intl.DateTimeFormat().resolvedOptions().timeZone
  );
  const [tzSaving, setTzSaving] = useState(false);
  const [tzError, setTzError] = useState<string | null>(null);

  // Load saved timezone from server on mount
  useEffect(() => {
    const token = localStorage.getItem('token');
    fetch('/api/v1/users/me', {
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    })
      .then((r) => r.json())
      .then((user: any) => {
        if (user?.timezone) setUserTimezone(user.timezone);
      })
      .catch(() => {});
  }, []);

  const handleTimezoneChange = async (newTz: string | null) => {
    if (!newTz) return;
    setUserTimezone(newTz);
    setTzSaving(true);
    setTzError(null);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/api/v1/users/me', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ timezone: newTz }),
      });
      if (!res.ok) throw new Error(`Server error ${res.status}`);
    } catch (err: any) {
      setTzError(err.message || 'Failed to save timezone');
    } finally {
      setTzSaving(false);
    }
  };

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

      <Box mt={3}>
        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 }, maxWidth: 720 }}>
          <Stack spacing={1.5}>
            <Box>
              <Typography variant="subtitle1" fontWeight={600}>Timezone</Typography>
              <Typography variant="body2" color="text.secondary">
                Used to determine the day boundaries in the Daily Operations Summary.
                Defaults to your browser's detected timezone.
              </Typography>
            </Box>
            <Autocomplete
              value={userTimezone}
              options={timezoneOptions}
              onChange={(_, value) => handleTimezoneChange(value)}
              renderInput={(params) => (
                <TextField
                  {...params}
                  label="Timezone"
                  size="small"
                  helperText={
                    tzSaving ? 'Saving…' :
                    tzError ? tzError :
                    `Currently set to: ${userTimezone}`
                  }
                  error={Boolean(tzError)}
                />
              )}
              sx={{ maxWidth: 360 }}
              disableClearable
            />
          </Stack>
        </Paper>
      </Box>
    </Box>
  );
};
