import { createTheme } from '@mui/material/styles';

const manrope = '"Manrope", system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
const bricolage = '"Bricolage Grotesque", system-ui, sans-serif';

export const draftlyTheme = createTheme({
  palette: {
    mode: 'light',
    primary: {
      dark: '#1B4332',
      main: '#2D6A4F',
      light: '#3B8063',
    },
    secondary: { main: '#64748B' },
    background: { default: '#F7F5F1', paper: '#FFFFFF' },
    text: { primary: '#1A1A1A', secondary: '#888888' },
  },
  typography: {
    fontFamily: manrope,
    fontSize: 14,
    h4: {
      fontFamily: bricolage as any,
      fontWeight: 700,
      letterSpacing: '-0.02em',
    },
    h5: {
      fontFamily: bricolage as any,
      fontWeight: 700,
      fontSize: '1.25rem',
      letterSpacing: '-0.02em',
    },
    h6: {
      fontFamily: bricolage as any,
      fontWeight: 700,
      fontSize: '1.0625rem',
      letterSpacing: '-0.01em',
    },
    subtitle1: { fontWeight: 600, fontSize: '0.9375rem' },
    subtitle2: { fontWeight: 600, fontSize: '0.8125rem', letterSpacing: '0.01em' },
    body1: { fontSize: '0.875rem', lineHeight: 1.6 },
    body2: { fontSize: '0.8125rem', lineHeight: 1.5 },
    caption: { fontSize: '0.6875rem', lineHeight: 1.4 },
    button: { textTransform: 'none', fontWeight: 500, fontSize: '0.8125rem', letterSpacing: '0.01em' },
  },
  shape: { borderRadius: 10 },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        body: {
          WebkitFontSmoothing: 'antialiased',
          MozOsxFontSmoothing: 'grayscale',
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: { borderRadius: 10 },
        outlined: { borderColor: 'rgba(0,0,0,0.08)' },
      },
    },
    MuiButton: {
      styleOverrides: {
        root: { borderRadius: 8, boxShadow: 'none', '&:hover': { boxShadow: 'none' } },
        sizeSmall: { fontSize: '0.75rem', padding: '5px 14px' },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: { fontWeight: 500 },
        sizeSmall: { height: 24, fontSize: '0.6875rem' },
      },
    },
    MuiTextField: {
      styleOverrides: {
        root: {
          '& .MuiOutlinedInput-root': { borderRadius: 8 },
        },
      },
    },
    RaMenuItemLink: {
      styleOverrides: {
        root: {
          borderRadius: 10,
          margin: '4px 12px',
          '&.RaMenuItemLink-active': {
            backgroundColor: 'rgba(27,67,50,0.08)',
            color: '#2D6A4F',
          },
        },
      },
    },
  },
});
