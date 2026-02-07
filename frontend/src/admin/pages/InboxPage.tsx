import React, { useEffect, useState } from 'react';
import { Box, Grid, Paper, Typography, List, ListItem, ListItemAvatar, Avatar, ListItemText, Chip, Button, TextField, Stack, CircularProgress, ListItemButton, useMediaQuery } from '@mui/material';
import { useTheme } from '@mui/material/styles';

type Conversation = {
  id: number;
  customer_phone: string;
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

export const InboxPage: React.FC = () => {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const theme = useTheme();
  const isSmDown = useMediaQuery(theme.breakpoints.down('sm'));

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const data = await fetchJson('/api/v1/conversations?account_id=1');
        setConversations(data);
        if (data.length > 0) {
          setSelectedId(data[0].id);
        }
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  useEffect(() => {
    if (!selectedId) return;
    const loadMessages = async () => {
      const data = await fetchJson(`/api/v1/conversations/${selectedId}/messages`);
      setMessages(data);
    };
    loadMessages();
  }, [selectedId]);

  return (
    <Box sx={{ p: { xs: 2, sm: 3 }, bgcolor: 'background.default', minHeight: '100%' }}>
      <Box mb={{ xs: 1.5, sm: 2 }}>
        <Typography variant="h5" fontWeight={700}>Inbox</Typography>
        <Typography variant="body2" color="text.secondary">
          Draft replies are generated from your sources and require your approval.
        </Typography>
      </Box>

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
                        onClick={() => setSelectedId(c.id)}
                        sx={{ borderRadius: 2, mb: 0.5 }}
                      >
                        <ListItemAvatar>
                          <Avatar>{c.customer_phone?.[0] || '?'}</Avatar>
                        </ListItemAvatar>
                        <ListItemText
                          primary={c.customer_phone}
                          primaryTypographyProps={{ noWrap: true }}
                          secondary={c.last_message_at ? new Date(c.last_message_at).toLocaleString() : ''}
                          secondaryTypographyProps={{ variant: 'caption', noWrap: true }}
                        />
                        <Chip size="small" variant="outlined" label="Open" />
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
              <Typography variant="subtitle2" color="text.secondary">Thread</Typography>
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
            <Box sx={{ p: 2, flex: 1, display: 'flex', flexDirection: 'column' }}>
              <TextField
                multiline
                minRows={8}
                fullWidth
                placeholder="Draft reply appears here..."
                helperText="Edit before sending or regenerate a new draft."
              />
              <Stack direction={isSmDown ? 'column' : 'row'} spacing={1} mt={2} justifyContent={isSmDown ? 'stretch' : 'flex-end'} alignItems={isSmDown ? 'stretch' : 'center'}>
                <Button variant="contained" fullWidth={isSmDown} sx={{ minWidth: isSmDown ? '100%' : 0 }}>Approve & Send</Button>
                <Button variant="outlined" fullWidth={isSmDown} sx={{ minWidth: isSmDown ? '100%' : 0 }}>Regenerate</Button>
                <Button variant="text" color="secondary" fullWidth={isSmDown} sx={{ minWidth: isSmDown ? '100%' : 0 }}>Discard</Button>
              </Stack>
              <Box mt="auto" pt={2}>
                <Chip size="small" label="Confidence: High" color="success" variant="outlined" />
              </Box>
            </Box>
          </Paper>
        </Grid>
      </Grid>
    </Box>
  );
}
