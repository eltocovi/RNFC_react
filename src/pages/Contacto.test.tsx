import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import Contacto from './Contacto';

describe('pages/Contacto', () => {
  it('P-05 completa el formulario de contacto y muestra mensaje de confirmación', async () => {
    const user = userEvent.setup();

    render(
      <MemoryRouter>
        <Contacto />
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/nombre completo/i), 'Adriana Quispe');
    await user.type(screen.getByLabelText(/correo electrónico/i), 'adriana@rnfc.cl');
    await user.type(screen.getByLabelText(/asunto/i), 'Consulta general');
    await user.type(screen.getByLabelText(/mensaje/i), 'Hola, quisiera consultar por los registros.');

    await user.click(screen.getByRole('button', { name: /enviar mensaje/i }));

    expect(
      await screen.findByText(/mensaje enviado correctamente\. te responderemos a la brevedad/i),
    ).toBeInTheDocument();
  });
});