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
  Avatar,
} from '@mui/material';

export function LandingPage() {
  const navigate = useNavigate();

  return (
    <Box sx={{ bgcolor: 'background.default', minHeight: '100vh' }}>
      <AppBar position="sticky" color="inherit" elevation={0} sx={{ borderBottom: '1px solid', borderColor: 'divider' }}>
        <Toolbar sx={{ gap: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <Box
              sx={{
                width: 44,
                height: 44,
                borderRadius: 2,
                bgcolor: 'primary.main',
                color: 'white',
                display: 'grid',
                placeItems: 'center',
                fontWeight: 700,
                letterSpacing: '0.08em',
              }}
            >
              D
            </Box>
            <Box>
              <Typography variant="h6" fontWeight={700}>Draftly</Typography>
              <Typography variant="caption" color="text.secondary">WhatsApp workflow assistant</Typography>
            </Box>
          </Box>
          <Stack direction="row" spacing={1} sx={{ ml: 'auto', display: { xs: 'none', md: 'flex' } }}>
            <Button color="inherit">Product</Button>
            <Button color="inherit">Security</Button>
            <Button color="inherit">Pricing</Button>
          </Stack>
          <Box sx={{ ml: 'auto', display: 'flex', gap: 1 }}>
            <Button variant="text" color="inherit" onClick={() => navigate('/login')}>Sign in</Button>
            <Button variant="contained" onClick={() => navigate('/signup')}>
              Connect WhatsApp
            </Button>
          </Box>
        </Toolbar>
      </AppBar>

      <Box
        sx={{
          bgcolor: 'background.default',
          pt: { xs: 8, md: 12 },
          pb: { xs: 8, md: 12 },
          backgroundImage: 'radial-gradient(circle at 20% 20%, rgba(25,118,210,0.12), transparent 45%), radial-gradient(circle at 80% 10%, rgba(156,39,176,0.12), transparent 35%)',
        }}
      >
        <Container maxWidth="lg">
          <Grid container spacing={6} alignItems="center">
            <Grid item xs={12} md={6}>
              <Stack spacing={3}>
                <Stack direction="row" spacing={1} alignItems="center">
                  <Chip label="New" color="primary" size="small" />
                  <Typography variant="overline" color="text.secondary" sx={{ letterSpacing: '0.3em' }}>
                    PREMIUM INBOX WORKFLOWS
                  </Typography>
                </Stack>
                <Typography variant="h2" fontWeight={700} sx={{ letterSpacing: '-0.02em' }}>
                  The premium shared inbox for WhatsApp-first teams.
                </Typography>
                <Typography variant="h6" color="text.secondary" sx={{ lineHeight: 1.6 }}>
                  Draftly gives support and ops teams a polished, collaborative workspace for WhatsApp — with smart
                  triage, reusable responses, and SLA-ready visibility.
                </Typography>
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                  <Button variant="contained" size="large" onClick={() => navigate('/signup')}>
                    Connect WhatsApp
                  </Button>
                  <Button variant="outlined" size="large" onClick={() => navigate('/login')}>
                    See a demo
                  </Button>
                </Stack>
                <Stack direction="row" spacing={3} color="text.secondary" flexWrap="wrap">
                  {['Official WhatsApp Cloud API', 'Team assignments + SLAs', 'Enterprise-ready permissions'].map((item) => (
                    <Typography key={item} variant="body2">• {item}</Typography>
                  ))}
                </Stack>
              </Stack>
            </Grid>
            <Grid item xs={12} md={6}>
              <Card
                elevation={0}
                sx={{
                  borderRadius: 4,
                  border: '1px solid',
                  borderColor: 'divider',
                  background: 'linear-gradient(180deg, rgba(255,255,255,0.9) 0%, rgba(250,250,250,0.9) 100%)',
                  boxShadow: '0 24px 60px rgba(20, 27, 45, 0.08)',
                }}
              >
                <CardContent sx={{ p: { xs: 3, md: 4 } }}>
                  <Stack spacing={3}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Box>
                        <Typography variant="overline" color="text.secondary" sx={{ letterSpacing: '0.3em' }}>LIVE QUEUE</Typography>
                        <Typography variant="h6" fontWeight={700}>Today in Draftly</Typography>
                      </Box>
                      <Chip label="SLA healthy" color="success" variant="outlined" />
                    </Box>
                    <Stack spacing={2}>
                      {[
                        { name: 'Aarav Patel', status: 'Order status', note: 'Waiting for courier update', tag: 'Priority' },
                        { name: 'Sasha Lee', status: 'Pricing question', note: 'Draft ready, needs approval', tag: 'Drafted' },
                        { name: 'Nikita Rao', status: 'Refund request', note: 'Scheduled follow-up in 2h', tag: 'Scheduled' },
                      ].map((item) => (
                        <Card key={item.name} variant="outlined" sx={{ borderRadius: 3 }}>
                          <CardContent sx={{ display: 'flex', gap: 2, alignItems: 'center' }}>
                            <Avatar>{item.name[0]}</Avatar>
                            <Box sx={{ flex: 1 }}>
                              <Typography fontWeight={600}>{item.name}</Typography>
                              <Typography variant="body2" color="text.secondary">{item.status}</Typography>
                              <Typography variant="caption" color="text.secondary">{item.note}</Typography>
                            </Box>
                            <Chip label={item.tag} size="small" variant="outlined" />
                          </CardContent>
                        </Card>
                      ))}
                    </Stack>
                    <Box sx={{ bgcolor: 'primary.main', color: 'white', borderRadius: 3, p: 2.5 }}>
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
      </Box>

      <Container maxWidth="lg" sx={{ pb: 10 }}>
        <Grid container spacing={3} alignItems="stretch">
          {[
            {
              title: 'Unified inbox, polished for teams',
              description: 'Keep WhatsApp threads, notes, and assignments in one premium workspace so every teammate knows what’s next.',
            },
            {
              title: 'Faster replies without losing your voice',
              description: 'Draft responses in seconds with templates, tone guidance, and suggested replies tailored to your brand.',
            },
            {
              title: 'Operational clarity in real time',
              description: 'Set SLAs, track ownership, and monitor throughput with clean, executive-grade reporting.',
            },
          ].map((feature) => (
            <Grid item xs={12} md={4} key={feature.title}>
              <Card variant="outlined" sx={{ borderRadius: 4, height: '100%' }}>
                <CardContent sx={{ p: 3 }}>
                  <Typography variant="h6" fontWeight={700}>{feature.title}</Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>{feature.description}</Typography>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
      </Container>

      <Box sx={{ bgcolor: 'grey.50', py: { xs: 8, md: 10 } }}>
        <Container maxWidth="lg">
          <Grid container spacing={4} alignItems="center">
            <Grid item xs={12} md={5}>
              <Stack spacing={2}>
                <Typography variant="overline" color="text.secondary" sx={{ letterSpacing: '0.3em' }}>HOW IT WORKS</Typography>
                <Typography variant="h4" fontWeight={700}>A refined workflow from first ping to resolution.</Typography>
                <Typography color="text.secondary">
                  Draftly is built for premium customer experiences — from quick routing to compliant audit trails.
                </Typography>
              </Stack>
            </Grid>
            <Grid item xs={12} md={7}>
              <Stack spacing={2}>
                {[
                  { title: 'Connect & map your WhatsApp numbers', text: 'Bring in official Cloud API numbers and route conversations to the right team.' },
                  { title: 'Triage with tags, SLAs, and automation', text: 'Prioritize VIPs, set response timers, and auto-assign owners.' },
                  { title: 'Draft, approve, and send at scale', text: 'Collaborate on responses, maintain brand voice, and schedule follow-ups.' },
                ].map((step, index) => (
                  <Card key={step.title} variant="outlined" sx={{ borderRadius: 3 }}>
                    <CardContent sx={{ display: 'flex', gap: 2, alignItems: 'flex-start' }}>
                      <Box
                        sx={{
                          width: 36,
                          height: 36,
                          borderRadius: '50%',
                          bgcolor: 'primary.main',
                          color: 'white',
                          display: 'grid',
                          placeItems: 'center',
                          fontWeight: 700,
                        }}
                      >
                        {index + 1}
                      </Box>
                      <Box>
                        <Typography fontWeight={600}>{step.title}</Typography>
                        <Typography variant="body2" color="text.secondary">{step.text}</Typography>
                      </Box>
                    </CardContent>
                  </Card>
                ))}
              </Stack>
            </Grid>
          </Grid>
        </Container>
      </Box>

      <Container sx={{ py: { xs: 8, md: 10 } }} maxWidth="lg">
        <Grid container spacing={4} alignItems="center">
          <Grid item xs={12} md={6}>
            <Card variant="outlined" sx={{ borderRadius: 4, p: 3 }}>
              <Stack spacing={2}>
                <Typography variant="overline" color="text.secondary" sx={{ letterSpacing: '0.3em' }}>TRUSTED BY TEAMS</Typography>
                <Typography variant="h5" fontWeight={700}>"Draftly helps us handle 3x more WhatsApp requests without sacrificing quality."</Typography>
                <Stack direction="row" spacing={2} alignItems="center">
                  <Avatar>MR</Avatar>
                  <Box>
                    <Typography fontWeight={600}>Maya Rao</Typography>
                    <Typography variant="caption" color="text.secondary">Head of CX, Horizon Retail</Typography>
                  </Box>
                </Stack>
              </Stack>
            </Card>
          </Grid>
          <Grid item xs={12} md={6}>
            <Stack spacing={3}>
              <Typography variant="h4" fontWeight={700}>Enterprise-ready from day one.</Typography>
              <Grid container spacing={2}>
                {[
                  { label: '99.9% uptime', detail: 'Reliable infrastructure for critical workflows.' },
                  { label: 'Role-based access', detail: 'Granular permissions and audit trails.' },
                  { label: 'Secure by design', detail: 'Encrypted data with secure hosting.' },
                  { label: 'Dedicated onboarding', detail: 'Premium support for fast rollout.' },
                ].map((item) => (
                  <Grid item xs={12} sm={6} key={item.label}>
                    <Card variant="outlined" sx={{ borderRadius: 3, height: '100%' }}>
                      <CardContent>
                        <Typography fontWeight={700}>{item.label}</Typography>
                        <Typography variant="body2" color="text.secondary">{item.detail}</Typography>
                      </CardContent>
                    </Card>
                  </Grid>
                ))}
              </Grid>
            </Stack>
          </Grid>
        </Grid>
      </Container>

      <Container sx={{ pb: 10 }} maxWidth="md">
        <Card variant="outlined" sx={{ borderRadius: 4, borderColor: 'primary.main' }}>
          <CardContent sx={{ textAlign: 'center', py: { xs: 5, md: 7 } }}>
            <Typography variant="h4" fontWeight={700}>Ready to connect WhatsApp?</Typography>
            <Typography color="text.secondary" sx={{ mt: 1 }}>
              Draftly takes under two minutes to set up. Connect your number, invite teammates, and start replying smarter today.
            </Typography>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} justifyContent="center" sx={{ mt: 3 }}>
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
