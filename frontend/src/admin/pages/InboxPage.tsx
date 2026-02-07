import React, { useEffect, useState } from 'react';
import { Box, Grid, Paper, Typography, List, ListItem, ListItemAvatar, Avatar, ListItemText, Chip, Divider, Button, TextField, Stack, CircularProgress } from '@mui/material';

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
    <Box p={2}>
      <Box mb={2}>
        <Typography variant="h5" fontWeight={700}>Inbox</Typography>
        <Typography variant="body2" color="text.secondary">Draft replies are generated from your sources and require your approval.</Typography>
      </Box>
      <Grid container spacing={2}>
        <Grid item xs={12} md={3}>
          <Paper variant="outlined" sx={{ height: '75vh', overflow: 'auto' }}>
            <Box p={1}>
              <Typography variant="subtitle2" color="text.secondary">Conversations</Typography>
            </Box>
            {loading ? (
              <Box p={2} display="flex" justifyContent="center"><CircularProgress size={20} /></Box>
            ) : (
              <List>
                {conversations.map((c) => (
                  <ListItem key={c.id} button selected={c.id === selectedId} onClick={() => setSelectedId(c.id)}>
                    <ListItemAvatar><Avatar>{c.customer_phone?.[0] || '?'}</Avatar></ListItemAvatar>
                    <ListItemText primary={c.customer_phone} secondary={c.last_message_at ? new Date(c.last_message_at).toLocaleString() : ''} />
                    <Stack alignItems="flex-end" spacing={0.5}>
                      <Chip size="small" label="Open" />
                    </Stack>
                  </ListItem>
                ))}
              </List>
            )}
          </Paper>
        </Grid>
        <Grid item xs={12} md={6}>
          <Paper variant="outlined" sx={{ height: '75vh', overflow: 'auto', p: 2 }}>
            <Typography variant="subtitle2" color="text.secondary" mb={1}>Thread</Typography>
            {messages.map((m) => (
              <Box key={m.id} mb={1} textAlign={m.direction === 'inbound' ? 'left' : 'right'}>
                <Paper sx={{ display: 'inline-block', p: 1.5, maxWidth: '70%' }}>
                  <Typography variant="body2">{m.body_text}</Typography>
                </Paper>
              </Box>
            ))}
          </Paper>
        </Grid>
        <Grid item xs={12} md={3}>
          <Paper variant="outlined" sx={{ height: '75vh', p: 2 }}>
            <Typography variant="subtitle2" color="text.secondary">Draft Reply</Typography>
            <Divider sx={{ my: 1 }} />
            <TextField
              multiline
              minRows={8}
              fullWidth
              placeholder="Draft reply appears here..."
            />
            <Stack direction="row" spacing={1} mt={2}>
              <Button variant="contained">Approve & Send (Manual)</Button>
              <Button variant="outlined">Regenerate</Button>
            </Stack>
            <Box mt={2}>
              <Chip size="small" label="Confidence: High" color="success" />
            </Box>
          </Paper>
        </Grid>
      </Grid>
    </Box>
  );
};
