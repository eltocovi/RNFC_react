import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import Formulario from './Formulario';
import type { CampoFormulario } from './Formulario';

const CAMPOS: CampoFormulario[] = [
  { name: 'correo', label: 'Correo', type: 'email', required: true },
  { name: 'pass', label: 'Contraseña', type: 'password', required: true },
  {
    name: 'rol',
    label: 'Rol',
    type: 'select',
    options: [
      { label: 'Usuario común', value: '1' },
      { label: 'Gestor deportivo', value: '2' },
    ],
  },
];

describe('Formulario', () => {
  it('muestra cada campo con su etiqueta y marca los obligatorios', () => {
    render(<Formulario campos={CAMPOS} onSubmit={vi.fn()} titulo="Iniciar sesión" />);

    expect(screen.getByRole('heading', { name: 'Iniciar sesión' })).toBeInTheDocument();
    expect(screen.getByLabelText(/Correo/)).toBeRequired();
    expect(screen.getByLabelText(/Contraseña/)).toBeRequired();
    expect(screen.getByLabelText('Rol')).toHaveValue('1');
  });

  it('no envía si falta un campo obligatorio', async () => {
    const usuario = userEvent.setup();
    const onSubmit = vi.fn();
    render(<Formulario campos={CAMPOS} onSubmit={onSubmit} textoBoton="Ingresar" />);

    await usuario.type(screen.getByLabelText(/Correo/), 'gestor@rnfc.cl');
    await usuario.click(screen.getByRole('button', { name: 'Ingresar' }));

    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('no envía un correo con formato inválido', async () => {
    const usuario = userEvent.setup();
    const onSubmit = vi.fn();
    render(<Formulario campos={CAMPOS} onSubmit={onSubmit} textoBoton="Ingresar" />);

    await usuario.type(screen.getByLabelText(/Correo/), 'gestor-rnfc.cl');
    await usuario.type(screen.getByLabelText(/Contraseña/), 'gestor123');
    await usuario.click(screen.getByRole('button', { name: 'Ingresar' }));

    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('envía los valores escritos y elegidos', async () => {
    const usuario = userEvent.setup();
    const onSubmit = vi.fn();
    render(<Formulario campos={CAMPOS} onSubmit={onSubmit} textoBoton="Ingresar" />);

    await usuario.type(screen.getByLabelText(/Correo/), 'gestor@rnfc.cl');
    await usuario.type(screen.getByLabelText(/Contraseña/), 'gestor123');
    await usuario.selectOptions(screen.getByLabelText('Rol'), '2');
    await usuario.click(screen.getByRole('button', { name: 'Ingresar' }));

    expect(onSubmit).toHaveBeenCalledWith({ correo: 'gestor@rnfc.cl', pass: 'gestor123', rol: '2' });
  });

  it('vacía los campos después de enviar si se pide', async () => {
    const usuario = userEvent.setup();
    render(<Formulario campos={CAMPOS} onSubmit={vi.fn()} textoBoton="Crear" reiniciarAlEnviar />);

    await usuario.type(screen.getByLabelText(/Correo/), 'nuevo@rnfc.cl');
    await usuario.type(screen.getByLabelText(/Contraseña/), 'segura123');
    await usuario.click(screen.getByRole('button', { name: 'Crear' }));

    expect(screen.getByLabelText(/Correo/)).toHaveValue('');
  });

  it('muestra los mensajes de error y de éxito en pantalla (sin alert)', () => {
    const { rerender } = render(<Formulario campos={CAMPOS} onSubmit={vi.fn()} error="Correo o contraseña incorrectos." />);
    expect(screen.getByRole('alert')).toHaveTextContent('Correo o contraseña incorrectos.');

    rerender(<Formulario campos={CAMPOS} onSubmit={vi.fn()} exito="Jugador creado correctamente." />);
    expect(screen.getByRole('status')).toHaveTextContent('Jugador creado correctamente.');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('mientras procesa deshabilita el botón y los campos', () => {
    render(<Formulario campos={CAMPOS} onSubmit={vi.fn()} textoBoton="Ingresar" cargando />);

    expect(screen.getByRole('button', { name: /Procesando/ })).toBeDisabled();
    expect(screen.getByLabelText(/Correo/)).toBeDisabled();
  });
});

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
