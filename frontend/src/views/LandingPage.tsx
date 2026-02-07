import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AppBar,
  Toolbar,
  Box,
  Container,
  Typography,
  Button,
  Chip,
  Grid,
  Card,
  CardContent,
  Stack,
  Divider,
} from '@mui/material';

export function LandingPage() {
  const navigate = useNavigate();

  return (
    <Box sx={{ bgcolor: 'background.default', minHeight: '100vh' }}>
      <AppBar position="sticky" color="inherit" elevation={0} sx={{ borderBottom: '1px solid', borderColor: 'divider' }}>
        <Toolbar sx={{ gap: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <Box sx={{ width: 40, height: 40, borderRadius: 2, bgcolor: 'primary.main', color: 'white', display: 'grid', placeItems: 'center', fontWeight: 700 }}>
              D
            </Box>
            <Box>
              <Typography variant="h6" fontWeight={700}>Draftly</Typography>
              <Typography variant="caption" color="text.secondary">WhatsApp workflow assistant</Typography>
            </Box>
          </Box>
          <Box sx={{ ml: 'auto', display: 'flex', gap: 1 }}>
            <Button variant="outlined" onClick={() => navigate('/login')}>Sign in</Button>
            <Button variant="contained" onClick={() => navigate('/signup')}>Connect WhatsApp</Button>
          </Box>
        </Toolbar>
      </AppBar>

      <Container sx={{ py: 8 }} maxWidth="lg">
        <Grid container spacing={4} alignItems="center">
          <Grid item xs={12} md={6}>
            <Stack spacing={2}>
              <Chip label="Inbox clarity, on autopilot" variant="outlined" sx={{ width: 'fit-content', letterSpacing: '0.2em' }} />
              <Typography variant="h3" fontWeight={700}>
                Draftly turns WhatsApp into your fastest, cleanest support workflow.
              </Typography>
              <Typography color="text.secondary">
                Triage, draft, and schedule replies in one shared inbox. Reduce response time, keep your brand voice consistent, and never lose a customer thread again.
              </Typography>
              <Stack direction="row" spacing={2}>
                <Button variant="contained" size="large" onClick={() => navigate('/signup')}>Connect WhatsApp</Button>
                <Button variant="outlined" size="large" onClick={() => navigate('/login')}>See a demo</Button>
              </Stack>
              <Stack direction="row" spacing={2} color="text.secondary">
                <Typography variant="body2">• Official WhatsApp Cloud API compatible</Typography>
                <Typography variant="body2">• Shared inbox for every teammate</Typography>
              </Stack>
            </Stack>
          </Grid>
          <Grid item xs={12} md={6}>
            <Card variant="outlined" sx={{ borderRadius: 3 }}>
              <CardContent>
                <Stack spacing={2}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Box>
                      <Typography variant="caption" color="text.secondary" sx={{ letterSpacing: '0.2em' }}>LIVE QUEUE</Typography>
                      <Typography variant="h6" fontWeight={700}>Today in Draftly</Typography>
                    </Box>
                    <Chip label="SLA healthy" color="success" variant="outlined" />
                  </Box>
                  {[
                    { name: 'Aarav Patel', status: 'Order status', note: 'Waiting for courier update' },
                    { name: 'Sasha Lee', status: 'Pricing question', note: 'Draft ready, needs approval' },
                    { name: 'Nikita Rao', status: 'Refund request', note: 'Scheduled follow-up in 2h' },
                  ].map((item) => (
                    <Card key={item.name} variant="outlined" sx={{ borderRadius: 2 }}>
                      <CardContent>
                        <Typography fontWeight={600}>{item.name}</Typography>
                        <Typography variant="body2" color="text.secondary">{item.status}</Typography>
                        <Typography variant="caption" color="text.secondary">{item.note}</Typography>
                      </CardContent>
                    </Card>
                  ))}
                  <Box sx={{ bgcolor: 'primary.main', color: 'white', borderRadius: 2, p: 2 }}>
                    <Typography variant="body2">
                      Draftly auto-tags high-value customers and pre-fills responses with your saved templates.
                    </Typography>
                  </Box>
                </Stack>
              </CardContent>
            </Card>
          </Grid>
        </Grid>
      </Container>

      <Box sx={{ bgcolor: 'grey.50', py: 8 }}>
        <Container maxWidth="lg">
          <Grid container spacing={3}>
            {[
              {
                title: 'Unified inbox',
                description: 'Keep WhatsApp threads, notes, and assignments in one place so the whole team stays aligned.',
              },
              {
                title: 'Faster replies',
                description: 'Draft responses in seconds with saved templates, tone controls, and smart suggestions.',
              },
              {
                title: 'Reliable handoffs',
                description: 'Assign owners, set SLAs, and track who replied so nothing falls through the cracks.',
              },
            ].map((feature) => (
              <Grid item xs={12} md={4} key={feature.title}>
                <Card variant="outlined" sx={{ borderRadius: 3, height: '100%' }}>
                  <CardContent>
                    <Typography variant="h6" fontWeight={700}>{feature.title}</Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>{feature.description}</Typography>
                  </CardContent>
                </Card>
              </Grid>
            ))}
          </Grid>
        </Container>
      </Box>

      <Container sx={{ py: 8 }} maxWidth="md">
        <Card variant="outlined" sx={{ borderRadius: 3 }}>
          <CardContent sx={{ textAlign: 'center', py: 6 }}>
            <Typography variant="h4" fontWeight={700}>Ready to connect WhatsApp?</Typography>
            <Typography color="text.secondary" sx={{ mt: 1 }}>
              Draftly takes under two minutes to set up. Connect your number, invite teammates, and start replying smarter today.
            </Typography>
            <Stack direction="row" spacing={2} justifyContent="center" sx={{ mt: 3 }}>
              <Button variant="contained" size="large" onClick={() => navigate('/signup')}>Connect WhatsApp</Button>
              <Button variant="outlined" size="large" onClick={() => navigate('/login')}>Talk to us</Button>
            </Stack>
          </CardContent>
        </Card>
      </Container>

      <Divider />
      <Container sx={{ py: 4 }}>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} justifyContent="space-between" color="text.secondary">
          <Typography variant="body2">© 2026 Draftly. All rights reserved.</Typography>
          <Stack direction="row" spacing={3}>
            <Typography variant="body2">Privacy</Typography>
            <Typography variant="body2">Security</Typography>
            <Typography variant="body2">Status</Typography>
          </Stack>
        </Stack>
      </Container>
    </Box>
  );
}
