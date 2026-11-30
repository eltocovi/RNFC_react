import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import BuscadorNavbar from './BuscadorNavbar';

describe('components/BuscadorNavbar', () => {
  it('C-01 filtra destinos al escribir, navega al seleccionar y avisa sin resultados', async () => {
    const user = userEvent.setup();
    const onNavegar = vi.fn();

    render(
      <MemoryRouter initialEntries={['/jugadores']}>
        <BuscadorNavbar onNavegar={onNavegar} />
      </MemoryRouter>,
    );

    const input = screen.getByRole('searchbox', { name: /buscar en el sitio/i });

    // 1. Escribir término coincidente ("estadisticas" sin tilde)
    await user.type(input, 'estadisticas');
    const opcion = await screen.findByRole('button', { name: /estadísticas/i });
    expect(opcion).toBeInTheDocument();

    // 2. Seleccionar resultado limpia el campo y dispara onNavegar
    await user.click(opcion);
    expect(input).toHaveValue('');
    expect(onNavegar).toHaveBeenCalledTimes(1);

    // 3. Búsqueda sin coincidencias muestra mensaje informativo
    await user.type(input, 'xyz123inexistente');
    expect(screen.getByText(/no encontramos resultados para/i)).toBeInTheDocument();

    // 4. Escape cierra el desplegable
    await user.keyboard('{Escape}');
    expect(screen.queryByText(/no encontramos resultados para/i)).not.toBeInTheDocument();
  });
});