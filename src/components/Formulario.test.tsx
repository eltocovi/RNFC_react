import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import Formulario from './Formulario';

describe('components/Formulario', () => {
  it('C-05 valida campos requeridos, envía los valores y muestra mensajes de error o éxito', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();

    const { rerender } = render(
      <Formulario
        titulo="Contacto"
        campos={[
          { name: 'nombre', label: 'Nombre', required: true },
          { name: 'mensaje', label: 'Mensaje', type: 'textarea', required: true },
        ]}
        onSubmit={onSubmit}
        textoBoton="Guardar"
      />,
    );

    // 1. Campo requerido vacío bloquea el envío
    await user.click(screen.getByRole('button', { name: /guardar/i }));
    expect(onSubmit).not.toHaveBeenCalled();

    // 2. Completar campos y enviar
    await user.type(screen.getByLabelText(/nombre/i), 'Adriana');
    await user.type(screen.getByLabelText(/mensaje/i), 'Consulta sobre el torneo');
    await user.click(screen.getByRole('button', { name: /guardar/i }));

    expect(onSubmit).toHaveBeenCalledWith({
      nombre: 'Adriana',
      mensaje: 'Consulta sobre el torneo',
    });

    // 3. Mostrar alerta de error
    rerender(
      <Formulario
        campos={[{ name: 'nombre', label: 'Nombre' }]}
        onSubmit={onSubmit}
        error="Error al guardar"
      />,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Error al guardar');

    // 4. Mostrar estado de éxito
    rerender(
      <Formulario
        campos={[{ name: 'nombre', label: 'Nombre' }]}
        onSubmit={onSubmit}
        exito="Datos guardados"
      />,
    );
    expect(screen.getByRole('status')).toHaveTextContent('Datos guardados');
  });
});