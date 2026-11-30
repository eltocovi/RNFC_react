import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import PaginaNoEncontrada from './PaginaNoEncontrada';

describe('pages/PaginaNoEncontrada', () => {
  it('P-08 renderiza la vista 404 con enlaces de retorno al inicio y soporte', () => {
    render(
      <MemoryRouter>
        <PaginaNoEncontrada />
      </MemoryRouter>,
    );

    expect(screen.getByRole('heading', { name: /página no encontrada/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /volver al inicio/i })).toHaveAttribute('href', '/');
    expect(screen.getByRole('link', { name: /contactar soporte/i })).toHaveAttribute('href', '/contacto');
  });
});