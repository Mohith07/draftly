import React, { FC, FormEvent, useMemo, useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';

import { isAuthenticated, signUp } from '../utils/auth';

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

const labelStyle: React.CSSProperties = {
  display: 'block',
  fontFamily: sans,
  fontSize: '0.8rem',
  fontWeight: 600,
  color: '#666',
  marginBottom: '7px',
  letterSpacing: '0.01em',
};

export const SignUp: FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const defaultEmail = useMemo(() => searchParams.get('email') ?? '', [searchParams]);
  const [email, setEmail] = useState(defaultEmail);
  const [password, setPassword] = useState('');
  const [passwordConfirmation, setPasswordConfirmation] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (password !== passwordConfirmation) {
      setError('Passwords do not match');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const data = await signUp(email, password, passwordConfirmation);
      if (data) navigate('/admin', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  if (isAuthenticated()) return <Navigate to="/admin" replace />;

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
          top: '-25%', right: '-10%',
          width: '50vw', height: '50vw',
          background: 'radial-gradient(circle, rgba(45,106,79,0.08) 0%, transparent 65%)',
        }} />
        <div className="draftly-orb" style={{
          bottom: '-35%', left: '-12%',
          width: '42vw', height: '42vw',
          background: 'radial-gradient(circle, rgba(212,163,115,0.1) 0%, transparent 65%)',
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
          maxWidth: '400px',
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
              Start your workspace.
            </h1>
            <p style={{
              fontFamily: sans,
              fontSize: '0.88rem',
              color: G.muted,
              margin: '9px 0 0',
              lineHeight: 1.5,
            }}>
              Set up Draftly in under two minutes.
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

            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {/* Email */}
              <div>
                <label htmlFor="signup-email" style={labelStyle}>Email</label>
                <input
                  id="signup-email"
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
                <label htmlFor="signup-password" style={labelStyle}>Password</label>
                <input
                  id="signup-password"
                  name="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.currentTarget.value)}
                  required
                  autoComplete="new-password"
                  className="draftly-input"
                  style={inputBase}
                />
              </div>

              {/* Confirm password */}
              <div>
                <label htmlFor="signup-password-confirmation" style={labelStyle}>
                  Confirm password
                </label>
                <input
                  id="signup-password-confirmation"
                  name="passwordConfirmation"
                  type="password"
                  value={passwordConfirmation}
                  onChange={(e) => setPasswordConfirmation(e.currentTarget.value)}
                  required
                  autoComplete="new-password"
                  className="draftly-input"
                  style={inputBase}
                />
              </div>

              {/* Trust micro-copy */}
              <p style={{
                fontFamily: sans,
                fontSize: '0.76rem',
                color: '#c0c0c0',
                margin: 0,
                lineHeight: 1.5,
                textAlign: 'center',
              }}>
                By signing up you agree to our{' '}
                <span style={{ color: G.mid, cursor: 'pointer' }}>Terms</span>
                {' '}and{' '}
                <span style={{ color: G.mid, cursor: 'pointer' }}>Privacy Policy</span>.
              </p>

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
                    Creating account…
                  </>
                ) : 'Create account  →'}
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
              Already have an account?{' '}
              <button
                type="button"
                onClick={() => navigate('/login')}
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
                Sign in
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};
