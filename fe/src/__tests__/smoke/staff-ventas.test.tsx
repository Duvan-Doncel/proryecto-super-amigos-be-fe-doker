/**
 * Archivo: __tests__/smoke/staff-ventas.test.tsx
 * Responsable: Juan Rodríguez
 * Descripción: Pruebas de las páginas de ventas del staff: productos, venta de mostrador,
 *   pedidos de clientes y reporte de ventas. El backend está simulado (fixtures.ts).
 */

import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderRoute, sent } from './renderRoute';

describe('Staff · Productos', () => {
  it('crea un producto nuevo', async () => {
    const user = userEvent.setup();
    renderRoute('/staff/productos', 'staff');
    await screen.findByText('Shampoo');

    await user.click(screen.getByRole('button', { name: /Nuevo producto/ }));
    await user.type(screen.getByLabelText(/Nombre del producto/), 'Correa roja');
    await user.type(screen.getByLabelText(/Precio \(COP\)/), '18000');
    await user.type(screen.getByLabelText(/Stock inicial/), '4');
    await user.click(screen.getByRole('button', { name: 'Crear producto' }));

    await waitFor(() => expect(sent('POST', '/products')).toBe(true));
  });

  it('desactiva un producto', async () => {
    const user = userEvent.setup();
    renderRoute('/staff/productos', 'staff');
    await screen.findByText('Shampoo');

    await user.click(screen.getByRole('button', { name: 'Desactivar' }));

    await waitFor(() => expect(sent('PUT', '/products/prod-1')).toBe(true));
  });

  it('elimina un producto después de confirmar', async () => {
    const user = userEvent.setup();
    renderRoute('/staff/productos', 'staff');
    await screen.findByText('Shampoo');

    await user.click(screen.getByRole('button', { name: 'Eliminar' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Eliminar' }));

    await waitFor(() => expect(sent('DELETE', '/products/prod-1')).toBe(true));
  });

  it('busca por nombre y vuelve a pedir la lista', async () => {
    const user = userEvent.setup();
    renderRoute('/staff/productos', 'staff');
    await screen.findByText('Shampoo');

    await user.type(screen.getByLabelText('Buscar por nombre'), 'Correa');

    await waitFor(() => expect(sent('GET', '/products/staff')).toBe(true));
  });
});

describe('Staff · Venta de mostrador', () => {
  it('registra una venta a un comprador ocasional', async () => {
    const user = userEvent.setup();
    renderRoute('/staff/ventas', 'staff');
    await screen.findByText('Shampoo');

    await user.type(screen.getByLabelText(/comprador ocasional/), 'Cliente de mostrador');
    await user.click(screen.getByRole('button', { name: '+' }));
    await user.click(screen.getByRole('button', { name: '+' }));
    await user.click(screen.getByRole('button', { name: '−' }));
    await user.click(screen.getByRole('button', { name: 'Registrar venta' }));

    await waitFor(() => expect(sent('POST', '/sales')).toBe(true));
  });

  it('busca un cliente con cuenta y lo selecciona', async () => {
    const user = userEvent.setup();
    renderRoute('/staff/ventas', 'staff');
    await screen.findByText('Shampoo');

    await user.type(screen.getByLabelText(/Buscar cliente con cuenta/), 'Ana');
    await user.click(screen.getByRole('button', { name: 'Buscar' }));
    await user.click(await screen.findByRole('button', { name: /Ana Gómez/ }));

    expect(await screen.findByRole('button', { name: 'Quitar' })).toBeInTheDocument();
  });
});

describe('Staff · Pedidos de clientes', () => {
  it('marca un pedido como pagado y entregado', async () => {
    const user = userEvent.setup();
    renderRoute('/staff/pedidos', 'staff');

    await user.click(await screen.findByRole('button', { name: /Marcar pagado/ }));

    await waitFor(() => expect(sent('PUT', '/staff/orders/ord-1')).toBe(true));
  });

  it('cancela un pedido después de confirmar', async () => {
    const user = userEvent.setup();
    renderRoute('/staff/pedidos', 'staff');

    await user.click(await screen.findByRole('button', { name: 'Cancelar' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Cancelar pedido' }));

    await waitFor(() => expect(sent('PUT', '/staff/orders/ord-1')).toBe(true));
  });
});

describe('Staff · Reporte de ventas', () => {
  it('consulta el reporte y muestra los productos vendidos', async () => {
    const user = userEvent.setup();
    renderRoute('/staff/reporte-ventas', 'staff');

    await user.click(await screen.findByRole('button', { name: 'Consultar' }));

    expect((await screen.findAllByText('Shampoo')).length).toBeGreaterThan(0);
    expect(sent('GET', '/staff/sales-report')).toBe(true);
  });
});
