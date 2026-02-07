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
  Accordion,
  AccordionSummary,
  AccordionDetails,
  Divider,
  Badge,
  Tabs,
  Tab,
  ToggleButtonGroup,
  ToggleButton,
  Switch,
  FormControlLabel,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { useNotify } from 'react-admin';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import LinkIcon from '@mui/icons-material/Link';

type Conversation = {
  id: number;
  customer_phone: string;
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

const fetchJson = async (url: string) => {
  const token = localStorage.getItem('token');
  const res = await fetch(url, {
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  });
  if (!res.ok) throw new Error('Failed to fetch');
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
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [mobileTab, setMobileTab] = useState<'conversations' | 'thread' | 'draft'>('conversations');
  const notify = useNotify();
  const theme = useTheme();
  const isSmDown = useMediaQuery(theme.breakpoints.down('sm'));

  const draftVersions = useMemo(
    () => [
      {
        id: 'v1',
        label: 'V1',
        createdAt: '2m ago',
        tone: 'friendly',
        body:
          "Hey there! Thanks for reaching out. I checked Order #4831 and it looks like it's running a bit late. It should arrive within 2 business days. I'll keep an eye on it for you.",
      },
      {
        id: 'v2',
        label: 'V2',
        createdAt: '1m ago',
        tone: 'proactive',
        body:
          "Thanks for the heads up! I pulled the latest tracking for Order #4831. It's delayed but still in transit and should arrive within 48 hours. If it doesn't land by then, I can open a carrier ticket right away.",
      },
      {
        id: 'v3',
        label: 'V3',
        createdAt: 'just now',
        tone: 'concise',
        body:
          "Appreciate your patience. Order #4831 is delayed in transit and is expected within 48 hours. Reply here if it doesn't arrive and I'll start a carrier investigation.",
      },
    ],
    []
  );

  const [draftVersionIndex, setDraftVersionIndex] = useState(2);
  const [tone, setTone] = useState<string | null>('concise');
  const [showDiff, setShowDiff] = useState(false);
  const [draftBody, setDraftBody] = useState(draftVersions[2]?.body || '');

  const selectedConversation = useMemo(
    () => conversations.find((c) => c.id === selectedId) || null,
    [conversations, selectedId]
  );

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const data = await fetchJson('/api/v1/conversations?account_id=1');
        setConversations(data);
        if (data.length > 0) {
          setSelectedId(data[0].id);
        }
      } catch (e: any) {
        setError('Failed to load conversations.');
        notify('Failed to load inbox', { type: 'error' });
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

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
    setDraftBody(draftVersions[draftVersionIndex]?.body || '');
  }, [draftVersionIndex, draftVersions]);

  const conversationsPanel = (
    <Paper variant="outlined" sx={{ height: { xs: 'auto', md: '75vh' }, minHeight: { xs: 240, md: 'auto' }, display: 'flex', flexDirection: 'column' }}>
      <Box px={2} py={1.5} borderBottom="1px solid" borderColor="divider">
        <Typography variant="subtitle2" color="text.secondary">Conversations</Typography>
      </Box>
      <Box sx={{ flex: 1, overflow: 'auto', maxHeight: { xs: 320, md: 'none' } }}>
        {loading ? (
          <Box p={2} display="flex" justifyContent="center">
            <CircularProgress size={20} />
          </Box>
        ) : conversations.length === 0 ? (
          <Box p={3} textAlign="center">
            <Typography variant="body2" color="text.secondary">No conversations yet.</Typography>
          </Box>
        ) : (
          <List sx={{ p: 1 }}>
            {conversations.map((c) => (
              <ListItem disablePadding key={c.id}>
                <ListItemButton
                  selected={c.id === selectedId}
                  onClick={() => {
                    setSelectedId(c.id);
                    if (isSmDown) setMobileTab('thread');
                  }}
                  sx={{ borderRadius: 2, mb: 0.5 }}
                >
                  <ListItemAvatar>
                    <Badge color="primary" variant="dot" invisible={!c.unread_count}>
                      <Avatar>{(c.customer_name || c.customer_phone)?.[0] || '?'}</Avatar>
                    </Badge>
                  </ListItemAvatar>
                  <ListItemText
                    primary={c.customer_name || c.customer_phone}
                    primaryTypographyProps={{ noWrap: true }}
                    secondary={c.preview || (c.last_message_at ? new Date(c.last_message_at).toLocaleString() : '')}
                    secondaryTypographyProps={{ variant: 'caption', noWrap: true }}
                  />
                  <Stack alignItems="flex-end" spacing={0.5}>
                    <Typography variant="caption" color="text.secondary">{formatRelativeTime(c.last_message_at)}</Typography>
                    <Chip size="small" variant="outlined" label={c.status || 'Open'} />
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
    <Paper variant="outlined" sx={{ height: { xs: 420, md: '75vh' }, display: 'flex', flexDirection: 'column' }}>
      <Box px={2} py={1.5} borderBottom="1px solid" borderColor="divider">
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems={{ sm: 'center' }} justifyContent="space-between">
          <Box>
            <Typography variant="subtitle2" color="text.secondary">Thread</Typography>
            <Typography variant="body1" fontWeight={600}>
              {selectedConversation?.customer_name || selectedConversation?.customer_phone || 'Select a conversation'}
            </Typography>
            {selectedConversation?.customer_email && (
              <Typography variant="caption" color="text.secondary">{selectedConversation.customer_email}</Typography>
            )}
          </Box>
          <Stack direction="row" spacing={1} flexWrap="wrap">
            {selectedConversation?.unread_count ? (
              <Chip size="small" label={`${selectedConversation.unread_count} unread`} variant="outlined" />
            ) : null}
            {selectedConversation?.customer_company && (
              <Chip size="small" label={selectedConversation.customer_company} variant="outlined" />
            )}
            {selectedConversation?.channel && (
              <Chip size="small" label={selectedConversation.channel} variant="outlined" />
            )}
            {selectedConversation?.locale && (
              <Chip size="small" label={selectedConversation.locale} variant="outlined" />
            )}
            {selectedConversation?.status && (
              <Chip size="small" label={selectedConversation.status} color="secondary" variant="outlined" />
            )}
          </Stack>
        </Stack>
      </Box>
      <Box sx={{ flex: 1, overflow: 'auto', p: 2 }}>
        {!selectedId ? (
          <Box textAlign="center" mt={6}>
            <Typography variant="body2" color="text.secondary">Select a conversation to view messages.</Typography>
          </Box>
        ) : messages.length === 0 ? (
          <Box textAlign="center" mt={6}>
            <Typography variant="body2" color="text.secondary">No messages yet.</Typography>
          </Box>
        ) : (
          messages.map((m) => (
            <Box key={m.id} mb={1.25} textAlign={m.direction === 'inbound' ? 'left' : 'right'}>
              <Paper
                variant="outlined"
                sx={{
                  display: 'inline-block',
                  px: 1.5,
                  py: 1,
                  maxWidth: isSmDown ? '85%' : '65%',
                  bgcolor: m.direction === 'inbound' ? 'background.paper' : 'rgba(15,118,110,0.06)',
                  borderColor: 'divider'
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

  const draftPanel = (
    <Paper variant="outlined" sx={{ height: { xs: 'auto', md: '75vh' }, minHeight: { xs: 280, md: 'auto' }, display: 'flex', flexDirection: 'column' }}>
      <Box px={2} py={1.5} borderBottom="1px solid" borderColor="divider">
        <Typography variant="subtitle2" color="text.secondary">Draft Reply</Typography>
      </Box>
      <Box sx={{ p: 2, flex: 1, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
        <Alert severity="info" variant="outlined">
          Local trust: Draft created from your connected sources. Nothing was sent yet.
        </Alert>

        <Box>
          <Typography variant="caption" color="text.secondary" sx={{ textTransform: 'uppercase', letterSpacing: 0.6 }}>
            Citations
          </Typography>
          <Stack direction="row" spacing={1} mt={0.75} flexWrap="wrap">
            <Chip icon={<LinkIcon />} size="small" label="Order #4831" variant="outlined" />
            <Chip icon={<LinkIcon />} size="small" label="Policy: Shipping" variant="outlined" />
            <Chip icon={<LinkIcon />} size="small" label="Last reply 2d ago" variant="outlined" />
          </Stack>
        </Box>

        <Accordion disableGutters elevation={0} sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 2 }}>
          <AccordionSummary expandIcon={<ExpandMoreIcon />}>
            <Typography variant="subtitle2">Why this draft</Typography>
          </AccordionSummary>
          <AccordionDetails>
            <Stack spacing={1}>
              <Typography variant="body2" color="text.secondary">• Mirrors your last resolved response for delivery delays.</Typography>
              <Typography variant="body2" color="text.secondary">• Uses tone: friendly, concise, and proactive.</Typography>
              <Typography variant="body2" color="text.secondary">• Pulls latest tracking status from Order #4831.</Typography>
            </Stack>
          </AccordionDetails>
        </Accordion>

        <TextField
          multiline
          minRows={7}
          fullWidth
          placeholder="Draft reply appears here..."
          helperText="Review, edit, and approve before sending."
        />

        <Box>
          <Typography variant="caption" color="text.secondary" sx={{ textTransform: 'uppercase', letterSpacing: 0.6 }}>
            Safety checklist
          </Typography>
          <Stack spacing={0.5} mt={0.75}>
            {['No sensitive data shared', 'Promises match policy', 'Clear next step for customer'].map((item) => (
              <Stack key={item} direction="row" spacing={0.75} alignItems="center">
                <CheckCircleIcon fontSize="small" color="success" />
                <Typography variant="body2" color="text.secondary">{item}</Typography>
              </Stack>
            ))}
          </Stack>
        </Box>

        <Divider />

        <Stack direction={isSmDown ? 'column' : 'row'} spacing={1} justifyContent={isSmDown ? 'stretch' : 'flex-end'} alignItems={isSmDown ? 'stretch' : 'center'}>
          <Button variant="contained" fullWidth={isSmDown} sx={{ minWidth: isSmDown ? '100%' : 0 }}>Approve & Send</Button>
          <Button variant="outlined" fullWidth={isSmDown} sx={{ minWidth: isSmDown ? '100%' : 0 }}>Regenerate</Button>
          <Button variant="text" color="secondary" fullWidth={isSmDown} sx={{ minWidth: isSmDown ? '100%' : 0 }}>Discard</Button>
        </Stack>

        <Box mt="auto" pt={0.5}>
          <Chip size="small" label="Confidence: High" color="success" variant="outlined" />
        </Box>
      </Box>
    </Paper>
  );

  return (
    <Box sx={{ p: { xs: 2, sm: 3 }, bgcolor: 'background.default', minHeight: '100%' }}>
      <Box mb={{ xs: 1.5, sm: 2 }}>
        <Typography variant="h5" fontWeight={700}>Inbox</Typography>
        <Typography variant="body2" color="text.secondary">
          Draft replies are generated from your sources and require your approval.
        </Typography>
      </Box>

      {error && (
        <Alert severity="warning" sx={{ mb: 2 }}>{error}</Alert>
      )}
      <Grid container spacing={2.5}>
        <Grid item xs={12} md={3}>
          <Paper variant="outlined" sx={{ height: { xs: 'auto', md: '75vh' }, minHeight: { xs: 240, md: 'auto' }, display: 'flex', flexDirection: 'column' }}>
            <Box px={2} py={1.5} borderBottom="1px solid" borderColor="divider">
              <Typography variant="subtitle2" color="text.secondary">Conversations</Typography>
            </Box>
            <Box sx={{ flex: 1, overflow: 'auto', maxHeight: { xs: 280, md: 'none' } }}>
              {loading ? (
                <Box p={2} display="flex" justifyContent="center">
                  <CircularProgress size={20} />
                </Box>
              ) : conversations.length === 0 ? (
                <Box p={3} textAlign="center">
                  <Typography variant="body2" color="text.secondary">No conversations yet.</Typography>
                </Box>
              ) : (
                <List sx={{ p: 1 }}>
                  {conversations.map((c) => (
                    <ListItem disablePadding key={c.id}>
                      <ListItemButton
                        selected={c.id === selectedId}
                        onClick={() => {
                          setSelectedId(c.id);
                          if (isSmDown) setMobileTab('thread');
                        }}
                        sx={{ borderRadius: 2, mb: 0.5 }}
                      >
                        <ListItemAvatar>
                          <Badge color="primary" variant="dot" invisible={!c.unread_count}>
                            <Avatar>{(c.customer_name || c.customer_phone)?.[0] || '?'}</Avatar>
                          </Badge>
                        </ListItemAvatar>
                        <ListItemText
                          primary={c.customer_name || c.customer_phone}
                          primaryTypographyProps={{ noWrap: true }}
                          secondary={c.preview || (c.last_message_at ? new Date(c.last_message_at).toLocaleString() : '')}
                          secondaryTypographyProps={{ variant: 'caption', noWrap: true }}
                        />
                        <Stack alignItems="flex-end" spacing={0.5}>
                          <Typography variant="caption" color="text.secondary">{formatRelativeTime(c.last_message_at)}</Typography>
                          <Chip size="small" variant="outlined" label={c.status || 'Open'} />
                        </Stack>
                      </ListItemButton>
                    </ListItem>
                  ))}
                </List>
              )}
            </Box>
          </Paper>
        </Grid>

        <Grid item xs={12} md={6}>
          <Paper variant="outlined" sx={{ height: { xs: 420, md: '75vh' }, display: 'flex', flexDirection: 'column' }}>
            <Box px={2} py={1.5} borderBottom="1px solid" borderColor="divider">
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems={{ sm: 'center' }} justifyContent="space-between">
                <Box>
                  <Typography variant="subtitle2" color="text.secondary">Thread</Typography>
                  <Typography variant="body1" fontWeight={600}>
                    {selectedConversation?.customer_name || selectedConversation?.customer_phone || 'Select a conversation'}
                  </Typography>
                  {selectedConversation?.customer_email && (
                    <Typography variant="caption" color="text.secondary">{selectedConversation.customer_email}</Typography>
                  )}
                </Box>
                <Stack direction="row" spacing={1} flexWrap="wrap">
                  {selectedConversation?.unread_count ? (
                    <Chip size="small" label={`${selectedConversation.unread_count} unread`} variant="outlined" />
                  ) : null}
                  {selectedConversation?.customer_company && (
                    <Chip size="small" label={selectedConversation.customer_company} variant="outlined" />
                  )}
                  {selectedConversation?.channel && (
                    <Chip size="small" label={selectedConversation.channel} variant="outlined" />
                  )}
                  {selectedConversation?.locale && (
                    <Chip size="small" label={selectedConversation.locale} variant="outlined" />
                  )}
                  {selectedConversation?.status && (
                    <Chip size="small" label={selectedConversation.status} color="secondary" variant="outlined" />
                  )}
                </Stack>
              </Stack>
            </Box>
            <Box sx={{ flex: 1, overflow: 'auto', p: 2 }}>
              {!selectedId ? (
                <Box textAlign="center" mt={6}>
                  <Typography variant="body2" color="text.secondary">Select a conversation to view messages.</Typography>
                </Box>
              ) : messages.length === 0 ? (
                <Box textAlign="center" mt={6}>
                  <Typography variant="body2" color="text.secondary">No messages yet.</Typography>
                </Box>
              ) : (
                messages.map((m) => (
                  <Box key={m.id} mb={1.25} textAlign={m.direction === 'inbound' ? 'left' : 'right'}>
                    <Paper
                      variant="outlined"
                      sx={{
                        display: 'inline-block',
                        px: 1.5,
                        py: 1,
                        maxWidth: isSmDown ? '85%' : '65%',
                        bgcolor: m.direction === 'inbound' ? 'background.paper' : 'rgba(15,118,110,0.06)',
                        borderColor: 'divider'
                      }}
                    >
                      <Typography variant="body2">{m.body_text}</Typography>
                    </Paper>
                  </Box>
                ))
              )}
            </Box>
          </Paper>
        </Grid>

        <Grid item xs={12} md={3}>
          <Paper variant="outlined" sx={{ height: { xs: 'auto', md: '75vh' }, minHeight: { xs: 280, md: 'auto' }, display: 'flex', flexDirection: 'column' }}>
            <Box px={2} py={1.5} borderBottom="1px solid" borderColor="divider">
              <Typography variant="subtitle2" color="text.secondary">Draft Reply</Typography>
            </Box>
            <Box sx={{ p: 2, flex: 1, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              <Alert severity="info" variant="outlined">
                Local trust: Draft created from your connected sources. Nothing was sent yet.
              </Alert>

              <Box>
                <Typography variant="caption" color="text.secondary" sx={{ textTransform: 'uppercase', letterSpacing: 0.6 }}>
                  Tone selector
                </Typography>
                <ToggleButtonGroup
                  color="primary"
                  size="small"
                  value={tone}
                  exclusive
                  onChange={(_, value) => value && setTone(value)}
                  sx={{ mt: 0.75, flexWrap: 'wrap' }}
                >
                  <ToggleButton value="concise">Concise</ToggleButton>
                  <ToggleButton value="friendly">Friendly</ToggleButton>
                  <ToggleButton value="proactive">Proactive</ToggleButton>
                  <ToggleButton value="formal">Formal</ToggleButton>
                </ToggleButtonGroup>
                <Typography variant="caption" color="text.secondary" display="block" mt={0.75}>
                  Switching tone re-runs the draft generation without sending.
                </Typography>
              </Box>

              <Box>
                <Stack direction="row" alignItems="center" justifyContent="space-between">
                  <Typography variant="caption" color="text.secondary" sx={{ textTransform: 'uppercase', letterSpacing: 0.6 }}>
                    Draft versions
                  </Typography>
                  <Chip size="small" label={`${draftVersions.length} versions`} variant="outlined" />
                </Stack>
                <Tabs
                  value={draftVersionIndex}
                  onChange={(_, value) => setDraftVersionIndex(value)}
                  variant="scrollable"
                  allowScrollButtonsMobile
                  sx={{ mt: 0.75, minHeight: 36 }}
                >
                  {draftVersions.map((version) => (
                    <Tab key={version.id} label={version.label} sx={{ minHeight: 36 }} />
                  ))}
                </Tabs>
                <Stack direction="row" spacing={1} mt={1} flexWrap="wrap">
                  <Chip size="small" label={draftVersions[draftVersionIndex]?.createdAt} variant="outlined" />
                  <Chip size="small" label={`Tone: ${draftVersions[draftVersionIndex]?.tone}`} />
                  <Chip size="small" label="Edited" variant="outlined" />
                </Stack>
                <FormControlLabel
                  sx={{ mt: 1 }}
                  control={(
                    <Switch
                      size="small"
                      checked={showDiff}
                      onChange={(event) => setShowDiff(event.target.checked)}
                    />
                  )}
                  label="Show diff vs previous"
                />
                {showDiff && (
                  <Box
                    sx={{
                      border: '1px dashed',
                      borderColor: 'divider',
                      borderRadius: 2,
                      p: 1.5,
                      mt: 0.5,
                      bgcolor: 'background.paper',
                    }}
                  >
                    <Typography variant="caption" color="text.secondary" display="block" mb={1}>
                      Diff preview
                    </Typography>
                    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
                      <Paper variant="outlined" sx={{ p: 1.25, flex: 1, bgcolor: 'background.default' }}>
                        <Typography variant="caption" color="text.secondary">Previous</Typography>
                        <Typography variant="body2" mt={0.5}>
                          {draftVersions[Math.max(0, draftVersionIndex - 1)]?.body}
                        </Typography>
                      </Paper>
                      <Paper variant="outlined" sx={{ p: 1.25, flex: 1, bgcolor: 'rgba(15,118,110,0.06)' }}>
                        <Typography variant="caption" color="text.secondary">Current</Typography>
                        <Typography variant="body2" mt={0.5}>
                          {draftVersions[draftVersionIndex]?.body}
                        </Typography>
                      </Paper>
                    </Stack>
                  </Box>
                )}
              </Box>

              <Box>
                <Typography variant="caption" color="text.secondary" sx={{ textTransform: 'uppercase', letterSpacing: 0.6 }}>
                  Citations
                </Typography>
                <Stack direction="row" spacing={1} mt={0.75} flexWrap="wrap">
                  <Chip icon={<LinkIcon />} size="small" label="Order #4831" variant="outlined" />
                  <Chip icon={<LinkIcon />} size="small" label="Policy: Shipping" variant="outlined" />
                  <Chip icon={<LinkIcon />} size="small" label="Last reply 2d ago" variant="outlined" />
                </Stack>
              </Box>

              <Accordion disableGutters elevation={0} sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 2 }}>
                <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                  <Typography variant="subtitle2">Why this draft</Typography>
                </AccordionSummary>
                <AccordionDetails>
                  <Stack spacing={1}>
                    <Typography variant="body2" color="text.secondary">• Mirrors your last resolved response for delivery delays.</Typography>
                    <Typography variant="body2" color="text.secondary">• Uses tone: friendly, concise, and proactive.</Typography>
                    <Typography variant="body2" color="text.secondary">• Pulls latest tracking status from Order #4831.</Typography>
                  </Stack>
                </AccordionDetails>
              </Accordion>

              <TextField
                multiline
                minRows={7}
                fullWidth
                value={draftBody}
                onChange={(event) => setDraftBody(event.target.value)}
                placeholder="Draft reply appears here..."
                helperText="Review, edit, and approve before sending."
              />

              <Box>
                <Typography variant="caption" color="text.secondary" sx={{ textTransform: 'uppercase', letterSpacing: 0.6 }}>
                  Safety checklist
                </Typography>
                <Stack spacing={0.5} mt={0.75}>
                  {['No sensitive data shared', 'Promises match policy', 'Clear next step for customer'].map((item) => (
                    <Stack key={item} direction="row" spacing={0.75} alignItems="center">
                      <CheckCircleIcon fontSize="small" color="success" />
                      <Typography variant="body2" color="text.secondary">{item}</Typography>
                    </Stack>
                  ))}
                </Stack>
              </Box>

              <Divider />

              <Stack direction={isSmDown ? 'column' : 'row'} spacing={1} justifyContent={isSmDown ? 'stretch' : 'flex-end'} alignItems={isSmDown ? 'stretch' : 'center'}>
                <Button variant="contained" fullWidth={isSmDown} sx={{ minWidth: isSmDown ? '100%' : 0 }}>Approve & Send</Button>
                <Button variant="outlined" fullWidth={isSmDown} sx={{ minWidth: isSmDown ? '100%' : 0 }}>Regenerate</Button>
                <Button variant="text" color="secondary" fullWidth={isSmDown} sx={{ minWidth: isSmDown ? '100%' : 0 }}>Discard</Button>
              </Stack>

              <Box mt="auto" pt={0.5}>
                <Chip size="small" label="Confidence: High" color="success" variant="outlined" />
              </Box>
            </Box>
          </Paper>
        </Grid>
      </Grid>
    </Box>
  );
}
