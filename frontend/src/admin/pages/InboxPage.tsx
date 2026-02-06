import React from 'react';
import { Box, Grid, Paper, Typography, List, ListItem, ListItemAvatar, Avatar, ListItemText, Chip, Divider, Button, TextField, Stack } from '@mui/material';

const mockConversations = [
  { id: 1, name: 'Aditi', last: 'Is 2BHK available?', time: '2m', status: 'Open' },
  { id: 2, name: 'Rahul', last: 'Pricing for tutoring?', time: '8m', status: 'Pending' },
  { id: 3, name: 'Neha', last: 'Can I reschedule?', time: '1h', status: 'Open' },
];

const mockMessages = [
  { id: 1, from: 'customer', text: 'Hi, is the 2BHK still available?' },
  { id: 2, from: 'agent', text: 'Yes, it is. Would you like to schedule a visit?' },
];

export const InboxPage: React.FC = () => {
  return (
    <Box p={2}>
      <Typography variant="h5" fontWeight={600} mb={2}>Inbox</Typography>
      <Grid container spacing={2}>
        <Grid item xs={12} md={3}>
          <Paper variant="outlined" sx={{ height: '75vh', overflow: 'auto' }}>
            <Box p={1}>
              <Typography variant="subtitle2" color="text.secondary">Conversations</Typography>
            </Box>
            <List>
              {mockConversations.map((c) => (
                <ListItem key={c.id} button>
                  <ListItemAvatar><Avatar>{c.name[0]}</Avatar></ListItemAvatar>
                  <ListItemText primary={c.name} secondary={c.last} />
                  <Stack alignItems="flex-end" spacing={0.5}>
                    <Typography variant="caption">{c.time}</Typography>
                    <Chip size="small" label={c.status} />
                  </Stack>
                </ListItem>
              ))}
            </List>
          </Paper>
        </Grid>
        <Grid item xs={12} md={6}>
          <Paper variant="outlined" sx={{ height: '75vh', overflow: 'auto', p: 2 }}>
            <Typography variant="subtitle2" color="text.secondary" mb={1}>Thread</Typography>
            {mockMessages.map((m) => (
              <Box key={m.id} mb={1} textAlign={m.from === 'customer' ? 'left' : 'right'}>
                <Paper sx={{ display: 'inline-block', p: 1.5, maxWidth: '70%' }}>
                  <Typography variant="body2">{m.text}</Typography>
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
              <Button variant="contained">Approve & Send</Button>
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
