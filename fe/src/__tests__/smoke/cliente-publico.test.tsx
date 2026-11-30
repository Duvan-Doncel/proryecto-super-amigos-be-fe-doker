/**
 * Archivo: __tests__/smoke/cliente-publico.test.tsx
 * Responsable: Yesid Valencia
 * Descripción: Pruebas de las páginas públicas y del cliente: inicio, precios, contraseñas,
 *   tienda, perfil, historial, síntomas y emergencia. El backend está simulado (fixtures.ts).
 */

import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderRoute, sent } from './renderRoute';

describe('Páginas públicas', () => {
  it('muestra la página de inicio y abre una foto ampliada', async () => {
    const user = userEvent.setup();
    renderRoute('/');

    const fotos = await screen.findAllByRole('button', { name: /Ver foto/ });
    await user.click(fotos[0]);
    await user.click(screen.getByRole('button', { name: 'Siguiente' }));
    await user.click(screen.getByRole('button', { name: 'Anterior' }));
    await user.click(screen.getByRole('button', { name: 'Cerrar' }));

    expect(screen.queryByLabelText('Foto ampliada')).not.toBeInTheDocument();
  });

  it('muestra los precios públicos que devuelve el API', async () => {
    renderRoute('/precios');

    expect((await screen.findAllByText(/Baño completo/)).length).toBeGreaterThan(0);
  });

  it('pide el enlace para recuperar la contraseña', async () => {
    const user = userEvent.setup();
    renderRoute('/forgot-password');

    await user.type(await screen.findByLabelText('Correo electrónico'), 'ana@superamigos.test');
    await user.click(screen.getByRole('button', { name: 'Enviar enlace' }));

    await waitFor(() => expect(sent('POST', '/auth/forgot-password')).toBe(true));
  });

  it('restablece la contraseña con el token del enlace', async () => {
    const user = userEvent.setup();
    renderRoute('/reset-password?token=abc123');

    await user.type(await screen.findByLabelText('Nueva contraseña'), 'NuevaClave123!');
    await user.type(screen.getByLabelText('Confirmar nueva contraseña'), 'NuevaClave123!');
    await user.click(screen.getByRole('button', { name: 'Restablecer contraseña' }));

    await waitFor(() => expect(sent('POST', '/auth/reset-password')).toBe(true));
  });

  it('avisa si las contraseñas nuevas no coinciden', async () => {
    const user = userEvent.setup();
    renderRoute('/reset-password?token=abc123');

    await user.type(await screen.findByLabelText('Nueva contraseña'), 'NuevaClave123!');
    await user.type(screen.getByLabelText('Confirmar nueva contraseña'), 'OtraClave123!');
    await user.click(screen.getByRole('button', { name: 'Restablecer contraseña' }));

    expect(sent('POST', '/auth/reset-password')).toBe(false);
  });

  it('verifica el correo con el token del enlace', async () => {
    renderRoute('/verify-email?token=abc123');

    await waitFor(() => expect(sent('POST', '/auth/verify-email')).toBe(true));
  });
});

describe('Cliente', () => {
  it('cambia la contraseña', async () => {
    const user = userEvent.setup();
    renderRoute('/change-password', 'client');

    await user.type(await screen.findByLabelText('Contraseña actual'), 'ClaveVieja123!');
    await user.type(screen.getByLabelText('Nueva contraseña'), 'ClaveNueva123!');
    await user.type(screen.getByLabelText('Confirmar nueva contraseña'), 'ClaveNueva123!');
    await user.click(screen.getByRole('button', { name: 'Cambiar contraseña' }));

    await waitFor(() => expect(sent('POST', '/auth/change-password')).toBe(true));
  });

  it('agrega un producto al carrito y confirma el pedido', async () => {
    const user = userEvent.setup();
    renderRoute('/app/tienda', 'client');
    await screen.findByText('Shampoo');

    await user.click(screen.getByRole('button', { name: '+' }));
    await user.click(screen.getByRole('button', { name: '+' }));
    await user.click(screen.getByRole('button', { name: '−' }));
    await user.click(screen.getByRole('button', { name: 'Confirmar pedido' }));

    await waitFor(() => expect(sent('POST', '/orders')).toBe(true));
  });

  it('edita sus datos personales', async () => {
    const user = userEvent.setup();
    renderRoute('/app/perfil/datos', 'client');

    await user.click(await screen.findByRole('button', { name: 'Editar' }));
    const nombre = await screen.findByLabelText('Nombre');
    await user.clear(nombre);
    await user.type(nombre, 'Ana María');
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));

    await waitFor(() => expect(sent('PUT', '/users/me')).toBe(true));
  });

  it('filtra su historial por tipo y estado', async () => {
    const user = userEvent.setup();
    renderRoute('/app/perfil/historial', 'client');

    const tipo = await screen.findByLabelText('Tipo');
    await user.selectOptions(tipo, (tipo as HTMLSelectElement).options[1].value);
    const estado = screen.getByLabelText('Estado');
    await user.selectOptions(estado, (estado as HTMLSelectElement).options[1].value);

    expect(sent('GET', '/appointments/me')).toBe(true);
  });

  it('envía un reporte de síntomas de su mascota', async () => {
    const user = userEvent.setup();
    renderRoute('/app/sintoma', 'client');

    await screen.findByRole('option', { name: /Luna/ });
    await user.selectOptions(screen.getByLabelText('Mascota'), 'pet-1');
    await user.type(screen.getByLabelText('¿Qué síntomas tiene?'), 'Se rasca mucho las orejas');
    await user.type(screen.getByLabelText('¿Hace cuántos días?'), '2');
    await user.click(screen.getByRole('button', { name: /Enviar reporte/ }));

    await waitFor(() => expect(sent('POST', '/symptom-reports')).toBe(true));
  });

  it('muestra los teléfonos de emergencia', async () => {
    renderRoute('/app/emergencia', 'client');

    expect(await screen.findByText(/Línea 123/)).toBeInTheDocument();
  });

  it('muestra el inicio del cliente con la ficha de su mascota', async () => {
    renderRoute('/app', 'client');

    expect(await screen.findByLabelText('Ficha de Luna')).toBeInTheDocument();
  });

  it('muestra el resumen de su perfil', async () => {
    renderRoute('/app/perfil', 'client');

    await waitFor(() => expect(sent('GET', '/pets/me')).toBe(true));
    expect((await screen.findAllByText(/Luna/)).length).toBeGreaterThan(0);
  });
});
