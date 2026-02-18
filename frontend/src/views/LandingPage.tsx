import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Container,
  Typography,
  Button,
  Stack,
  Avatar,
} from '@mui/material';
import { keyframes } from '@emotion/react';

/* ─── Animations ─── */
const fadeUp = keyframes`
  from { opacity: 0; transform: translateY(32px); }
  to   { opacity: 1; transform: translateY(0); }
`;

const fadeIn = keyframes`
  from { opacity: 0; }
  to   { opacity: 1; }
`;

const shimmer = keyframes`
  0%   { background-position: -200% 0; }
  100% { background-position: 200% 0; }
`;

const pulse = keyframes`
  0%, 100% { opacity: 0.4; transform: scale(1); }
  50%      { opacity: 0.7; transform: scale(1.05); }
`;

const float = keyframes`
  0%, 100% { transform: translateY(0) rotate(-1deg); }
  50%      { transform: translateY(-10px) rotate(0deg); }
`;

const countUp = keyframes`
  from { opacity: 0; transform: translateY(12px); }
  to   { opacity: 1; transform: translateY(0); }
`;

/* ─── Font stacks ─── */
const serif = '"Bricolage Grotesque", system-ui, sans-serif';
const sans = '"Manrope", system-ui, sans-serif';

/* ─── Shared style helpers ─── */
const sectionLabel = {
  fontFamily: sans,
  fontSize: '0.72rem',
  fontWeight: 700,
  letterSpacing: '0.14em',
  textTransform: 'uppercase' as const,
  color: '#2D6A4F',
};

export function LandingPage() {
  const navigate = useNavigate();

  return (
    <Box
      sx={{
        minHeight: '100vh',
        bgcolor: '#FDFAF6',
        fontFamily: sans,
        overflow: 'hidden',
        '--green-dark': '#1B4332',
        '--green-mid': '#2D6A4F',
        '--green-light': '#3B8063',
        '--warm': '#D4A373',
        '--warm-light': '#E8C9A0',
        '--cream': '#FDFAF6',
        '--ink': '#1A1A1A',
        '--muted': '#999',
      }}
    >
      {/* ═══════════════════════ NAV ═══════════════════════ */}
      <Box
        component="nav"
        sx={{
          position: 'sticky',
          top: 0,
          zIndex: 50,
          backdropFilter: 'blur(20px) saturate(1.4)',
          bgcolor: 'rgba(253,250,246,0.82)',
          borderBottom: '1px solid rgba(0,0,0,0.05)',
        }}
      >
        <Container
          maxWidth="lg"
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            py: 1.75,
          }}
        >
          <Stack direction="row" alignItems="center" spacing={1.5}>
            <Box
              sx={{
                width: 36,
                height: 36,
                borderRadius: '9px',
                background: 'linear-gradient(145deg, var(--green-dark), var(--green-mid))',
                color: '#fff',
                display: 'grid',
                placeItems: 'center',
                fontFamily: serif,
                fontSize: '1.1rem',
                fontStyle: 'italic',
                boxShadow: '0 2px 8px rgba(27,67,50,0.25)',
              }}
            >
              D
            </Box>
            <Typography
              sx={{
                fontFamily: serif,
                fontSize: '1.3rem',
                color: 'var(--green-dark)',
                letterSpacing: '-0.01em',
              }}
            >
              Draftly
            </Typography>
          </Stack>

          <Stack
            direction="row"
            spacing={0.5}
            sx={{ display: { xs: 'none', md: 'flex' } }}
          >
            {['Product', 'Security', 'Pricing'].map((item) => (
              <Button
                key={item}
                sx={{
                  color: '#6B6B6B',
                  fontFamily: sans,
                  fontSize: '0.84rem',
                  fontWeight: 500,
                  textTransform: 'none',
                  px: 2,
                  borderRadius: '8px',
                  transition: 'all 0.2s',
                  '&:hover': { color: 'var(--green-dark)', bgcolor: 'rgba(27,67,50,0.04)' },
                }}
              >
                {item}
              </Button>
            ))}
          </Stack>

          <Stack direction="row" spacing={1.5} alignItems="center">
            <Button
              onClick={() => navigate('/login')}
              sx={{
                color: 'var(--green-dark)',
                fontFamily: sans,
                fontWeight: 600,
                fontSize: '0.84rem',
                textTransform: 'none',
                '&:hover': { bgcolor: 'transparent' },
              }}
            >
              Sign in
            </Button>
            <Button
              onClick={() => navigate('/signup')}
              sx={{
                bgcolor: 'var(--green-dark)',
                color: '#fff',
                fontFamily: sans,
                fontWeight: 600,
                fontSize: '0.84rem',
                textTransform: 'none',
                borderRadius: '10px',
                px: 2.5,
                py: 0.9,
                boxShadow: '0 2px 12px rgba(27,67,50,0.2)',
                transition: 'all 0.25s',
                '&:hover': {
                  bgcolor: '#143728',
                  boxShadow: '0 4px 20px rgba(27,67,50,0.3)',
                  transform: 'translateY(-1px)',
                },
              }}
            >
              Get started
            </Button>
          </Stack>
        </Container>
      </Box>

      {/* ═══════════════════════ HERO ═══════════════════════ */}
      <Box
        sx={{
          position: 'relative',
          pt: { xs: 8, md: 14 },
          pb: { xs: 8, md: 12 },
        }}
      >
        {/* Atmospheric orbs */}
        <Box sx={{ position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none' }}>
          <Box
            sx={{
              position: 'absolute',
              top: '-25%',
              right: '-8%',
              width: '55vw',
              height: '55vw',
              borderRadius: '50%',
              background: 'radial-gradient(circle, rgba(45,106,79,0.08) 0%, transparent 65%)',
              animation: `${pulse} 8s ease-in-out infinite`,
            }}
          />
          <Box
            sx={{
              position: 'absolute',
              bottom: '-35%',
              left: '-12%',
              width: '45vw',
              height: '45vw',
              borderRadius: '50%',
              background: 'radial-gradient(circle, rgba(212,163,115,0.12) 0%, transparent 65%)',
              animation: `${pulse} 10s 2s ease-in-out infinite`,
            }}
          />
          {/* Dot grid texture */}
          <Box
            sx={{
              position: 'absolute',
              inset: 0,
              opacity: 0.3,
              backgroundImage: 'radial-gradient(circle, rgba(27,67,50,0.08) 1px, transparent 1px)',
              backgroundSize: '32px 32px',
            }}
          />
        </Box>

        <Container maxWidth="lg" sx={{ position: 'relative' }}>
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', md: '1.1fr 0.9fr' },
              gap: { xs: 6, md: 7 },
              alignItems: 'center',
            }}
          >
            {/* Left */}
            <Box>
              {/* Badge */}
              <Box
                sx={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 1,
                  bgcolor: 'rgba(27,67,50,0.06)',
                  border: '1px solid rgba(27,67,50,0.1)',
                  borderRadius: '20px',
                  px: 2,
                  py: 0.5,
                  mb: 3.5,
                  animation: `${fadeUp} 0.6s ease-out both`,
                }}
              >
                <Box
                  sx={{
                    width: 6, height: 6, borderRadius: '50%',
                    bgcolor: 'var(--green-mid)',
                    boxShadow: '0 0 6px rgba(45,106,79,0.5)',
                  }}
                />
                <Typography sx={{ ...sectionLabel, mb: 0, color: 'var(--green-dark)' }}>
                  WhatsApp shared inbox
                </Typography>
              </Box>

              {/* Headline */}
              <Typography
                sx={{
                  fontFamily: serif,
                  fontWeight: 800,
                  fontSize: { xs: '2.8rem', sm: '3.6rem', md: '4.2rem' },
                  lineHeight: 1.02,
                  color: 'var(--ink)',
                  letterSpacing: '-0.04em',
                  mb: 3,
                  animation: `${fadeUp} 0.7s 0.1s ease-out both`,
                }}
              >
                Reply faster.
                <br />
                <Box
                  component="span"
                  sx={{
                    fontStyle: 'italic',
                    background: 'linear-gradient(135deg, var(--green-dark), var(--green-mid), var(--green-light))',
                    backgroundSize: '200% auto',
                    WebkitBackgroundClip: 'text',
                    WebkitTextFillColor: 'transparent',
                    animation: `${shimmer} 4s linear infinite`,
                  }}
                >
                  Stay on brand.
                </Box>
              </Typography>

              {/* Sub */}
              <Typography
                sx={{
                  fontFamily: sans,
                  fontSize: { xs: '1.05rem', md: '1.12rem' },
                  lineHeight: 1.75,
                  color: '#777',
                  maxWidth: 460,
                  mb: 4,
                  animation: `${fadeUp} 0.7s 0.2s ease-out both`,
                }}
              >
                The polished workspace where your team triages, drafts, and sends
                WhatsApp messages — with SLAs, templates, and smart automation built&nbsp;in.
              </Typography>

              {/* CTA pair */}
              <Stack
                direction={{ xs: 'column', sm: 'row' }}
                spacing={2}
                sx={{ mb: 4.5, animation: `${fadeUp} 0.7s 0.3s ease-out both` }}
              >
                <Button
                  onClick={() => navigate('/signup')}
                  sx={{
                    bgcolor: 'var(--green-dark)',
                    color: '#fff',
                    fontFamily: sans,
                    fontWeight: 600,
                    fontSize: '0.95rem',
                    textTransform: 'none',
                    borderRadius: '12px',
                    px: 4,
                    py: 1.5,
                    boxShadow: '0 4px 16px rgba(27,67,50,0.25)',
                    transition: 'all 0.25s',
                    '&:hover': {
                      bgcolor: '#143728',
                      boxShadow: '0 6px 24px rgba(27,67,50,0.35)',
                      transform: 'translateY(-2px)',
                    },
                  }}
                >
                  Connect WhatsApp &nbsp;→
                </Button>
                <Button
                  onClick={() => navigate('/login')}
                  sx={{
                    border: '1.5px solid rgba(27,67,50,0.2)',
                    color: 'var(--green-dark)',
                    fontFamily: sans,
                    fontWeight: 600,
                    fontSize: '0.95rem',
                    textTransform: 'none',
                    borderRadius: '12px',
                    px: 4,
                    py: 1.5,
                    transition: 'all 0.25s',
                    '&:hover': {
                      bgcolor: 'rgba(27,67,50,0.04)',
                      borderColor: 'rgba(27,67,50,0.35)',
                    },
                  }}
                >
                  See a demo
                </Button>
              </Stack>

              {/* Trust badges */}
              <Stack
                direction="row"
                spacing={3}
                sx={{
                  flexWrap: 'wrap',
                  animation: `${fadeUp} 0.7s 0.4s ease-out both`,
                }}
              >
                {[
                  'Official Cloud API',
                  'Team SLAs',
                  'Enterprise permissions',
                ].map((feat, i) => (
                  <Stack key={feat} direction="row" spacing={0.75} alignItems="center">
                    <Box
                      sx={{
                        width: 18, height: 18, borderRadius: '50%',
                        bgcolor: 'rgba(45,106,79,0.1)',
                        display: 'grid', placeItems: 'center',
                        fontSize: '0.6rem', color: 'var(--green-mid)',
                        fontWeight: 700,
                      }}
                    >
                      ✓
                    </Box>
                    <Typography sx={{ fontFamily: sans, fontSize: '0.8rem', color: '#888', fontWeight: 500 }}>
                      {feat}
                    </Typography>
                  </Stack>
                ))}
              </Stack>
            </Box>

            {/* Right — Product mockup */}
            <Box sx={{ animation: `${fadeUp} 0.8s 0.2s ease-out both` }}>
              <Box
                sx={{
                  bgcolor: '#fff',
                  borderRadius: '22px',
                  border: '1px solid rgba(0,0,0,0.06)',
                  boxShadow:
                    '0 1px 2px rgba(0,0,0,0.03), 0 8px 24px rgba(27,67,50,0.06), 0 32px 64px rgba(27,67,50,0.08)',
                  overflow: 'hidden',
                  animation: `${float} 7s ease-in-out infinite`,
                  position: 'relative',
                }}
              >
                {/* Window chrome dots */}
                <Box
                  sx={{
                    px: 3, py: 1.75,
                    borderBottom: '1px solid rgba(0,0,0,0.05)',
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                  }}
                >
                  <Stack direction="row" spacing={0.75} alignItems="center">
                    <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: '#FF6058' }} />
                    <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: '#FFBE2E' }} />
                    <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: '#27CA40' }} />
                    <Typography
                      sx={{ fontFamily: sans, fontWeight: 700, fontSize: '0.82rem', color: 'var(--ink)', ml: 1.5, letterSpacing: '-0.01em' }}
                    >
                      Inbox
                    </Typography>
                  </Stack>
                  <Box
                    sx={{
                      display: 'flex', alignItems: 'center', gap: 0.75,
                      bgcolor: 'rgba(34,197,94,0.08)', borderRadius: '7px',
                      px: 1.25, py: 0.35,
                    }}
                  >
                    <Box sx={{ width: 5, height: 5, borderRadius: '50%', bgcolor: '#22c55e' }} />
                    <Typography sx={{ fontFamily: sans, fontSize: '0.68rem', fontWeight: 600, color: '#16a34a' }}>
                      SLA on track
                    </Typography>
                  </Box>
                </Box>

                {/* Conversation list */}
                <Box sx={{ p: 1.5 }}>
                  <Stack spacing={1}>
                    {[
                      { name: 'Aarav Patel', note: 'Waiting for courier update', tag: 'Priority', tagColor: '#DC2626', tagBg: 'rgba(220,38,38,0.07)', avatar: '#E8927C', time: '2m' },
                      { name: 'Sasha Lee', note: 'Draft ready, needs approval', tag: 'Drafted', tagColor: 'var(--green-mid)', tagBg: 'rgba(45,106,79,0.07)', avatar: '#7C9CE8', time: '8m' },
                      { name: 'Nikita Rao', note: 'Follow-up in 2 hours', tag: 'Scheduled', tagColor: '#9333EA', tagBg: 'rgba(147,51,234,0.07)', avatar: '#D4A373', time: '14m' },
                    ].map((item, idx) => (
                      <Box
                        key={item.name}
                        sx={{
                          display: 'flex', alignItems: 'center', gap: 1.5,
                          p: 1.5, borderRadius: '12px',
                          bgcolor: idx === 0 ? 'rgba(27,67,50,0.03)' : 'transparent',
                          border: idx === 0 ? '1px solid rgba(27,67,50,0.08)' : '1px solid transparent',
                          transition: 'all 0.2s',
                        }}
                      >
                        <Avatar
                          sx={{
                            width: 34, height: 34, bgcolor: item.avatar,
                            fontSize: '0.8rem', fontFamily: sans, fontWeight: 600,
                          }}
                        >
                          {item.name[0]}
                        </Avatar>
                        <Box sx={{ flex: 1, minWidth: 0 }}>
                          <Stack direction="row" justifyContent="space-between" alignItems="center">
                            <Typography sx={{ fontFamily: sans, fontWeight: 600, fontSize: '0.8rem', color: 'var(--ink)' }}>
                              {item.name}
                            </Typography>
                            <Typography sx={{ fontFamily: sans, fontSize: '0.65rem', color: '#bbb' }}>
                              {item.time}
                            </Typography>
                          </Stack>
                          <Typography sx={{ fontFamily: sans, fontSize: '0.72rem', color: '#aaa', mt: 0.15 }}>
                            {item.note}
                          </Typography>
                        </Box>
                        <Box
                          sx={{
                            bgcolor: item.tagBg, color: item.tagColor,
                            fontFamily: sans, fontSize: '0.64rem', fontWeight: 600,
                            px: 1, py: 0.3, borderRadius: '5px', whiteSpace: 'nowrap',
                          }}
                        >
                          {item.tag}
                        </Box>
                      </Box>
                    ))}
                  </Stack>
                </Box>

                {/* Smart insight bar */}
                <Box
                  sx={{
                    mx: 1.5, mb: 1.5, p: 2, borderRadius: '12px',
                    background: 'linear-gradient(135deg, var(--green-dark), var(--green-mid))',
                    color: '#fff', position: 'relative', overflow: 'hidden',
                  }}
                >
                  <Box
                    sx={{
                      position: 'absolute', top: -20, right: -20,
                      width: 80, height: 80, borderRadius: '50%',
                      bgcolor: 'rgba(255,255,255,0.06)',
                    }}
                  />
                  <Stack direction="row" spacing={1} alignItems="center" sx={{ position: 'relative' }}>
                    <Box
                      sx={{
                        width: 24, height: 24, borderRadius: '6px',
                        bgcolor: 'rgba(255,255,255,0.15)', display: 'grid', placeItems: 'center',
                        fontSize: '0.7rem', flexShrink: 0,
                      }}
                    >
                      ✦
                    </Box>
                    <Typography sx={{ fontFamily: sans, fontSize: '0.74rem', lineHeight: 1.45, opacity: 0.92 }}>
                      Auto-tagged <strong>Aarav</strong> as high-value. Draft pre-filled from template.
                    </Typography>
                  </Stack>
                </Box>
              </Box>
            </Box>
          </Box>
        </Container>
      </Box>

      {/* ═══════════════════════ LOGO BAR ═══════════════════════ */}
      <Box sx={{ py: { xs: 5, md: 6 }, borderTop: '1px solid rgba(0,0,0,0.04)', borderBottom: '1px solid rgba(0,0,0,0.04)' }}>
        <Container maxWidth="lg">
          <Typography
            sx={{
              ...sectionLabel,
              textAlign: 'center',
              color: '#ccc',
              mb: 3.5,
            }}
          >
            Trusted by customer-first teams
          </Typography>
          <Stack
            direction="row"
            justifyContent="center"
            alignItems="center"
            spacing={{ xs: 4, md: 7 }}
            sx={{ flexWrap: 'wrap', opacity: 0.3 }}
          >
            {['Horizon Retail', 'Kite Health', 'Sundara', 'Nomad Logistics', 'Praxis Finance'].map((co) => (
              <Typography
                key={co}
                sx={{
                  fontFamily: serif,
                  fontWeight: 700,
                  fontSize: { xs: '1rem', md: '1.2rem' },
                  color: 'var(--ink)',
                  letterSpacing: '-0.01em',
                  whiteSpace: 'nowrap',
                  userSelect: 'none',
                }}
              >
                {co}
              </Typography>
            ))}
          </Stack>
        </Container>
      </Box>

      {/* ═══════════════════════ METRICS STRIP ═══════════════════════ */}
      <Box sx={{ py: { xs: 7, md: 9 }, bgcolor: '#fff' }}>
        <Container maxWidth="md">
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr 1fr' },
              gap: { xs: 4, md: 0 },
              textAlign: 'center',
            }}
          >
            {[
              { value: '3x', label: 'faster response times' },
              { value: '85%', label: 'less context switching' },
              { value: '<2 min', label: 'to set up and go live' },
            ].map((m, i) => (
              <Box
                key={m.label}
                sx={{
                  px: 3,
                  borderRight: { xs: 'none', sm: i < 2 ? '1px solid rgba(0,0,0,0.06)' : 'none' },
                  animation: `${countUp} 0.6s ${0.2 + i * 0.15}s ease-out both`,
                }}
              >
                <Typography
                  sx={{
                    fontFamily: serif,
                    fontWeight: 800,
                    fontSize: { xs: '2.5rem', md: '3rem' },
                    color: 'var(--green-mid)',
                    lineHeight: 1,
                    mb: 0.75,
                    letterSpacing: '-0.04em',
                  }}
                >
                  {m.value}
                </Typography>
                <Typography sx={{ fontFamily: sans, fontSize: '0.88rem', color: '#aaa', fontWeight: 500 }}>
                  {m.label}
                </Typography>
              </Box>
            ))}
          </Box>
        </Container>
      </Box>

      {/* ═══════════════════════ FEATURE PILLARS ═══════════════════════ */}
      <Box sx={{ py: { xs: 8, md: 12 }, bgcolor: 'var(--cream)' }}>
        <Container maxWidth="lg">
          <Box sx={{ textAlign: 'center', mb: { xs: 6, md: 8 } }}>
            <Typography sx={{ ...sectionLabel, mb: 2 }}>Core capabilities</Typography>
            <Typography
              sx={{
                fontFamily: serif,
                fontWeight: 700,
                fontSize: { xs: '2rem', md: '2.6rem' },
                color: 'var(--ink)',
                letterSpacing: '-0.03em',
              }}
            >
              Everything your team needs,{' '}
              <Box component="span" sx={{ fontStyle: 'italic', color: 'var(--green-mid)' }}>
                nothing it doesn&apos;t.
              </Box>
            </Typography>
          </Box>

          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', md: '1fr 1fr 1fr' },
              gap: 3,
            }}
          >
            {[
              {
                icon: '⬡', title: 'Unified inbox',
                description: "Threads, notes, and assignments in one workspace. Every teammate sees what's next.",
                gradient: 'linear-gradient(135deg, #2D6A4F, #3B8063)',
              },
              {
                icon: '◇', title: 'Smart drafting',
                description: 'Reply in seconds with templates, tone guidance, and suggested responses tuned to your brand.',
                gradient: 'linear-gradient(135deg, #D4A373, #C9956A)',
              },
              {
                icon: '△', title: 'Ops visibility',
                description: 'SLAs, ownership tracking, and executive-grade reporting — all in real time.',
                gradient: 'linear-gradient(135deg, #7C5C3E, #9A7B5D)',
              },
            ].map((f, i) => (
              <Box
                key={f.title}
                sx={{
                  p: { xs: 3.5, md: 4 },
                  borderRadius: '18px',
                  bgcolor: '#fff',
                  border: '1px solid rgba(0,0,0,0.05)',
                  transition: 'all 0.35s cubic-bezier(0.4,0,0.2,1)',
                  animation: `${fadeUp} 0.6s ${0.1 + i * 0.1}s ease-out both`,
                  cursor: 'default',
                  '&:hover': {
                    borderColor: 'rgba(45,106,79,0.15)',
                    boxShadow: '0 16px 48px rgba(27,67,50,0.08)',
                    transform: 'translateY(-4px)',
                  },
                }}
              >
                {/* Icon badge */}
                <Box
                  sx={{
                    width: 44, height: 44, borderRadius: '12px',
                    background: f.gradient,
                    display: 'grid', placeItems: 'center',
                    fontSize: '1.1rem', color: '#fff',
                    mb: 2.5,
                    boxShadow: '0 4px 12px rgba(0,0,0,0.08)',
                  }}
                >
                  {f.icon}
                </Box>
                <Typography
                  sx={{ fontFamily: serif, fontSize: '1.45rem', color: 'var(--ink)', mb: 1 }}
                >
                  {f.title}
                </Typography>
                <Typography sx={{ fontFamily: sans, fontSize: '0.9rem', lineHeight: 1.65, color: '#999' }}>
                  {f.description}
                </Typography>
              </Box>
            ))}
          </Box>
        </Container>
      </Box>

      {/* ═══════════════════════ HOW IT WORKS ═══════════════════════ */}
      <Box
        sx={{
          py: { xs: 8, md: 12 },
          background: 'linear-gradient(180deg, #F5F0EB 0%, var(--cream) 100%)',
          position: 'relative',
        }}
      >
        <Container maxWidth="lg">
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', md: '5fr 7fr' },
              gap: { xs: 5, md: 8 },
              alignItems: 'start',
            }}
          >
            {/* Left description */}
            <Box sx={{ position: { md: 'sticky' }, top: { md: 120 } }}>
              <Typography sx={{ ...sectionLabel, mb: 2 }}>How it works</Typography>
              <Typography
                sx={{
                  fontFamily: serif,
                  fontWeight: 700,
                  fontSize: { xs: '2rem', md: '2.5rem' },
                  color: 'var(--ink)',
                  letterSpacing: '-0.03em',
                  lineHeight: 1.12,
                  mb: 2,
                }}
              >
                From first ping{' '}
                <Box component="span" sx={{ fontStyle: 'italic', color: 'var(--green-mid)' }}>
                  to resolution.
                </Box>
              </Typography>
              <Typography sx={{ fontFamily: sans, fontSize: '0.95rem', lineHeight: 1.7, color: '#aaa' }}>
                Built for premium customer experiences — fast routing,
                compliant audit trails, and effortless collaboration.
              </Typography>
            </Box>

            {/* Right steps with connecting line */}
            <Box sx={{ position: 'relative' }}>
              {/* Vertical connecting line */}
              <Box
                sx={{
                  display: { xs: 'none', md: 'block' },
                  position: 'absolute',
                  left: 19,
                  top: 44,
                  bottom: 44,
                  width: 2,
                  background: 'linear-gradient(180deg, rgba(45,106,79,0.2), rgba(45,106,79,0.05))',
                  borderRadius: 1,
                }}
              />
              <Stack spacing={2.5}>
                {[
                  { step: '01', title: 'Connect & map your numbers', text: 'Bring in official Cloud API numbers and route conversations to the right team automatically.' },
                  { step: '02', title: 'Triage with tags, SLAs & rules', text: 'Prioritize VIPs, set response timers, and auto-assign based on skills or availability.' },
                  { step: '03', title: 'Draft, approve & send at scale', text: 'Collaborate on responses, maintain brand voice, and schedule follow-ups seamlessly.' },
                ].map((s, i) => (
                  <Box
                    key={s.step}
                    sx={{
                      display: 'flex', gap: 2.5, p: 3,
                      borderRadius: '14px',
                      bgcolor: '#fff',
                      border: '1px solid rgba(0,0,0,0.05)',
                      position: 'relative',
                      transition: 'all 0.3s ease',
                      animation: `${fadeUp} 0.5s ${0.15 + i * 0.12}s ease-out both`,
                      '&:hover': {
                        boxShadow: '0 8px 32px rgba(27,67,50,0.06)',
                        transform: 'translateX(4px)',
                      },
                    }}
                  >
                    <Box
                      sx={{
                        width: 40, height: 40, borderRadius: '10px',
                        background: 'linear-gradient(145deg, var(--green-dark), var(--green-mid))',
                        color: '#fff', fontFamily: sans, fontWeight: 700, fontSize: '0.82rem',
                        display: 'grid', placeItems: 'center', flexShrink: 0,
                        boxShadow: '0 2px 8px rgba(27,67,50,0.2)',
                        position: 'relative', zIndex: 1,
                      }}
                    >
                      {s.step}
                    </Box>
                    <Box>
                      <Typography sx={{ fontFamily: sans, fontWeight: 600, fontSize: '0.95rem', color: 'var(--ink)', mb: 0.5 }}>
                        {s.title}
                      </Typography>
                      <Typography sx={{ fontFamily: sans, fontSize: '0.88rem', lineHeight: 1.6, color: '#aaa' }}>
                        {s.text}
                      </Typography>
                    </Box>
                  </Box>
                ))}
              </Stack>
            </Box>
          </Box>
        </Container>
      </Box>

      {/* ═══════════════════════ TESTIMONIAL + ENTERPRISE ═══════════════════════ */}
      <Box sx={{ bgcolor: '#fff', py: { xs: 8, md: 12 } }}>
        <Container maxWidth="lg">
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' },
              gap: { xs: 5, md: 5 },
              alignItems: 'stretch',
            }}
          >
            {/* Testimonial */}
            <Box
              sx={{
                p: { xs: 4, md: 5 },
                borderRadius: '22px',
                background: 'linear-gradient(155deg, var(--green-dark) 0%, var(--green-mid) 60%, var(--green-light) 100%)',
                color: '#fff',
                position: 'relative',
                overflow: 'hidden',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
              }}
            >
              {/* Decorative elements */}
              <Box sx={{ position: 'absolute', top: -50, right: -50, width: 180, height: 180, borderRadius: '50%', bgcolor: 'rgba(255,255,255,0.04)' }} />
              <Box sx={{ position: 'absolute', bottom: -30, left: -30, width: 100, height: 100, borderRadius: '50%', bgcolor: 'rgba(255,255,255,0.03)' }} />

              <Box sx={{ position: 'relative' }}>
                <Typography sx={{ ...sectionLabel, color: 'rgba(255,255,255,0.45)', mb: 3 }}>
                  Customer story
                </Typography>
                {/* Large quote mark */}
                <Typography
                  sx={{
                    fontFamily: serif,
                    fontSize: '4rem',
                    lineHeight: 0.5,
                    opacity: 0.15,
                    mb: 2,
                    fontStyle: 'italic',
                  }}
                >
                  &ldquo;
                </Typography>
                <Typography
                  sx={{
                    fontFamily: serif,
                    fontWeight: 600,
                    fontSize: { xs: '1.35rem', md: '1.6rem' },
                    lineHeight: 1.35,
                    mb: 4,
                  }}
                >
                  Draftly helps us handle 3x more WhatsApp requests without
                  sacrificing quality.
                </Typography>
              </Box>

              <Stack direction="row" spacing={2} alignItems="center" sx={{ position: 'relative' }}>
                <Avatar
                  sx={{
                    width: 44, height: 44, bgcolor: 'var(--warm)',
                    fontFamily: sans, fontWeight: 700, fontSize: '0.85rem',
                    border: '2px solid rgba(255,255,255,0.2)',
                  }}
                >
                  MR
                </Avatar>
                <Box>
                  <Typography sx={{ fontFamily: sans, fontWeight: 600, fontSize: '0.88rem' }}>
                    Maya Rao
                  </Typography>
                  <Typography sx={{ fontFamily: sans, fontSize: '0.78rem', opacity: 0.55 }}>
                    Head of CX, Horizon Retail
                  </Typography>
                </Box>
              </Stack>
            </Box>

            {/* Enterprise */}
            <Box sx={{ display: 'flex', flexDirection: 'column' }}>
              <Typography
                sx={{
                  fontFamily: serif,
                  fontWeight: 700,
                  fontSize: { xs: '2rem', md: '2.2rem' },
                  color: 'var(--ink)',
                  letterSpacing: '-0.03em',
                  mb: 3.5,
                }}
              >
                Enterprise-ready{' '}
                <Box component="span" sx={{ fontStyle: 'italic', color: 'var(--green-mid)' }}>
                  from day one.
                </Box>
              </Typography>
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: 2,
                  flex: 1,
                }}
              >
                {[
                  { icon: '◎', label: '99.9% uptime', detail: 'Reliable infrastructure for critical workflows.' },
                  { icon: '⊞', label: 'Role-based access', detail: 'Granular permissions and full audit trails.' },
                  { icon: '◈', label: 'Encrypted data', detail: 'End-to-end security with compliant hosting.' },
                  { icon: '⟐', label: 'White-glove setup', detail: 'Dedicated onboarding for fast rollout.' },
                ].map((item) => (
                  <Box
                    key={item.label}
                    sx={{
                      p: 2.5, borderRadius: '14px',
                      bgcolor: 'var(--cream)',
                      border: '1px solid rgba(0,0,0,0.04)',
                      transition: 'all 0.3s ease',
                      '&:hover': {
                        borderColor: 'rgba(45,106,79,0.12)',
                        transform: 'translateY(-2px)',
                        boxShadow: '0 8px 24px rgba(27,67,50,0.04)',
                      },
                    }}
                  >
                    <Typography sx={{ fontSize: '1.1rem', mb: 1, opacity: 0.5 }}>
                      {item.icon}
                    </Typography>
                    <Typography sx={{ fontFamily: sans, fontWeight: 700, fontSize: '0.88rem', color: 'var(--ink)', mb: 0.5 }}>
                      {item.label}
                    </Typography>
                    <Typography sx={{ fontFamily: sans, fontSize: '0.8rem', lineHeight: 1.5, color: '#aaa' }}>
                      {item.detail}
                    </Typography>
                  </Box>
                ))}
              </Box>
            </Box>
          </Box>
        </Container>
      </Box>

      {/* ═══════════════════════ FINAL CTA ═══════════════════════ */}
      <Box sx={{ py: { xs: 6, md: 10 }, bgcolor: 'var(--cream)' }}>
        <Container maxWidth="md">
          <Box
            sx={{
              textAlign: 'center',
              p: { xs: 5, md: 8 },
              borderRadius: '28px',
              background: 'linear-gradient(155deg, var(--green-dark) 0%, var(--green-mid) 50%, var(--green-light) 100%)',
              color: '#fff',
              position: 'relative',
              overflow: 'hidden',
            }}
          >
            {/* Decorative rings */}
            <Box
              sx={{
                position: 'absolute', inset: 0, pointerEvents: 'none',
                background:
                  'radial-gradient(circle at 30% 40%, transparent 28%, rgba(255,255,255,0.03) 29%, rgba(255,255,255,0.03) 30%, transparent 31%), ' +
                  'radial-gradient(circle at 70% 60%, transparent 40%, rgba(255,255,255,0.02) 41%, rgba(255,255,255,0.02) 42%, transparent 43%)',
              }}
            />
            {/* Floating dots */}
            <Box
              sx={{
                position: 'absolute', inset: 0, pointerEvents: 'none', opacity: 0.3,
                backgroundImage: 'radial-gradient(circle, rgba(255,255,255,0.15) 1px, transparent 1px)',
                backgroundSize: '24px 24px',
              }}
            />

            <Typography
              sx={{
                fontFamily: serif,
                fontWeight: 800,
                fontSize: { xs: '2.2rem', md: '3rem' },
                letterSpacing: '-0.04em',
                lineHeight: 1.1,
                mb: 2,
                position: 'relative',
              }}
            >
              Ready to connect
              <br />
              <Box component="span" sx={{ fontStyle: 'italic' }}>WhatsApp?</Box>
            </Typography>
            <Typography
              sx={{
                fontFamily: sans, fontSize: '1rem',
                opacity: 0.7, maxWidth: 380, mx: 'auto', mb: 4.5,
                position: 'relative',
              }}
            >
              Under two minutes to set up. Connect your number, invite
              teammates, and start replying smarter&nbsp;today.
            </Typography>
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              spacing={2}
              justifyContent="center"
              sx={{ position: 'relative' }}
            >
              <Button
                onClick={() => navigate('/signup')}
                sx={{
                  bgcolor: '#fff',
                  color: 'var(--green-dark)',
                  fontFamily: sans,
                  fontWeight: 700,
                  fontSize: '0.95rem',
                  textTransform: 'none',
                  borderRadius: '12px',
                  px: 4, py: 1.5,
                  boxShadow: '0 4px 16px rgba(0,0,0,0.1)',
                  transition: 'all 0.25s',
                  '&:hover': {
                    bgcolor: 'rgba(255,255,255,0.92)',
                    transform: 'translateY(-2px)',
                    boxShadow: '0 6px 24px rgba(0,0,0,0.15)',
                  },
                }}
              >
                Get started free &nbsp;→
              </Button>
              <Button
                onClick={() => navigate('/login')}
                sx={{
                  border: '1.5px solid rgba(255,255,255,0.25)',
                  color: '#fff',
                  fontFamily: sans,
                  fontWeight: 600,
                  fontSize: '0.95rem',
                  textTransform: 'none',
                  borderRadius: '12px',
                  px: 4, py: 1.5,
                  transition: 'all 0.25s',
                  '&:hover': {
                    bgcolor: 'rgba(255,255,255,0.08)',
                    borderColor: 'rgba(255,255,255,0.4)',
                  },
                }}
              >
                Talk to us
              </Button>
            </Stack>
          </Box>
        </Container>
      </Box>

      {/* ═══════════════════════ FOOTER ═══════════════════════ */}
      <Box sx={{ borderTop: '1px solid rgba(0,0,0,0.05)', py: 4, bgcolor: 'var(--cream)' }}>
        <Container maxWidth="lg">
          <Stack
            direction={{ xs: 'column', md: 'row' }}
            justifyContent="space-between"
            alignItems={{ xs: 'flex-start', md: 'center' }}
            spacing={2}
          >
            <Stack direction="row" alignItems="center" spacing={1.5}>
              <Box
                sx={{
                  width: 24, height: 24, borderRadius: '6px',
                  background: 'linear-gradient(135deg, var(--green-dark), var(--green-mid))',
                  color: '#fff', display: 'grid', placeItems: 'center',
                  fontFamily: serif, fontSize: '0.7rem', fontStyle: 'italic',
                }}
              >
                D
              </Box>
              <Typography sx={{ fontFamily: sans, fontSize: '0.8rem', color: '#ccc' }}>
                &copy; 2026 Draftly. All rights reserved.
              </Typography>
            </Stack>
            <Stack direction="row" spacing={3}>
              {['Privacy', 'Security', 'Status'].map((link) => (
                <Typography
                  key={link}
                  sx={{
                    fontFamily: sans, fontSize: '0.8rem', color: '#ccc',
                    cursor: 'pointer', transition: 'color 0.2s',
                    '&:hover': { color: 'var(--green-dark)' },
                  }}
                >
                  {link}
                </Typography>
              ))}
            </Stack>
          </Stack>
        </Container>
      </Box>
    </Box>
  );
}
