import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { render } from '@testing-library/react';
import { Login } from '../views';

describe('Login view', () => {
  it('renders expected inputs', () => {
    const login = render(
      <MemoryRouter>
        <Login />
      </MemoryRouter>
    );
    expect(login.getByText('Email')).toBeInTheDocument();
    expect(login.getByText('Password')).toBeInTheDocument();
    expect(login.getByRole('button', { name: 'Sign in' })).toBeInTheDocument();
  });
});
