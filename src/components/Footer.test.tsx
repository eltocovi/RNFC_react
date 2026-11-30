import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import Footer from './Footer';

describe('components/Footer', () => {
  it('C-04 muestra enlaces de navegación, información de contacto y derechos de autor', () => {
    render(
      <MemoryRouter>
        <Footer />
      </MemoryRouter>,
    );

    expect(screen.getByRole('link', { name: /inicio/i })).toHaveAttribute('href', '/');
    expect(screen.getByRole('link', { name: /jugadores/i })).toHaveAttribute('href', '/jugadores');
    expect(screen.getByRole('link', { name: /clubes/i })).toHaveAttribute('href', '/clubs');
    expect(screen.getByRole('link', { name: /contacto@rnfc\.cl/i })).toHaveAttribute(
      'href',
      'mailto:contacto@rnfc.cl',
    );
    expect(screen.getByText(/registro nacional del fútbol chileno\. todos los derechos reservados/i)).toBeInTheDocument();
  });
});