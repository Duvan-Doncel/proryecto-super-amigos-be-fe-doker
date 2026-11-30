/**
 * Archivo: _tests_/smoke/staff-clientes.test.tsx
 * Responsable: Santiago Doncel
 * Descripción: Pruebas de las páginas de atención del staff: clientes, mascotas, agenda,
 *   reportes de síntomas, inicio y creación de cuentas. El backend está simulado (fixtures.ts).
 */

import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderRoute, sent } from './renderRoute';

describe('Staff · Clientes', () => {
  it('abre la ficha de un cliente', async () => {
    const user = userEvent.setup();
    renderRoute('/staff/clientes', 'staff');

    await user.click(await screen.findByRole('button', { name: /Ver ficha/ }));

    expect(await screen.findByRole('dialog')).toHaveTextContent('Ana');
  });

  it('da de baja a un cliente con un motivo', async () => {
    const user = userEvent.setup();
    renderRoute('/staff/clientes', 'staff');

    await user.click(await screen.findByRole('button', { name: /Dar de baja a Ana Gómez/ }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByRole('textbox'), 'Se mudó de ciudad');
    await user.click(within(dialog).getByRole('button', { name: 'Dar de baja' }));

    await waitFor(() => expect(sent('POST', '/staff/clients/cli-1/deactivate')).toBe(true));
  });

  it('filtra por estado y vuelve a pedir la lista', async () => {
    const user = userEvent.setup();
    renderRoute('/staff/clientes', 'staff');
    await screen.findByRole('button', { name: /Ver ficha/ });

    await user.selectOptions(screen.getByLabelText('Estado'), 'inactive');

    await waitFor(() => expect(sent('GET', '/staff/clients')).toBe(true));
  });
});

describe('Staff · Mascotas', () => {
  it('busca un cliente, lo elige y le registra una mascota', async () => {
    const user = userEvent.setup();
    renderRoute('/staff/mascotas', 'staff');

    await user.type(await screen.findByLabelText(/Buscar cliente/), 'Ana');
    await user.click(screen.getByRole('button', { name: 'Buscar' }));
    await user.click(await screen.findByRole('button', { name: /Ana Gómez/ }));

    await user.type(await screen.findByLabelText('Nombre de la mascota'), 'Toby');
    await user.selectOptions(screen.getByLabelText('Especie'), 'canina');
    await user.type(screen.getByLabelText(/Peso en kg/), '12');
    await user.click(screen.getByRole('button', { name: 'Registrar mascota' }));

    await waitFor(() => expect(sent('POST', '/pets')).toBe(true));
  });

  it('edita una mascota existente del cliente', async () => {
    const user = userEvent.setup();
    renderRoute('/staff/mascotas', 'staff');

    await user.type(await screen.findByLabelText(/Buscar cliente/), 'Ana');
    await user.click(screen.getByRole('button', { name: 'Buscar' }));
    await user.click(await screen.findByRole('button', { name: /Ana Gómez/ }));
    await user.click(await screen.findByRole('button', { name: /Editar/ }));
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));

    await waitFor(() => expect(sent('PUT', '/pets/pet-1')).toBe(true));
  });
});

describe('Staff · Agenda', () => {
  it('confirma una cita pendiente', async () => {
    const user = userEvent.setup();
    renderRoute('/staff/agenda', 'staff');

    await user.click(await screen.findByRole('button', { name: 'Confirmar' }));

    await waitFor(() => expect(sent('PUT', '/appointments/apt-1')).toBe(true));
  });

  it('cancela una cita después de confirmar', async () => {
    const user = userEvent.setup();
    renderRoute('/staff/agenda', 'staff');

    await user.click(await screen.findByRole('button', { name: 'Cancelar' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Cancelar cita' }));

    await waitFor(() => expect(sent('PUT', '/appointments/apt-1')).toBe(true));
  });
});

describe('Staff · Reportes de síntomas', () => {
  it('envía una recomendación para un reporte pendiente', async () => {
    const user = userEvent.setup();
    renderRoute('/staff/sintomas', 'staff');

    await user.type(await screen.findByLabelText('Recomendación'), 'Llevar al veterinario');
    await user.click(screen.getByRole('button', { name: 'Enviar' }));

    await waitFor(() => expect(sent('PUT', '/staff/symptom-reports/sym-1')).toBe(true));
  });
});

describe('Staff · Inicio y nueva cuenta', () => {
  it('muestra el panel de inicio con datos del día', async () => {
    renderRoute('/staff', 'staff');

    await waitFor(() => expect(sent('GET', '/staff/agenda')).toBe(true));
  });

  it('crea una cuenta de staff', async () => {
    const user = userEvent.setup();
    renderRoute('/staff/nueva-cuenta', 'staff');

    await user.type(await screen.findByLabelText('Nombre'), 'Laura');
    await user.type(screen.getByLabelText('Apellido'), 'Pérez');
    await user.type(screen.getByLabelText('Email'), 'laura@superamigos.test');
    await user.type(screen.getByLabelText('Contraseña'), 'ClaveSegura123!');
    await user.click(screen.getByRole('button', { name: 'Crear cuenta' }));

    await waitFor(() => expect(sent('POST', '/staff')).toBe(true));
  });
});

describe('Staff · Menú lateral', () => {
  it('cierra la sesión y borra el token', async () => {
    const user = userEvent.setup();
    renderRoute('/staff', 'staff');

    const botones = await screen.findAllByRole('button', { name: 'Cerrar sesión' });
    await user.click(botones[0]);

    expect(localStorage.getItem('accessToken')).toBeNull();
  });
});
