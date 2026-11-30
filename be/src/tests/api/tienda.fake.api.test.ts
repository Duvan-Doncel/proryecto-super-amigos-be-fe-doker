/**
 * Archivo: tests/api/tienda.fake.api.test.ts
 * Responsable: Yesid Valencia
 * Descripción: Pruebas de API de productos, pedidos, ventas de mostrador, reporte de ventas,
 *   proveedores y pedidos a proveedor, con la BD falsa en memoria (sin PostgreSQL).
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';

vi.mock('../../db/index.js', async () => ({ db: (await import('./helpers/fakeDb.js')).db }));

import app from '../../app.js';
import { store } from './helpers/fakeDb.js';
import { seed, ids, asClient, asStaff, inDays } from './helpers/seed.js';

const API = '/api/v1';
const stock = () => store.product.find((p) => p.id === ids.product)?.stock;

beforeEach(() => seed());

describe('Productos', () => {
  it('lista el catálogo público con paginación y búsqueda', async () => {
    const res = await request(app).get(`${API}/products`).query({ page: 1, limit: 10, search: 'sham', category: 'Higiene' });
    expect(res.status).toBe(200);
    expect(res.body.meta.total).toBe(1);
  });

  it('el staff filtra por stock bajo', async () => {
    const res = await request(app).get(`${API}/products/staff`).set(asStaff).query({ lowStock: 'true' });
    expect(res.status).toBe(200);
  });

  it('el staff crea, edita y elimina un producto', async () => {
    const creado = await request(app).post(`${API}/products`).set(asStaff).send({ name: 'Correa', price: 18000, stock: 4 });
    expect(creado.status).toBe(201);
    const id = creado.body.data.id;

    const editado = await request(app).put(`${API}/products/${id}`).set(asStaff).send({ price: 20000, active: false });
    expect(editado.status).toBe(200);

    const borrado = await request(app).delete(`${API}/products/${id}`).set(asStaff);
    expect([200, 204]).toContain(borrado.status);
  });

  it('un producto con ventas se desactiva en vez de borrarse', async () => {
    const res = await request(app).delete(`${API}/products/${ids.product}`).set(asStaff);
    expect([200, 204]).toContain(res.status);
    expect(store.product.find((p) => p.id === ids.product)).toBeDefined();
  });

  it('no encuentra un producto que no existe', async () => {
    const res = await request(app).put(`${API}/products/${ids.pet}`).set(asStaff).send({ price: 1000 });
    expect(res.status).toBe(404);
  });
});

describe('Pedidos de la tienda', () => {
  it('el cliente hace un pedido y se descuenta el stock', async () => {
    const res = await request(app).post(`${API}/orders`).set(asClient).send({ items: [{ productId: ids.product, quantity: 3 }] });
    expect(res.status).toBe(201);
    expect(stock()).toBe(7);

    const mios = await request(app).get(`${API}/orders/me`).set(asClient);
    expect(mios.body.data).toHaveLength(2);
  });

  it('no deja pedir más unidades de las que hay', async () => {
    const res = await request(app).post(`${API}/orders`).set(asClient).send({ items: [{ productId: ids.product, quantity: 50 }] });
    expect(res.status).toBeGreaterThanOrEqual(400);
  });

  it('el staff ve los pendientes y marca uno como entregado', async () => {
    const pendientes = await request(app).get(`${API}/staff/orders`).set(asStaff);
    expect(pendientes.status).toBe(200);

    const res = await request(app).put(`${API}/staff/orders/${ids.order}`).set(asStaff).send({ status: 'completed' });
    expect(res.status).toBe(200);
  });

  it('al cancelar un pedido se devuelve el stock', async () => {
    const res = await request(app).put(`${API}/staff/orders/${ids.order}`).set(asStaff).send({ status: 'cancelled' });
    expect(res.status).toBe(200);
    expect(stock()).toBe(12);
  });
});

describe('Ventas de mostrador y reporte', () => {
  it('registra una venta a un comprador ocasional', async () => {
    const res = await request(app).post(`${API}/sales`).set(asStaff)
      .send({ clientName: 'Cliente de mostrador', items: [{ productId: ids.product, quantity: 2 }] });
    expect(res.status).toBe(201);
    expect(stock()).toBe(8);
  });

  it('registra una venta a un cliente con cuenta', async () => {
    const res = await request(app).post(`${API}/sales`).set(asStaff)
      .send({ clientId: ids.client, items: [{ productId: ids.product, quantity: 1 }] });
    expect(res.status).toBe(201);
  });

  it('no acepta clientId y clientName a la vez', async () => {
    const res = await request(app).post(`${API}/sales`).set(asStaff)
      .send({ clientId: ids.client, clientName: 'Otro', items: [{ productId: ids.product, quantity: 1 }] });
    expect(res.status).toBe(422);
  });

  it('genera el reporte de ventas del periodo', async () => {
    await request(app).post(`${API}/sales`).set(asStaff).send({ clientName: 'Mostrador', items: [{ productId: ids.product, quantity: 2 }] });
    const res = await request(app).get(`${API}/staff/sales-report`).set(asStaff).query({ from: inDays(-5), to: inDays(1) });
    expect(res.status).toBe(200);
  });
});

describe('Proveedores y pedidos a proveedor', () => {
  it('el staff crea, edita y elimina un proveedor', async () => {
    const creado = await request(app).post(`${API}/suppliers`).set(asStaff).send({ name: 'Mascotas SAS', email: 'hola@mascotas.test' });
    expect(creado.status).toBe(201);
    const id = creado.body.data.id;

    const lista = await request(app).get(`${API}/suppliers`).set(asStaff);
    expect(lista.body.data).toHaveLength(2);

    const editado = await request(app).put(`${API}/suppliers/${id}`).set(asStaff).send({ phone: '3001234567', active: false });
    expect(editado.status).toBe(200);

    const borrado = await request(app).delete(`${API}/suppliers/${id}`).set(asStaff);
    expect([200, 204]).toContain(borrado.status);
  });

  it('un proveedor con pedidos se desactiva en vez de borrarse', async () => {
    const res = await request(app).delete(`${API}/suppliers/${ids.supplier}`).set(asStaff);
    expect([200, 204]).toContain(res.status);
  });

  it('crea un pedido a proveedor y al recibirlo suma el stock', async () => {
    const creado = await request(app).post(`${API}/supplier-orders`).set(asStaff)
      .send({ supplierId: ids.supplier, expectedDate: inDays(5), items: [{ productId: ids.product, quantity: 6, unitCost: 11000 }] });
    expect(creado.status).toBe(201);

    const lista = await request(app).get(`${API}/supplier-orders`).set(asStaff);
    expect(lista.body.data).toHaveLength(2);

    const recibido = await request(app).put(`${API}/supplier-orders/${ids.supplierOrder}`).set(asStaff)
      .send({ status: 'received', receivedDate: inDays(0) });
    expect(recibido.status).toBe(200);
    expect(stock()).toBe(15);
  });

  it('no deja recibir dos veces el mismo pedido', async () => {
    await request(app).put(`${API}/supplier-orders/${ids.supplierOrder}`).set(asStaff).send({ status: 'received' });
    const res = await request(app).put(`${API}/supplier-orders/${ids.supplierOrder}`).set(asStaff).send({ status: 'received' });
    expect(res.status).toBeGreaterThanOrEqual(400);
  });
});
