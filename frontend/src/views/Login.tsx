import React, { FC, FormEvent, useMemo, useState } from 'react';
import { Navigate, useLocation, useNavigate, useSearchParams, type Location } from 'react-router-dom';

import { isAuthenticated, login } from '../utils/auth';

/* ─── Font stacks (same as LandingPage) ─── */
const serif = '"Bricolage Grotesque", system-ui, sans-serif';
const sans = '"Manrope", system-ui, sans-serif';

/* ─── Palette ─── */
const G = {
  dark: '#1B4332',
  mid: '#2D6A4F',
  light: '#3B8063',
  cream: '#FDFAF6',
  ink: '#1A1A1A',
  muted: '#999',
};

/* ─── Shared input style ─── */
const inputBase: React.CSSProperties = {
  width: '100%',
  height: '42px',
  borderRadius: '10px',
  border: '1.5px solid rgba(0,0,0,0.11)',
  backgroundColor: '#FAFAF8',
  padding: '0 14px',
  fontFamily: sans,
  fontSize: '0.9rem',
  color: G.ink,
  outline: 'none',
  transition: 'border-color 0.2s, box-shadow 0.2s',
  boxSizing: 'border-box' as const,
};

export const Login: FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const redirectTarget = useMemo(() => {
    const state = location.state as { from?: Location } | null;
    const stateTarget = state?.from;
    if (stateTarget?.pathname) {
      return `${stateTarget.pathname}${stateTarget.search ?? ''}${stateTarget.hash ?? ''}`;
    }
    const nextParam = searchParams.get('next');
    if (nextParam && nextParam.startsWith('/')) {
      return nextParam;
    }
    return '/admin';
  }, [location.state, searchParams]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await login(email, password);
      if (data) navigate(redirectTarget, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  if (isAuthenticated()) return <Navigate to={redirectTarget} replace />;

  return (
    <>
      <style>{`
        @keyframes draftly-spin {
          to { transform: rotate(360deg); }
        }
        @keyframes draftly-fadeUp {
          from { opacity: 0; transform: translateY(20px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        .draftly-orb {
          position: fixed;
          border-radius: 50%;
          pointer-events: none;
        }
        .draftly-input:focus {
          border-color: ${G.mid} !important;
          box-shadow: 0 0 0 3px rgba(45,106,79,0.08);
        }
        .draftly-btn-primary:not(:disabled):hover {
          background-color: #143728 !important;
          box-shadow: 0 6px 20px rgba(27,67,50,0.35) !important;
          transform: translateY(-1px);
        }
        .draftly-link:hover {
          text-decoration: underline;
        }
        .draftly-back:hover {
          opacity: 1 !important;
        }
      `}</style>

      <div style={{
        minHeight: '100vh',
        backgroundColor: G.cream,
        fontFamily: sans,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '48px 16px',
        position: 'relative',
        backgroundImage: 'radial-gradient(circle, rgba(27,67,50,0.055) 1px, transparent 1px)',
        backgroundSize: '32px 32px',
        overflow: 'hidden',
      }}>
        {/* Atmospheric orbs */}
        <div className="draftly-orb" style={{
          top: '-20%', right: '-12%',
          width: '55vw', height: '55vw',
          background: 'radial-gradient(circle, rgba(45,106,79,0.08) 0%, transparent 65%)',
        }} />
        <div className="draftly-orb" style={{
          bottom: '-30%', left: '-15%',
          width: '45vw', height: '45vw',
          background: 'radial-gradient(circle, rgba(212,163,115,0.09) 0%, transparent 65%)',
        }} />

        {/* Back to home */}
        <button
          onClick={() => navigate('/')}
          className="draftly-back"
          style={{
            position: 'fixed',
            top: '1.5rem',
            left: '1.5rem',
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            color: G.dark,
            fontFamily: sans,
            fontSize: '0.84rem',
            fontWeight: 500,
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            opacity: 0.55,
            transition: 'opacity 0.2s',
            zIndex: 10,
          }}
        >
          ← Draftly
        </button>

        {/* Form area */}
        <div style={{
          width: '100%',
          maxWidth: '380px',
          position: 'relative',
          animation: 'draftly-fadeUp 0.55s ease-out both',
        }}>
          {/* Logo + heading */}
          <div style={{ textAlign: 'center', marginBottom: '28px' }}>
            <div style={{
              width: 44,
              height: 44,
              borderRadius: '11px',
              background: `linear-gradient(145deg, ${G.dark}, ${G.mid})`,
              color: '#fff',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontFamily: serif,
              fontSize: '1.2rem',
              fontStyle: 'italic',
              boxShadow: '0 4px 14px rgba(27,67,50,0.25)',
              marginBottom: '18px',
            }}>
              D
            </div>
            <h1 style={{
              fontFamily: serif,
              fontWeight: 800,
              fontSize: '2.1rem',
              letterSpacing: '-0.04em',
              color: G.ink,
              margin: 0,
              lineHeight: 1.1,
            }}>
              Welcome back.
            </h1>
            <p style={{
              fontFamily: sans,
              fontSize: '0.88rem',
              color: G.muted,
              margin: '9px 0 0',
              lineHeight: 1.5,
            }}>
              Sign in to your Draftly workspace.
            </p>
          </div>

          {/* Card */}
          <div style={{
            backgroundColor: '#fff',
            borderRadius: '20px',
            border: '1px solid rgba(0,0,0,0.06)',
            boxShadow:
              '0 1px 2px rgba(0,0,0,0.03), 0 8px 24px rgba(27,67,50,0.06), 0 24px 48px rgba(27,67,50,0.04)',
            padding: '32px',
          }}>
            {error && (
              <div style={{
                borderRadius: '10px',
                backgroundColor: 'rgba(220,38,38,0.05)',
                border: '1px solid rgba(220,38,38,0.12)',
                padding: '11px 16px',
                fontSize: '0.84rem',
                color: '#DC2626',
                fontFamily: sans,
                marginBottom: '20px',
                lineHeight: 1.5,
              }}>
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
              {/* Email */}
              <div>
                <label htmlFor="email" style={{
                  display: 'block',
                  fontFamily: sans,
                  fontSize: '0.8rem',
                  fontWeight: 600,
                  color: '#666',
                  marginBottom: '7px',
                  letterSpacing: '0.01em',
                }}>
                  Email
                </label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.currentTarget.value)}
                  required
                  placeholder="name@example.com"
                  autoComplete="email"
                  autoFocus
                  className="draftly-input"
                  style={inputBase}
                />
              </div>

              {/* Password */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '7px' }}>
                  <label htmlFor="password" style={{
                    fontFamily: sans,
                    fontSize: '0.8rem',
                    fontWeight: 600,
                    color: '#666',
                    letterSpacing: '0.01em',
                  }}>
                    Password
                  </label>
                  <button
                    type="button"
                    style={{
                      fontFamily: sans,
                      fontSize: '0.76rem',
                      color: G.mid,
                      background: 'none',
                      border: 'none',
                      cursor: 'pointer',
                      fontWeight: 500,
                      padding: 0,
                    }}
                  >
                    Forgot password?
                  </button>
                </div>
                <input
                  id="password"
                  name="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.currentTarget.value)}
                  required
                  autoComplete="current-password"
                  className="draftly-input"
                  style={inputBase}
                />
              </div>

              {/* Submit */}
              <button
                type="submit"
                disabled={loading}
                className="draftly-btn-primary"
                style={{
                  height: '44px',
                  width: '100%',
                  borderRadius: '11px',
                  backgroundColor: G.dark,
                  color: '#fff',
                  fontFamily: sans,
                  fontSize: '0.92rem',
                  fontWeight: 600,
                  border: 'none',
                  cursor: loading ? 'not-allowed' : 'pointer',
                  opacity: loading ? 0.72 : 1,
                  transition: 'all 0.25s',
                  boxShadow: '0 4px 14px rgba(27,67,50,0.22)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  marginTop: '4px',
                }}
              >
                {loading ? (
                  <>
                    <div style={{
                      width: 15, height: 15,
                      borderRadius: '50%',
                      border: '2px solid rgba(255,255,255,0.3)',
                      borderTopColor: '#fff',
                      animation: 'draftly-spin 0.7s linear infinite',
                      flexShrink: 0,
                    }} />
                    Signing in…
                  </>
                ) : 'Sign in'}
              </button>
            </form>

            {/* Footer link */}
            <div style={{
              marginTop: '20px',
              textAlign: 'center',
              fontFamily: sans,
              fontSize: '0.83rem',
              color: '#bbb',
            }}>
              Don&apos;t have an account?{' '}
              <button
                type="button"
                onClick={() => navigate('/signup')}
                className="draftly-link"
                style={{
                  color: G.mid,
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  fontWeight: 600,
                  fontFamily: sans,
                  fontSize: '0.83rem',
                  padding: 0,
                }}
              >
                Sign up
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};
