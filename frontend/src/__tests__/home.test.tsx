import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { render } from '@testing-library/react';
import { Home } from '../views/Home';

describe('Home view', () => {
  it('renders DevMetrics navigation layout', () => {
    const home = render(
      <MemoryRouter>
        <Home />
      </MemoryRouter>
    );
    expect(home.getByText('DevMetrics')).toBeInTheDocument();
    expect(home.getAllByRole('button', { name: /Teams/i })[0]).toBeInTheDocument();
    expect(home.getAllByRole('button', { name: /Repos/i })[0]).toBeInTheDocument();
  });
});
