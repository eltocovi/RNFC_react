import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import Paginador from './Paginador';

describe('Paginador', () => {
  it('indica qué elementos se están mostrando', () => {
    render(<Paginador paginaActual={2} totalElementos={25} porPagina={10} onCambiar={vi.fn()} etiqueta="jugadores" />);
    expect(screen.getByText(/de 25 jugadores/)).toHaveTextContent('Mostrando 11–20 de 25 jugadores');
  });

  it('con una sola página no muestra botones', () => {
    render(<Paginador paginaActual={1} totalElementos={8} porPagina={10} onCambiar={vi.fn()} />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.getByText(/Mostrando/)).toHaveTextContent('Mostrando 1–8 de 8 elementos');
  });

  it('deshabilita "anterior" en la primera página y "siguiente" en la última', () => {
    const { rerender } = render(<Paginador paginaActual={1} totalElementos={30} porPagina={10} onCambiar={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Página anterior' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Página siguiente' })).toBeEnabled();

    rerender(<Paginador paginaActual={3} totalElementos={30} porPagina={10} onCambiar={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Página siguiente' })).toBeDisabled();
  });

  it('marca la página actual y avisa la página elegida', async () => {
    const usuario = userEvent.setup();
    const onCambiar = vi.fn();
    render(<Paginador paginaActual={2} totalElementos={30} porPagina={10} onCambiar={onCambiar} />);

    expect(screen.getByRole('button', { name: 'Página 2' })).toHaveAttribute('aria-current', 'page');

    await usuario.click(screen.getByRole('button', { name: 'Página 3' }));
    await usuario.click(screen.getByRole('button', { name: 'Página anterior' }));
    expect(onCambiar.mock.calls).toEqual([[3], [1]]);
  });

  it('con muchas páginas muestra la primera, la última y las vecinas de la actual', () => {
    render(<Paginador paginaActual={5} totalElementos={100} porPagina={10} onCambiar={vi.fn()} />);

    const numeros = screen
      .getAllByRole('button', { name: /^Página \d+$/ })
      .map((boton) => Number(boton.textContent));
    expect(numeros).toEqual([1, 4, 5, 6, 10]);
    expect(screen.getAllByText('…')).toHaveLength(2);
  });
});
