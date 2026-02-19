import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  Card,
  Chip,
  FormControl,
  Grid,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Skeleton,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import AssessmentOutlinedIcon from '@mui/icons-material/AssessmentOutlined';
import MoveToInboxIcon from '@mui/icons-material/MoveToInbox';
import SendIcon from '@mui/icons-material/Send';
import HourglassEmptyIcon from '@mui/icons-material/HourglassEmpty';
import AutorenewIcon from '@mui/icons-material/Autorenew';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';

// ── Types ────────────────────────────────────────────────────────────────────

type SummaryKPI = {
  inbound_count: number;
  outbound_count: number;
  unresolved_count: number;
  auto_sent_count: number;
  manual_sent_count: number;
  failed_send_count: number;
};

type SummaryItem = {
  id: number;
  highlight_type: 'sla_at_risk' | 'failed_send_cluster' | 'repeated_contact';
  conversation_id: number | null;
  account_id: number | null;
  description: string;
  meta: Record<string, unknown> | null;
  is_reviewed: boolean;
  reviewed_at: string | null;
};

type DailySummary = {
  id: number;
  tenant_id: number;
  account_id: number | null;
  summary_date: string;
  timezone: string;
  kpi: SummaryKPI;
  highlights: SummaryItem[];
  computed_at: string;
  window_start_utc: string;
  window_end_utc: string;
};

type WhatsAppAccount = {
  id: number;
  phone_number?: string;
  status?: string;
};

// ── API helpers ──────────────────────────────────────────────────────────────

const getToken = () => localStorage.getItem('token');

const fetchJson = async (url: string): Promise<any> => {
  const res = await fetch(url, {
    headers: getToken() ? { Authorization: `Bearer ${getToken()}` } : undefined,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as any)?.message || `HTTP ${res.status}`);
  }
  return res.json();
};

const patchJson = async (url: string, body: Record<string, unknown>): Promise<void> => {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const token = getToken();
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const res = await fetch(url, { method: 'PATCH', headers, body: JSON.stringify(body) });
  if (!res.ok && res.status !== 204) {
    throw new Error(`PATCH failed: HTTP ${res.status}`);
  }
};

// ── Sub-components ───────────────────────────────────────────────────────────

const HIGHLIGHT_LABELS: Record<string, string> = {
  sla_at_risk: 'SLA at risk',
  failed_send_cluster: 'Send failures',
  repeated_contact: 'Repeated contact',
};

const HIGHLIGHT_COLORS: Record<string, 'error' | 'warning' | 'info'> = {
  sla_at_risk: 'error',
  failed_send_cluster: 'warning',
  repeated_contact: 'info',
};

type KPICardProps = { label: string; value: number; icon: React.ReactNode; color?: string };

const KPICard: React.FC<KPICardProps> = ({ label, value, icon, color }) => (
  <Card variant="outlined" sx={{ p: 2, height: '100%' }}>
    <Stack direction="row" spacing={1.5} alignItems="center">
      <Box sx={{ color: color ?? 'text.secondary', display: 'flex' }}>{icon}</Box>
      <Box>
        <Typography variant="h5" fontWeight={700} lineHeight={1}>
          {value.toLocaleString()}
        </Typography>
        <Typography variant="caption" color="text.secondary">
          {label}
        </Typography>
      </Box>
    </Stack>
  </Card>
);

const KPIStrip: React.FC<{ kpi: SummaryKPI }> = ({ kpi }) => (
  <Grid container spacing={2} mb={3}>
    {[
      { label: 'Inbound', value: kpi.inbound_count, icon: <MoveToInboxIcon /> },
      { label: 'Outbound', value: kpi.outbound_count, icon: <SendIcon /> },
      { label: 'Unresolved', value: kpi.unresolved_count, icon: <HourglassEmptyIcon />, color: '#D97706' },
      { label: 'Auto-sent', value: kpi.auto_sent_count, icon: <AutorenewIcon />, color: '#2D6A4F' },
      { label: 'Manual sent', value: kpi.manual_sent_count, icon: <CheckCircleOutlineIcon /> },
      { label: 'Failed sends', value: kpi.failed_send_count, icon: <ErrorOutlineIcon />, color: '#DC2626' },
    ].map(({ label, value, icon, color }) => (
      <Grid item xs={6} sm={4} md={2} key={label}>
        <KPICard label={label} value={value} icon={icon} color={color} />
      </Grid>
    ))}
  </Grid>
);

type HighlightCardProps = {
  item: SummaryItem;
  onToggleReview: (item: SummaryItem) => void;
  onNavigate: (conversationId: number) => void;
  updating: boolean;
};

const HighlightCard: React.FC<HighlightCardProps> = ({ item, onToggleReview, onNavigate, updating }) => (
  <Paper
    variant="outlined"
    sx={{ p: 2, opacity: item.is_reviewed ? 0.6 : 1, transition: 'opacity 0.2s ease' }}
  >
    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems="flex-start">
      <Box flex={1}>
        <Stack direction="row" spacing={1} alignItems="center" mb={0.5} flexWrap="wrap">
          <Chip
            size="small"
            label={HIGHLIGHT_LABELS[item.highlight_type] ?? item.highlight_type}
            color={HIGHLIGHT_COLORS[item.highlight_type] ?? 'default'}
            variant="outlined"
            sx={{ height: 22, fontSize: '0.6875rem' }}
          />
          {item.is_reviewed && (
            <Chip
              size="small"
              label="Reviewed"
              variant="outlined"
              sx={{ height: 22, fontSize: '0.6875rem', color: 'text.secondary' }}
            />
          )}
        </Stack>
        <Typography variant="body2">{item.description}</Typography>
        {item.reviewed_at && (
          <Typography variant="caption" color="text.secondary">
            Reviewed {new Date(item.reviewed_at).toLocaleString()}
          </Typography>
        )}
      </Box>
      <Stack spacing={1} alignItems={{ xs: 'flex-start', sm: 'flex-end' }} flexShrink={0}>
        {item.conversation_id != null && (
          <Button
            size="small"
            variant="outlined"
            startIcon={<OpenInNewIcon fontSize="small" />}
            onClick={() => onNavigate(item.conversation_id!)}
            sx={{ fontSize: '0.75rem' }}
          >
            View thread
          </Button>
        )}
        <Button
          size="small"
          variant={item.is_reviewed ? 'text' : 'contained'}
          disabled={updating}
          onClick={() => onToggleReview(item)}
          sx={{ fontSize: '0.75rem' }}
        >
          {item.is_reviewed ? 'Mark unreviewed' : 'Mark reviewed'}
        </Button>
      </Stack>
    </Stack>
  </Paper>
);

const SummarySkeleton: React.FC = () => (
  <>
    <Grid container spacing={2} mb={3}>
      {Array.from({ length: 6 }).map((_, i) => (
        <Grid item xs={6} sm={4} md={2} key={i}>
          <Skeleton variant="rounded" height={72} />
        </Grid>
      ))}
    </Grid>
    <Stack spacing={1.5}>
      {Array.from({ length: 3 }).map((_, i) => (
        <Skeleton key={i} variant="rounded" height={96} />
      ))}
    </Stack>
  </>
);

// ── Main page ─────────────────────────────────────────────────────────────────

export const DailySummaryPage: React.FC = () => {
  const navigate = useNavigate();

  // Derive browser timezone and today's local date
  const browserTz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const todayLocal = new Date().toLocaleDateString('sv-SE', { timeZone: browserTz }); // "YYYY-MM-DD"

  const [date, setDate] = useState<string>(todayLocal);
  const [accountId, setAccountId] = useState<number | null>(null);
  const [accounts, setAccounts] = useState<WhatsAppAccount[]>([]);
  const [summary, setSummary] = useState<DailySummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingItemId, setUpdatingItemId] = useState<number | null>(null);

  // Load accounts once
  useEffect(() => {
    fetchJson('/api/v1/accounts')
      .then((data: WhatsAppAccount[]) => setAccounts(data))
      .catch(() => {}); // non-fatal
  }, []);

  // Reload summary when filters change
  useEffect(() => {
    setLoading(true);
    setError(null);
    setSummary(null);

    const params = new URLSearchParams({ date, timezone: browserTz });
    if (accountId != null) params.set('account_id', String(accountId));

    fetchJson(`/api/v1/ops/daily-summary?${params.toString()}`)
      .then((data: DailySummary) => setSummary(data))
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, [date, accountId]);

  const handleToggleReview = async (item: SummaryItem) => {
    setUpdatingItemId(item.id);
    const next = !item.is_reviewed;
    try {
      await patchJson(`/api/v1/ops/daily-summary/items/${item.id}`, { is_reviewed: next });
      // Optimistic update
      setSummary((prev) =>
        prev
          ? {
              ...prev,
              highlights: prev.highlights.map((h) =>
                h.id === item.id
                  ? { ...h, is_reviewed: next, reviewed_at: next ? new Date().toISOString() : null }
                  : h
              ),
            }
          : prev
      );
    } catch (err: any) {
      setError(err.message || 'Failed to update item');
    } finally {
      setUpdatingItemId(null);
    }
  };

  const handleNavigate = (conversationId: number) => {
    navigate('/inbox', { state: { conversationId } });
  };

  const pending = summary?.highlights.filter((h) => !h.is_reviewed) ?? [];
  const reviewed = summary?.highlights.filter((h) => h.is_reviewed) ?? [];

  return (
    <Box sx={{ p: { xs: 2, sm: 3 }, bgcolor: 'background.default', minHeight: '100%' }}>
      {/* Header */}
      <Box mb={2}>
        <Stack direction="row" spacing={1} alignItems="center" mb={0.25}>
          <AssessmentOutlinedIcon sx={{ color: '#2D6A4F' }} />
          <Typography variant="h5" fontWeight={700}>
            Daily Operations Summary
          </Typography>
        </Stack>
        <Typography variant="body2" color="text.secondary">
          Pre-computed hourly. Shows WhatsApp activity and items requiring attention.
        </Typography>
        {summary && !loading && (
          <Typography variant="caption" color="text.secondary">
            Last computed:{' '}
            {new Date(summary.computed_at).toLocaleString()} · timezone: {summary.timezone}
          </Typography>
        )}
      </Box>

      {/* Filters */}
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems="flex-end" mb={3}>
        <TextField
          label="Date"
          type="date"
          size="small"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          InputLabelProps={{ shrink: true }}
          inputProps={{ max: todayLocal }}
          sx={{ minWidth: 160 }}
        />
        <FormControl size="small" sx={{ minWidth: 200 }}>
          <InputLabel>Account</InputLabel>
          <Select
            value={accountId ?? ''}
            label="Account"
            onChange={(e) =>
              setAccountId(e.target.value === '' ? null : Number(e.target.value))
            }
          >
            <MenuItem value="">All accounts</MenuItem>
            {accounts.map((a) => (
              <MenuItem key={a.id} value={a.id}>
                {a.phone_number ?? `Account #${a.id}`}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
      </Stack>

      {/* Error */}
      {error && !loading && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      {/* Loading */}
      {loading && <SummarySkeleton />}

      {/* Loaded */}
      {!loading && summary && (
        <>
          <KPIStrip kpi={summary.kpi} />

          {/* Pending highlights */}
          <Box mb={3}>
            <Stack direction="row" alignItems="center" spacing={1} mb={1.5}>
              <Typography variant="subtitle1" fontWeight={600}>
                Needs Attention
              </Typography>
              {pending.length > 0 && (
                <Chip
                  size="small"
                  label={pending.length}
                  color="error"
                  sx={{ height: 20, fontSize: '0.6875rem' }}
                />
              )}
            </Stack>

            {pending.length === 0 ? (
              <Paper variant="outlined" sx={{ p: 3, textAlign: 'center' }}>
                <Typography variant="body2" color="text.secondary">
                  No pending highlights — all caught up.
                </Typography>
              </Paper>
            ) : (
              <Stack spacing={1.5}>
                {pending.map((item) => (
                  <HighlightCard
                    key={item.id}
                    item={item}
                    onToggleReview={handleToggleReview}
                    onNavigate={handleNavigate}
                    updating={updatingItemId === item.id}
                  />
                ))}
              </Stack>
            )}
          </Box>

          {/* Reviewed */}
          {reviewed.length > 0 && (
            <Box>
              <Typography variant="subtitle2" color="text.secondary" mb={1}>
                Reviewed ({reviewed.length})
              </Typography>
              <Stack spacing={1}>
                {reviewed.map((item) => (
                  <HighlightCard
                    key={item.id}
                    item={item}
                    onToggleReview={handleToggleReview}
                    onNavigate={handleNavigate}
                    updating={updatingItemId === item.id}
                  />
                ))}
              </Stack>
            </Box>
          )}
        </>
      )}

      {/* Empty state */}
      {!loading && !summary && !error && (
        <Box textAlign="center" mt={8}>
          <Typography variant="body1" color="text.secondary">
            No summary available for this date yet.
          </Typography>
          <Typography variant="caption" color="text.secondary">
            Summaries are generated hourly by the background worker.
          </Typography>
        </Box>
      )}
    </Box>
  );
};
