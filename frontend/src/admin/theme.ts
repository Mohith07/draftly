import { createTheme } from '@mui/material/styles';

export const draftlyTheme = createTheme({
  palette: {
    mode: 'light',
    primary: { main: '#0F766E' },
    secondary: { main: '#64748B' },
    background: { default: '#F6F7F9', paper: '#FFFFFF' },
  },
  typography: {
    fontFamily: 'Inter, system-ui, -apple-system, Segoe UI, Roboto, sans-serif',
    h5: { fontWeight: 600 },
    h6: { fontWeight: 600 },
    button: { textTransform: 'none', fontWeight: 600 },
  },
  shape: { borderRadius: 12 },
  components: {
    MuiPaper: { styleOverrides: { root: { borderRadius: 12 } } },
    MuiButton: { styleOverrides: { root: { borderRadius: 10 } } },
    RaMenuItemLink: {
      styleOverrides: {
        root: {
          borderRadius: 10,
          margin: '4px 12px',
          '&.RaMenuItemLink-active': {
            backgroundColor: 'rgba(15,118,110,0.08)',
            color: '#0F766E',
          },
        },
      },
    },
  },
});
