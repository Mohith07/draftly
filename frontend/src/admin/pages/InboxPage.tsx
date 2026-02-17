import React, { useEffect, useMemo, useState } from 'react';
import {
  Box,
  Grid,
  Paper,
  Typography,
  List,
  ListItem,
  ListItemAvatar,
  Avatar,
  ListItemText,
  Chip,
  Button,
  TextField,
  Stack,
  CircularProgress,
  ListItemButton,
  useMediaQuery,
  Alert,
  Divider,
  Badge,
  Tabs,
  Tab,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { useNotify } from 'react-admin';
import LinkIcon from '@mui/icons-material/Link';
import { useNavigate } from 'react-router-dom';

type Conversation = {
  id: number;
  customer_phone: string;
  account_id: number;
  customer_name?: string;
  customer_email?: string;
  customer_company?: string;
  channel?: string;
  locale?: string;
  status?: string;
  unread_count?: number;
  preview?: string;
  last_message_at?: string;
};

type Message = {
  id: number;
  direction: string;
  body_text?: string;
};

type WhatsAppAccount = {
  id: number;
  phone_number?: string;
  status?: string;
};

type Draft = {
  id: number;
  body: string;
  status: string;
  confidence_level?: string;
  source_ids?: number[];
  conversation_id?: number;
};

const fetchJson = async (url: string) => {
  const token = localStorage.getItem('token');
  const res = await fetch(url, {
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  });
  if (!res.ok) throw new Error('Failed to fetch');
  return res.json();
};

const postJson = async (url: string, body: Record<string, unknown>, method = 'POST') => {
  const token = localStorage.getItem('token');
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const res = await fetch(url, { method, headers, body: JSON.stringify(body) });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: 'Request failed' }));
    throw new Error(err.detail || 'Request failed');
  }
  return res.json();
};

const formatRelativeTime = (dateStr?: string) => {
  if (!dateStr) return '';
  const diffMs = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'now';
  if (mins < 60) return `${mins}m`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  return `${days}d`;
};

export const InboxPage: React.FC = () => {
  const [accounts, setAccounts] = useState<WhatsAppAccount[]>([]);
  const [selectedAccountId, setSelectedAccountId] = useState<number | null>(null);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [loadingAccounts, setLoadingAccounts] = useState(true);
  const [loadingConversations, setLoadingConversations] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [mobileTab, setMobileTab] = useState<'conversations' | 'thread' | 'draft'>('conversations');
  const [currentDraft, setCurrentDraft] = useState<Draft | null>(null);
  const [draftBody, setDraftBody] = useState('');
  const [loadingDraft, setLoadingDraft] = useState(false);
  const [sendingDraft, setSendingDraft] = useState(false);
  const [regeneratingDraft, setRegeneratingDraft] = useState(false);
  const notify = useNotify();
  const theme = useTheme();
  const isSmDown = useMediaQuery(theme.breakpoints.down('sm'));
  const navigate = useNavigate();

  const selectedConversation = useMemo(
    () => conversations.find((c) => c.id === selectedId) || null,
    [conversations, selectedId]
  );

  useEffect(() => {
    const loadAccounts = async () => {
      setLoadingAccounts(true);
      setError(null);
      try {
        const data = await fetchJson('/api/v1/accounts');
        setAccounts(data);
        if (data.length > 0) {
          setSelectedAccountId((prev) => prev ?? data[0].id);
        } else {
          setSelectedAccountId(null);
          setConversations([]);
          setSelectedId(null);
        }
      } catch (e: any) {
        setError('Failed to load accounts.');
        notify('Failed to load accounts', { type: 'error' });
      } finally {
        setLoadingAccounts(false);
      }
    };
    loadAccounts();
  }, [notify]);

  useEffect(() => {
    if (!selectedAccountId) {
      setConversations([]);
      setSelectedId(null);
      setLoadingConversations(false);
      return;
    }
    const loadConversations = async () => {
      setLoadingConversations(true);
      setError(null);
      try {
        const data = await fetchJson(`/api/v1/conversations?account_id=${selectedAccountId}`);
        setConversations(data);
        if (data.length > 0) {
          setSelectedId(data[0].id);
        } else {
          setSelectedId(null);
        }
      } catch (e: any) {
        setError('Failed to load conversations.');
        notify('Failed to load inbox', { type: 'error' });
      } finally {
        setLoadingConversations(false);
      }
    };
    loadConversations();
  }, [selectedAccountId, notify]);

  useEffect(() => {
    if (!selectedId) return;
    const loadMessages = async () => {
      try {
        const data = await fetchJson(`/api/v1/conversations/${selectedId}/messages`);
        setMessages(data);
      } catch (e: any) {
        notify('Failed to load messages', { type: 'error' });
      }
    };
    loadMessages();
  }, [selectedId, notify]);

  useEffect(() => {
    if (!selectedId) {
      setCurrentDraft(null);
      setDraftBody('');
      return;
    }
    const loadDraft = async () => {
      setLoadingDraft(true);
      try {
        const drafts: Draft[] = await fetchJson(`/api/v1/drafts?conversation_id=${selectedId}`);
        if (drafts.length > 0) {
          setCurrentDraft(drafts[0]);
          setDraftBody(drafts[0].body);
        } else {
          setCurrentDraft(null);
          setDraftBody('');
        }
      } catch (e: any) {
        setCurrentDraft(null);
        setDraftBody('');
      } finally {
        setLoadingDraft(false);
      }
    };
    loadDraft();
  }, [selectedId]);

  const handleApproveAndSend = async () => {
    if (!currentDraft || !selectedConversation) return;
    setSendingDraft(true);
    try {
      // 1. Save any edits and mark draft as approved
      await postJson(`/api/v1/drafts/${currentDraft.id}`, {
        body: draftBody,
        status: 'approved',
      }, 'PATCH');

      // 2. Create send request
      await postJson('/api/v1/send', {
        draft_id: currentDraft.id,
        account_id: selectedConversation.account_id,
        to_number: selectedConversation.customer_phone,
      });

      setCurrentDraft((prev) => prev ? { ...prev, status: 'sent' } : null);
      notify('Message sent successfully', { type: 'success' });
    } catch (e: any) {
      notify(e.message || 'Failed to send message', { type: 'error' });
    } finally {
      setSendingDraft(false);
    }
  };

  const handleRegenerate = async () => {
    if (!currentDraft) return;
    setRegeneratingDraft(true);
    try {
      const newDraft: Draft = await postJson(`/api/v1/drafts/${currentDraft.id}/regenerate`, {});
      setCurrentDraft(newDraft);
      setDraftBody(newDraft.body);
      notify('Draft regenerated', { type: 'success' });
    } catch (e: any) {
      notify(e.message || 'Failed to regenerate draft', { type: 'error' });
    } finally {
      setRegeneratingDraft(false);
    }
  };

  const handleDiscard = async () => {
    if (!currentDraft) return;
    try {
      await postJson(`/api/v1/drafts/${currentDraft.id}`, { status: 'dismissed' }, 'PATCH');
      setCurrentDraft(null);
      setDraftBody('');
      notify('Draft discarded', { type: 'info' });
    } catch (e: any) {
      notify(e.message || 'Failed to discard draft', { type: 'error' });
    }
  };

  const conversationsPanel = (
    <Paper variant="outlined" sx={{ height: { xs: 'auto', md: '78vh' }, minHeight: { xs: 240, md: 'auto' }, display: 'flex', flexDirection: 'column' }}>
      <Box px={2} py={1.5} borderBottom="1px solid" borderColor="divider">
        <Typography variant="subtitle2" color="text.secondary">Conversations</Typography>
      </Box>
      <Box sx={{ flex: 1, overflow: 'auto', maxHeight: { xs: 320, md: 'none' } }}>
        {loadingAccounts || loadingConversations ? (
          <Box p={4} display="flex" justifyContent="center">
            <CircularProgress size={20} />
          </Box>
        ) : accounts.length === 0 ? (
          <Box p={4} textAlign="center">
            <Typography variant="body2" color="text.secondary">No WhatsApp accounts yet.</Typography>
            <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5, display: 'block' }}>
              Connect WhatsApp to start receiving messages.
            </Typography>
            <Button variant="outlined" size="small" sx={{ mt: 2 }} onClick={() => navigate('/admin/connect')}>
              Connect WhatsApp
            </Button>
          </Box>
        ) : conversations.length === 0 ? (
          <Box p={4} textAlign="center">
            <Typography variant="body2" color="text.secondary">No conversations yet.</Typography>
            <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5, display: 'block' }}>
              Connect WhatsApp to start receiving messages.
            </Typography>
          </Box>
        ) : (
          <List sx={{ p: 0.75 }}>
            {conversations.map((c) => (
              <ListItem disablePadding key={c.id}>
                <ListItemButton
                  selected={c.id === selectedId}
                  onClick={() => {
                    setSelectedId(c.id);
                    if (isSmDown) setMobileTab('thread');
                  }}
                  sx={{ borderRadius: 1.5, mb: 0.25, py: 1 }}
                >
                  <ListItemAvatar sx={{ minWidth: 44 }}>
                    <Badge color="primary" variant="dot" invisible={!c.unread_count}>
                      <Avatar sx={{ width: 34, height: 34, fontSize: '0.8125rem' }}>
                        {(c.customer_name || c.customer_phone)?.[0] || '?'}
                      </Avatar>
                    </Badge>
                  </ListItemAvatar>
                  <ListItemText
                    primary={c.customer_name || c.customer_phone}
                    primaryTypographyProps={{ noWrap: true, fontSize: '0.8125rem', fontWeight: 500 }}
                    secondary={c.preview || (c.last_message_at ? new Date(c.last_message_at).toLocaleString() : '')}
                    secondaryTypographyProps={{ variant: 'caption', noWrap: true }}
                  />
                  <Stack alignItems="flex-end" spacing={0.5} sx={{ ml: 1 }}>
                    <Typography variant="caption" color="text.secondary" fontSize="0.6875rem">
                      {formatRelativeTime(c.last_message_at)}
                    </Typography>
                    <Chip size="small" variant="outlined" label={c.status || 'Open'} sx={{ height: 20, fontSize: '0.625rem' }} />
                  </Stack>
                </ListItemButton>
              </ListItem>
            ))}
          </List>
        )}
      </Box>
    </Paper>
  );

  const threadPanel = (
    <Paper variant="outlined" sx={{ height: { xs: 420, md: '78vh' }, display: 'flex', flexDirection: 'column' }}>
      <Box px={2} py={1.5} borderBottom="1px solid" borderColor="divider">
        <Stack direction="row" spacing={1} alignItems="center" justifyContent="space-between">
          <Box>
            <Typography variant="body2" fontWeight={600}>
              {selectedConversation?.customer_name || selectedConversation?.customer_phone || 'Select a conversation'}
            </Typography>
            {selectedConversation?.customer_email && (
              <Typography variant="caption" color="text.secondary">{selectedConversation.customer_email}</Typography>
            )}
          </Box>
          <Stack direction="row" spacing={0.75} flexWrap="wrap">
            {selectedConversation?.channel && (
              <Chip size="small" label={selectedConversation.channel} variant="outlined" sx={{ height: 22, fontSize: '0.625rem' }} />
            )}
            {selectedConversation?.status && (
              <Chip size="small" label={selectedConversation.status} color="primary" variant="outlined" sx={{ height: 22, fontSize: '0.625rem' }} />
            )}
          </Stack>
        </Stack>
      </Box>
      <Box sx={{ flex: 1, overflow: 'auto', p: 2 }}>
        {!selectedId ? (
          <Box textAlign="center" mt={8}>
            <Typography variant="body2" color="text.secondary">Select a conversation to view messages.</Typography>
          </Box>
        ) : messages.length === 0 ? (
          <Box textAlign="center" mt={8}>
            <Typography variant="body2" color="text.secondary">No messages yet.</Typography>
          </Box>
        ) : (
          messages.map((m) => (
            <Box key={m.id} mb={1} textAlign={m.direction === 'inbound' ? 'left' : 'right'}>
              <Paper
                variant="outlined"
                sx={{
                  display: 'inline-block',
                  px: 1.5,
                  py: 1,
                  maxWidth: isSmDown ? '85%' : '65%',
                  bgcolor: m.direction === 'inbound' ? 'background.paper' : 'rgba(15,118,110,0.05)',
                  borderColor: 'divider',
                  borderRadius: 2,
                }}
              >
                <Typography variant="body2">{m.body_text}</Typography>
              </Paper>
            </Box>
          ))
        )}
      </Box>
    </Paper>
  );

  const confidenceColor = (level?: string) => {
    if (level === 'high') return 'success';
    if (level === 'medium') return 'warning';
    return 'default';
  };

  const draftPanel = (
    <Paper variant="outlined" sx={{ height: { xs: 'auto', md: '78vh' }, minHeight: { xs: 280, md: 'auto' }, display: 'flex', flexDirection: 'column' }}>
      <Box px={2} py={1.5} borderBottom="1px solid" borderColor="divider">
        <Typography variant="subtitle2" color="text.secondary">Draft Reply</Typography>
      </Box>
      <Box sx={{ p: 2, flex: 1, display: 'flex', flexDirection: 'column', gap: 2 }}>
        {loadingDraft ? (
          <Box display="flex" justifyContent="center" alignItems="center" flex={1}>
            <CircularProgress size={20} />
          </Box>
        ) : !selectedId ? (
          <Box textAlign="center" mt={4}>
            <Typography variant="body2" color="text.secondary">Select a conversation to see its draft.</Typography>
          </Box>
        ) : !currentDraft ? (
          <Box textAlign="center" mt={4}>
            <Typography variant="body2" color="text.secondary">No draft generated yet.</Typography>
            <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5, display: 'block' }}>
              A draft will appear here once RAG processing completes.
            </Typography>
          </Box>
        ) : (
          <>
            <Alert severity="info" variant="outlined" sx={{ py: 0.5, '& .MuiAlert-message': { fontSize: '0.75rem' } }}>
              Draft created from your connected sources. Nothing sent yet.
            </Alert>

            <Box sx={{ flex: 1 }}>
              <TextField
                multiline
                minRows={isSmDown ? 6 : 10}
                fullWidth
                value={draftBody}
                onChange={(event) => setDraftBody(event.target.value)}
                placeholder="Draft reply appears here..."
                variant="outlined"
                sx={{
                  '& .MuiOutlinedInput-root': { fontSize: '0.8125rem', lineHeight: 1.6 },
                }}
              />
            </Box>

            {currentDraft.source_ids && currentDraft.source_ids.length > 0 && (
              <Box>
                <Typography variant="caption" color="text.secondary" sx={{ textTransform: 'uppercase', letterSpacing: 0.5, fontWeight: 500 }}>
                  Sources used
                </Typography>
                <Stack direction="row" spacing={0.75} mt={0.5} flexWrap="wrap">
                  {currentDraft.source_ids.map((sid) => (
                    <Chip key={sid} icon={<LinkIcon />} size="small" label={`Source #${sid}`} variant="outlined" sx={{ height: 22, fontSize: '0.625rem' }} />
                  ))}
                </Stack>
              </Box>
            )}

            <Divider />

            <Stack spacing={1}>
              <Button
                variant="contained"
                fullWidth
                size="small"
                onClick={handleApproveAndSend}
                disabled={sendingDraft || currentDraft.status === 'sent'}
              >
                {sendingDraft ? 'Sending...' : currentDraft.status === 'sent' ? 'Sent' : 'Approve & Send'}
              </Button>
              <Stack direction="row" spacing={1}>
                <Button
                  variant="outlined"
                  fullWidth
                  size="small"
                  onClick={handleRegenerate}
                  disabled={regeneratingDraft || sendingDraft}
                >
                  {regeneratingDraft ? 'Regenerating...' : 'Regenerate'}
                </Button>
                <Button
                  variant="text"
                  color="secondary"
                  fullWidth
                  size="small"
                  onClick={handleDiscard}
                  disabled={sendingDraft}
                >
                  Discard
                </Button>
              </Stack>
            </Stack>

            <Box mt="auto">
              <Chip
                size="small"
                label={`Confidence: ${currentDraft.confidence_level ?? 'unknown'}`}
                color={confidenceColor(currentDraft.confidence_level) as any}
                variant="outlined"
                sx={{ height: 22, fontSize: '0.625rem' }}
              />
            </Box>
          </>
        )}
      </Box>
    </Paper>
  );

  return (
    <Box sx={{ p: { xs: 1.5, sm: 2.5 }, bgcolor: 'background.default', minHeight: '100%' }}>
      <Box mb={2}>
        <Typography variant="h5" fontWeight={700}>Inbox</Typography>
        <Typography variant="body2" color="text.secondary">
          Draft replies are generated from your sources and require your approval.
        </Typography>
      </Box>

      {error && (
        <Alert severity="warning" sx={{ mb: 2 }}>{error}</Alert>
      )}

      {isSmDown && (
        <Tabs
          value={mobileTab}
          onChange={(_, value) => setMobileTab(value)}
          variant="fullWidth"
          sx={{ mb: 2, minHeight: 36 }}
        >
          <Tab label="Conversations" value="conversations" sx={{ minHeight: 36, fontSize: '0.75rem' }} />
          <Tab label="Thread" value="thread" sx={{ minHeight: 36, fontSize: '0.75rem' }} />
          <Tab label="Draft" value="draft" sx={{ minHeight: 36, fontSize: '0.75rem' }} />
        </Tabs>
      )}

      {isSmDown ? (
        <Box>
          {mobileTab === 'conversations' && conversationsPanel}
          {mobileTab === 'thread' && threadPanel}
          {mobileTab === 'draft' && draftPanel}
        </Box>
      ) : (
        <Grid container spacing={2}>
          <Grid item xs={12} md={3}>{conversationsPanel}</Grid>
          <Grid item xs={12} md={5}>{threadPanel}</Grid>
          <Grid item xs={12} md={4}>{draftPanel}</Grid>
        </Grid>
      )}
    </Box>
  );
}
