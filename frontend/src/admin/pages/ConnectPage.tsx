import React, { useEffect, useState } from 'react';
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Box,
  Button,
  Chip,
  ChipProps,
  CircularProgress,
  Divider,
  Grid,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import LinkIcon from '@mui/icons-material/Link';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import WhatsAppIcon from '@mui/icons-material/WhatsApp';
import { useNotify } from 'react-admin';
import { authFetch } from '../../utils/auth';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type ConnectForm = {
  businessId: string;
  wabaId: string;
  phoneNumberId: string;
  displayNumber: string;
  accessToken: string;
};

type ChecklistItem = {
  title: string;
  description: string;
  status: string;
  color: ChipProps['color'];
};

type OAuthStatus = 'idle' | 'loading' | 'success' | 'error';

type ConnectedAccount = {
  id: number;
  phone_number: string | null;
  phone_number_id: string | null;
  waba_id: string | null;
  business_id: string | null;
  status: string;
  connection_method: string | null;
};

const pickPreferredAccount = (accounts: ConnectedAccount[]): ConnectedAccount | null => {
  if (!accounts.length) {
    return null;
  }
  const newestFirst = [...accounts].sort((a, b) => b.id - a.id);
  const connected = newestFirst.find((account) => account.status === 'connected');
  return connected ?? newestFirst[0];
};

// ---------------------------------------------------------------------------
// Meta App ID from env (public — safe to expose in browser)
// ---------------------------------------------------------------------------
const META_APP_ID = import.meta.env.VITE_META_APP_ID ?? '1415751810028345';
const META_CONFIG_ID = import.meta.env.VITE_META_CONFIG_ID ?? '2700099737004634';
const WHATSAPP_VERIFY_TOKEN = import.meta.env.VITE_WHATSAPP_VERIFY_TOKEN ?? 'configure-in-backend-env';

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

const initialForm: ConnectForm = {
  businessId: '',
  wabaId: '',
  phoneNumberId: '',
  displayNumber: '',
  accessToken: '',
};

export const ConnectPage: React.FC = () => {
  // -------------------------------------------------------------------------
  // State
  // -------------------------------------------------------------------------
  const [form, setForm] = useState<ConnectForm>(initialForm);
  const [oauthStatus, setOauthStatus] = useState<OAuthStatus>('idle');
  const [oauthError, setOauthError] = useState<string>('');
  const [connectedAccount, setConnectedAccount] = useState<ConnectedAccount | null>(null);
  const notify = useNotify();

  const webhookUrl =
    typeof window === 'undefined'
      ? 'https://app.draftly.ai/api/v1/webhooks/whatsapp'
      : `${window.location.origin}/api/v1/webhooks/whatsapp`;
  const verifyToken = WHATSAPP_VERIFY_TOKEN;

  const isManualConfigured = Boolean(form.wabaId && form.phoneNumberId && form.accessToken);
  const isConnected = connectedAccount?.status === 'connected' || isManualConfigured;


  // -------------------------------------------------------------------------
  // OAuth exchange
  // -------------------------------------------------------------------------
  const oauthRedirectUri = `${window.location.origin}/admin/connect`;

  // Handle code returned from Meta redirect
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('code');
    if (code) {
      window.history.replaceState({}, '', window.location.pathname);
      exchangeCode(code);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    let active = true;

    const loadExistingAccount = async () => {
      try {
        const res = await authFetch('/api/v1/accounts');
        if (!res.ok) {
          return;
        }
        const accounts: ConnectedAccount[] = await res.json();
        if (active) {
          setConnectedAccount(pickPreferredAccount(accounts));
        }
      } catch {
        // Non-fatal: keep UI usable even if account fetch fails.
      }
    };

    loadExistingAccount();
    return () => {
      active = false;
    };
  }, []);

  const exchangeCode = async (code: string) => {
    setOauthStatus('loading');
    setOauthError('');
    try {
      const res = await authFetch('/api/v1/accounts/meta-oauth', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ code, redirect_uri: oauthRedirectUri }),
      });

      if (res.ok) {
        const account: ConnectedAccount = await res.json();
        setConnectedAccount(account);
        setOauthStatus('success');
        notify('WhatsApp connected successfully', { type: 'success' });
      } else {
        const err = await res.json().catch(() => ({}));
        const msg =
          res.status === 401
            ? 'Your session expired. Please sign in again before connecting WhatsApp.'
            : err?.message ?? 'Connection failed. Please try again.';
        setOauthError(msg);
        setOauthStatus('error');
      }
    } catch {
      setOauthError('Network error. Please check your connection and try again.');
      setOauthStatus('error');
    }
  };

  const handleConnectMeta = () => {
    const authUrl = new URL('https://www.facebook.com/dialog/oauth');
    authUrl.searchParams.set('client_id', META_APP_ID);
    authUrl.searchParams.set('redirect_uri', oauthRedirectUri);
    authUrl.searchParams.set('response_type', 'code');
    authUrl.searchParams.set('config_id', META_CONFIG_ID);
    authUrl.searchParams.set('scope', 'whatsapp_business_management,whatsapp_business_messaging');
    window.location.href = authUrl.toString();
  };

  // -------------------------------------------------------------------------
  // Manual form
  // -------------------------------------------------------------------------
  const handleChange =
    (field: keyof ConnectForm) => (event: React.ChangeEvent<HTMLInputElement>) => {
      setForm((prev) => ({ ...prev, [field]: event.target.value }));
    };

  const handleCopy = async (value: string, label: string) => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value);
        notify(`${label} copied`, { type: 'info' });
      } else {
        notify(`Copy ${label} manually`, { type: 'warning' });
      }
    } catch {
      notify(`Unable to copy ${label}`, { type: 'warning' });
    }
  };

  const handleSave = () => {
    notify('Connection details saved', { type: 'success' });
  };

  // -------------------------------------------------------------------------
  // Checklist
  // -------------------------------------------------------------------------
  const checklist: ChecklistItem[] = [
    {
      title: 'Connect WhatsApp account',
      description: connectedAccount
        ? `Connected via OAuth — ${connectedAccount.phone_number ?? connectedAccount.phone_number_id}`
        : isManualConfigured
        ? 'Credentials entered manually'
        : 'Use the "Connect with Meta" button or enter credentials manually.',
      status: isConnected ? 'Done' : 'Pending',
      color: isConnected ? 'success' : 'warning',
    },
    {
      title: 'Configure webhooks',
      description: 'Add the Draftly callback URL and verify token in Meta developer settings.',
      status: 'Ready',
      color: 'info',
    },
    {
      title: 'Send a test message',
      description: 'Verify that Draftly is receiving inbound WhatsApp conversations.',
      status: isConnected ? 'Ready' : 'Locked',
      color: isConnected ? 'primary' : 'default',
    },
  ];

  // -------------------------------------------------------------------------
  // Render
  // -------------------------------------------------------------------------
  return (
    <Box sx={{ p: { xs: 2, sm: 3 }, bgcolor: 'background.default', minHeight: '100%' }}>
      <Box mb={{ xs: 1.5, sm: 2 }}>
        <Typography variant="h5" fontWeight={700}>
          Connect WhatsApp
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Link your official WhatsApp Cloud API numbers so Draftly can sync inbox conversations and
          routing.
        </Typography>
      </Box>

      <Grid container spacing={3} alignItems="flex-start">
        {/* ---------------------------------------------------------------- */}
        {/* Left column — status + checklist                                  */}
        {/* ---------------------------------------------------------------- */}
        <Grid item xs={12} md={4}>
          <Stack spacing={2.5}>
            <Paper variant="outlined" sx={{ p: 2.5 }}>
              <Stack spacing={1.5}>
                <Stack direction="row" spacing={1} alignItems="center">
                  <Typography variant="subtitle1" fontWeight={600}>
                    Connection status
                  </Typography>
                  <Chip
                    size="small"
                    variant="outlined"
                    color={isConnected ? 'success' : 'warning'}
                    label={isConnected ? 'Connected' : 'Not connected'}
                  />
                </Stack>
                {connectedAccount && (
                  <Stack spacing={0.5}>
                    {connectedAccount.phone_number && (
                      <Typography variant="body2">
                        <strong>Number:</strong> {connectedAccount.phone_number}
                      </Typography>
                    )}
                    {connectedAccount.waba_id && (
                      <Typography variant="body2">
                        <strong>WABA ID:</strong> {connectedAccount.waba_id}
                      </Typography>
                    )}
                    <Chip
                      size="small"
                      label={connectedAccount.connection_method === 'oauth' ? 'OAuth' : 'Manual'}
                      color={connectedAccount.connection_method === 'oauth' ? 'success' : 'default'}
                      variant="outlined"
                      sx={{ width: 'fit-content' }}
                    />
                  </Stack>
                )}
                {!connectedAccount && (
                  <Typography variant="body2" color="text.secondary">
                    Connect with Meta for the easiest setup — no credentials to copy.
                  </Typography>
                )}
                <Alert severity="info" variant="outlined">
                  Sandbox connections are supported. Switch to production once your phone number is
                  verified.
                </Alert>
              </Stack>
            </Paper>

            <Paper variant="outlined" sx={{ p: 2.5 }}>
              <Stack spacing={1.5}>
                <Typography variant="subtitle1" fontWeight={600}>
                  Setup checklist
                </Typography>
                <Stack spacing={1.5}>
                  {checklist.map((item) => (
                    <Box key={item.title}>
                      <Stack direction="row" spacing={1} alignItems="center">
                        <Chip size="small" label={item.status} color={item.color} variant="outlined" />
                        <Typography variant="subtitle2">{item.title}</Typography>
                      </Stack>
                      <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                        {item.description}
                      </Typography>
                    </Box>
                  ))}
                </Stack>
              </Stack>
            </Paper>
          </Stack>
        </Grid>

        {/* ---------------------------------------------------------------- */}
        {/* Right column — OAuth + manual form + webhooks                     */}
        {/* ---------------------------------------------------------------- */}
        <Grid item xs={12} md={8}>
          <Stack spacing={2.5}>

            {/* ---- OAuth section (recommended) ---- */}
            <Paper variant="outlined" sx={{ p: 2.5 }}>
              <Stack spacing={2}>
                <Stack direction="row" spacing={1} alignItems="center">
                  <WhatsAppIcon color="success" fontSize="small" />
                  <Typography variant="subtitle1" fontWeight={600}>
                    Connect with Meta
                    <Chip
                      size="small"
                      label="Recommended"
                      color="success"
                      variant="filled"
                      sx={{ ml: 1, fontSize: '0.65rem', height: 20 }}
                    />
                  </Typography>
                </Stack>

                <Typography variant="body2" color="text.secondary">
                  Authorize Draftly through your Meta Business Manager — no credentials to copy.
                  Your access token, WABA ID, and phone number are retrieved automatically.
                </Typography>

                {oauthStatus === 'success' && connectedAccount ? (
                  <Alert severity="success" icon={<CheckCircleIcon />}>
                    Connected: {connectedAccount.phone_number ?? connectedAccount.phone_number_id}
                    {connectedAccount.waba_id && ` (WABA ${connectedAccount.waba_id})`}
                  </Alert>
                ) : oauthStatus === 'error' ? (
                  <Alert severity="error" onClose={() => { setOauthStatus('idle'); setOauthError(''); }}>
                    {oauthError}
                  </Alert>
                ) : null}

                {!META_APP_ID && (
                  <Alert severity="warning" variant="outlined">
                    <strong>VITE_META_APP_ID</strong> is not set. Add it to your frontend env to
                    enable OAuth.
                  </Alert>
                )}

                <Button
                  variant="contained"
                  color="success"
                  size="large"
                  startIcon={
                    oauthStatus === 'loading' ? (
                      <CircularProgress size={16} color="inherit" />
                    ) : (
                      <WhatsAppIcon />
                    )
                  }
                  onClick={handleConnectMeta}
                  disabled={oauthStatus === 'loading' || !META_APP_ID}
                  sx={{ alignSelf: 'flex-start' }}
                >
                  {oauthStatus === 'loading' ? 'Connecting…' : 'Connect with Meta'}
                </Button>
              </Stack>
            </Paper>

            {/* ---- Manual setup (legacy, collapsible) ---- */}
            <Accordion variant="outlined" disableGutters>
              <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                <Typography variant="subtitle1" fontWeight={600}>
                  Manual setup
                  <Typography component="span" variant="body2" color="text.secondary" sx={{ ml: 1 }}>
                    (Advanced — enter credentials directly)
                  </Typography>
                </Typography>
              </AccordionSummary>
              <AccordionDetails>
                <Stack spacing={2}>
                  <Alert severity="info" variant="outlined">
                    Use this if you manage your own permanent token. For most users the{' '}
                    <strong>Connect with Meta</strong> button above is easier.
                  </Alert>

                  <Grid container spacing={2}>
                    <Grid item xs={12} md={6}>
                      <TextField
                        fullWidth
                        label="Meta Business ID"
                        value={form.businessId}
                        onChange={handleChange('businessId')}
                        placeholder="Enter your Business ID"
                      />
                    </Grid>
                    <Grid item xs={12} md={6}>
                      <TextField
                        fullWidth
                        label="WhatsApp Business Account ID"
                        value={form.wabaId}
                        onChange={handleChange('wabaId')}
                        placeholder="Enter WABA ID"
                      />
                    </Grid>
                    <Grid item xs={12} md={6}>
                      <TextField
                        fullWidth
                        label="Phone Number ID"
                        value={form.phoneNumberId}
                        onChange={handleChange('phoneNumberId')}
                        placeholder="Enter phone number ID"
                      />
                    </Grid>
                    <Grid item xs={12} md={6}>
                      <TextField
                        fullWidth
                        label="Display Number"
                        value={form.displayNumber}
                        onChange={handleChange('displayNumber')}
                        placeholder="e.g. +1 415 555 0119"
                      />
                    </Grid>
                    <Grid item xs={12}>
                      <TextField
                        fullWidth
                        type="password"
                        label="Cloud API Access Token"
                        value={form.accessToken}
                        onChange={handleChange('accessToken')}
                        placeholder="Paste a permanent token"
                      />
                    </Grid>
                  </Grid>

                  <Divider />
                  <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} justifyContent="flex-end">
                    <Button
                      variant="outlined"
                      startIcon={<LinkIcon />}
                      onClick={() => notify('Opening Meta docs', { type: 'info' })}
                    >
                      View Meta docs
                    </Button>
                    <Button variant="contained" onClick={handleSave}>
                      Save connection
                    </Button>
                  </Stack>
                </Stack>
              </AccordionDetails>
            </Accordion>

            {/* ---- Webhook config (unchanged) ---- */}
            <Paper variant="outlined" sx={{ p: 2.5 }}>
              <Stack spacing={2}>
                <Typography variant="subtitle1" fontWeight={600}>
                  Webhook configuration
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Add the callback URL and verify token in your Meta developer settings.
                </Typography>
                <Grid container spacing={2}>
                  <Grid item xs={12}>
                    <TextField
                      fullWidth
                      label="Callback URL"
                      value={webhookUrl}
                      InputProps={{ readOnly: true }}
                    />
                  </Grid>
                  <Grid item xs={12}>
                    <TextField
                      fullWidth
                      label="Verify token"
                      value={verifyToken}
                      InputProps={{ readOnly: true }}
                    />
                  </Grid>
                </Grid>
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} justifyContent="flex-end">
                  <Button
                    variant="outlined"
                    startIcon={<ContentCopyIcon fontSize="small" />}
                    onClick={() => handleCopy(`${webhookUrl}\n${verifyToken}`, 'Webhook details')}
                  >
                    Copy webhook info
                  </Button>
                  <Button
                    variant="contained"
                    onClick={() => notify('Webhook test sent', { type: 'success' })}
                  >
                    Send test webhook
                  </Button>
                </Stack>
              </Stack>
            </Paper>

          </Stack>
        </Grid>
      </Grid>
    </Box>
  );
};
