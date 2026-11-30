import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import Navbar from './Navbar';

describe('components/Navbar', () => {
  it('C-13 muestra enlaces principales en orden y botón Ingresar sin sesión', () => {
    render(
      <MemoryRouter>
        <Navbar sesion={null} onCerrarSesion={vi.fn()} />
      </MemoryRouter>,
    );

    const nav = screen.getByRole('navigation', { name: /navegación principal/i });
    // El submenú de competiciones queda entre los enlaces principales en el DOM: se compara solo el orden de estos
    const principales = ['Inicio', 'Competiciones', 'Clubes', 'Jugadores', 'Quiénes somos', 'Contacto'];
    const textos = Array.from(nav.querySelectorAll('a'))
      .map((a) => a.textContent ?? '')
      .filter((texto) => principales.includes(texto));

    expect(textos).toEqual(principales);
    expect(screen.getByRole('link', { name: 'Liga de Primera' })).toHaveAttribute('href', '/tournaments');
    expect(screen.getByRole('link', { name: /ingresar/i })).toHaveAttribute('href', '/perfil');
  });

  it('C-14 muestra iniciales y nombre del usuario activo y ejecuta onCerrarSesion al salir', async () => {
    const user = userEvent.setup();
    const onCerrarSesion = vi.fn();

    render(
      <MemoryRouter>
        <Navbar
          sesion={{
            id_usuario: 1,
            id_tipo_usuario: 2,
            correo: 'adriana@rnfc.cl',
            nombre: 'Adriana Quispe',
            rol: 'GestorDeportivo',
            exp: 9999999999,
          }}
          onCerrarSesion={onCerrarSesion}
        />
      </MemoryRouter>,
    );

    expect(screen.getByText('AQ')).toBeInTheDocument();
    expect(screen.getByText('Adriana Quispe')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /cerrar sesión/i }));
    expect(onCerrarSesion).toHaveBeenCalledTimes(1);
  });
});