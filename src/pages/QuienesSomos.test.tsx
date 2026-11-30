import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import QuienesSomos from './QuienesSomos';

describe('pages/QuienesSomos', () => {
  it('P-12 renderiza la página institucional Quiénes somos', () => {
    render(
      <MemoryRouter>
        <QuienesSomos />
      </MemoryRouter>,
    );

    expect(screen.getAllByRole('heading').length).toBeGreaterThan(0);
  });
});