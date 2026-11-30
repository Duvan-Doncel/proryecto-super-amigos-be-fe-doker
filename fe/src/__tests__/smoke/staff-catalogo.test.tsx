/**
 * Archivo: __tests__/smoke/staff-catalogo.test.tsx
 * Responsable: Álvaro Espejo
 * Descripción: Pruebas de las páginas de catálogo del staff: servicios, proveedores,
 *   pedidos a proveedor y tarifario. El backend está simulado (fixtures.ts).
 */

import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderRoute, sent } from './renderRoute';

describe('Staff · Servicios', () => {
  it('muestra los servicios que devuelve el API', async () => {
    renderRoute('/staff/servicios', 'staff');
    expect(await screen.findByText('Baño completo')).toBeInTheDocument();
  });

  it('crea un servicio nuevo con el formulario', async () => {
    const user = userEvent.setup();
    renderRoute('/staff/servicios', 'staff');
    await screen.findByText('Baño completo');

    await user.click(screen.getByRole('button', { name: /Nuevo servicio/ }));
    await user.type(screen.getByLabelText(/Nombre del servicio/), 'Corte de uñas');
    await user.type(screen.getByLabelText(/Precio base/), '20000');
    await user.type(screen.getByLabelText(/Duración/), '30');
    await user.click(screen.getByRole('button', { name: 'Crear servicio' }));

    await waitFor(() => expect(sent('POST', '/services')).toBe(true));
  });

  it('elimina un servicio después de confirmar', async () => {
    const user = userEvent.setup();
    renderRoute('/staff/servicios', 'staff');
    await screen.findByText('Baño completo');

    await user.click(screen.getByRole('button', { name: 'Eliminar' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Eliminar' }));

    await waitFor(() => expect(sent('DELETE', '/services/svc-1')).toBe(true));
  });

  it('activa o desactiva un servicio', async () => {
    const user = userEvent.setup();
    renderRoute('/staff/servicios', 'staff');
    await screen.findByText('Baño completo');

    await user.click(screen.getByRole('button', { name: /Desactivar|Activar/ }));

    await waitFor(() => expect(sent('PATCH', '/services/svc-1') || sent('PUT', '/services/svc-1')).toBe(true));
  });
});

describe('Staff · Proveedores', () => {
  it('crea un proveedor nuevo', async () => {
    const user = userEvent.setup();
    renderRoute('/staff/proveedores', 'staff');
    await screen.findByText('Distribuidora Can');

    await user.click(screen.getByRole('button', { name: /Nuevo proveedor/ }));
    await user.type(screen.getByLabelText(/Nombre del proveedor/), 'Mascotas SAS');
    await user.type(screen.getByLabelText(/Email/), 'hola@mascotas.test');
    await user.click(screen.getByRole('button', { name: 'Crear proveedor' }));

    await waitFor(() => expect(sent('POST', '/suppliers')).toBe(true));
  });

  it('elimina un proveedor después de confirmar', async () => {
    const user = userEvent.setup();
    renderRoute('/staff/proveedores', 'staff');
    await screen.findByText('Distribuidora Can');

    await user.click(screen.getByRole('button', { name: 'Eliminar' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Eliminar' }));

    await waitFor(() => expect(sent('DELETE', '/suppliers/sup-1')).toBe(true));
  });

  it('activa o desactiva un proveedor', async () => {
    const user = userEvent.setup();
    renderRoute('/staff/proveedores', 'staff');
    await screen.findByText('Distribuidora Can');

    await user.click(screen.getByRole('button', { name: /Desactivar|Activar/ }));

    await waitFor(() => expect(sent('PATCH', '/suppliers/sup-1') || sent('PUT', '/suppliers/sup-1')).toBe(true));
  });

  it('filtra por nombre y muestra el vacío si no hay coincidencias', async () => {
    const user = userEvent.setup();
    renderRoute('/staff/proveedores', 'staff');
    await screen.findByText('Distribuidora Can');

    await user.type(screen.getByLabelText('Buscar'), 'zzz-no-existe');

    await waitFor(() => expect(screen.queryByText('Distribuidora Can')).not.toBeInTheDocument());
  });
});

describe('Staff · Pedidos a proveedor', () => {
  it('marca un pedido como recibido', async () => {
    const user = userEvent.setup();
    renderRoute('/staff/pedidos-proveedor', 'staff');

    await user.click(await screen.findByRole('button', { name: /Marcar como recibido/ }));

    await waitFor(() => expect(sent('PUT', '/supplier-orders/so-1')).toBe(true));
  });

  it('crea un pedido con un producto', async () => {
    const user = userEvent.setup();
    renderRoute('/staff/pedidos-proveedor', 'staff');
    await screen.findByRole('button', { name: /Marcar como recibido/ });

    // El formulario está primero; el segundo "Proveedor" es el filtro de la tabla
    await user.selectOptions(screen.getAllByLabelText('Proveedor')[0], 'sup-1');
    await user.click(screen.getByRole('button', { name: /Agregar producto/ }));
    const productos = screen.getAllByLabelText('Producto');
    await user.selectOptions(productos[0], 'prod-1');
    await user.type(screen.getAllByLabelText('Cant.')[0], '5');
    await user.type(screen.getAllByLabelText('Costo unit.')[0], '10000');
    await user.click(screen.getAllByRole('button', { name: 'Quitar producto' }).at(-1)!);
    await user.click(screen.getByRole('button', { name: 'Crear pedido' }));

    await waitFor(() => expect(sent('POST', '/supplier-orders')).toBe(true));
  });
});

describe('Staff · Tarifario', () => {
  it('muestra el tarifario y guarda los cambios', async () => {
    const user = userEvent.setup();
    renderRoute('/staff/tarifario', 'staff');
    const guardar = await screen.findAllByRole('button', { name: /Guardar/ });
    for (const boton of guardar) await user.click(boton);

    await waitFor(() => expect(sent('PUT', '/pricing/size-tiers') && sent('PUT', '/services/svc-1/modifiers')).toBe(true));
  });
});
