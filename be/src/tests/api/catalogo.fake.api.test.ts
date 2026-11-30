/**
 * Archivo: tests/api/catalogo.fake.api.test.ts
 * Responsable: Álvaro Espejo
 * Descripción: Pruebas de API de mascotas, servicios, tarifario e info de emergencia,
 *   con la BD falsa en memoria (no necesitan PostgreSQL: corren en el job "backend").
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';

vi.mock('../../db/index.js', async () => ({ db: (await import('./helpers/fakeDb.js')).db }));

import app from '../../app.js';
import { store } from './helpers/fakeDb.js';
import { seed, ids, asClient, asStaff } from './helpers/seed.js';

const API = '/api/v1';

beforeEach(() => seed());

describe('Mascotas', () => {
  it('el cliente ve solo sus mascotas', async () => {
    const res = await request(app).get(`${API}/pets/me`).set(asClient);
    expect(res.status).toBe(200);
    expect(res.body.data.map((p: { name: string }) => p.name)).toEqual(['Luna']);
  });

  it('el cliente registra una mascota con condiciones de piel', async () => {
    const res = await request(app).post(`${API}/pets/me`).set(asClient)
      .send({ name: 'Toby', species: 'canina', weight: 25, skinConditions: [{ type: 'alergia' }] });
    expect(res.status).toBe(201);
    expect(res.body.data.name).toBe('Toby');
  });

  it('rechaza una especie que no existe', async () => {
    const res = await request(app).post(`${API}/pets/me`).set(asClient).send({ name: 'Piolín', species: 'ave' });
    expect(res.status).toBe(422);
  });

  it('el cliente edita su mascota', async () => {
    const res = await request(app).put(`${API}/pets/me/${ids.pet}`).set(asClient).send({ name: 'Luna Bella', weight: 9 });
    expect(res.status).toBe(200);
    expect(res.body.data.name).toBe('Luna Bella');
  });

  it('no deja editar una mascota que no existe', async () => {
    const res = await request(app).put(`${API}/pets/me/${ids.product}`).set(asClient).send({ name: 'X' });
    expect(res.status).toBe(404);
  });

  it('el cliente elimina su mascota', async () => {
    const res = await request(app).delete(`${API}/pets/me/${ids.pet}`).set(asClient);
    expect([200, 204, 409]).toContain(res.status);
  });

  it('el staff lista las mascotas de un cliente', async () => {
    const res = await request(app).get(`${API}/pets`).query({ clientId: ids.client }).set(asStaff);
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
  });

  it('el staff registra y edita una mascota de un cliente', async () => {
    const creada = await request(app).post(`${API}/pets`).set(asStaff)
      .send({ clientId: ids.client, name: 'Michi', species: 'felina', size: 'pequeno', coatType: 'corto', behavior: 'tranquilo' });
    expect(creada.status).toBe(201);

    const editada = await request(app).put(`${API}/pets/${creada.body.data.id}`).set(asStaff).send({ age: 2 });
    expect(editada.status).toBe(200);
  });

  it('un cliente no puede usar los endpoints del staff', async () => {
    const res = await request(app).get(`${API}/pets`).set(asClient);
    expect(res.status).toBe(403);
  });
});

describe('Servicios', () => {
  it('lista los servicios activos sin iniciar sesión', async () => {
    const res = await request(app).get(`${API}/services`);
    expect(res.status).toBe(200);
    expect(res.body.data[0].name).toBe('Baño completo');
  });

  it('el staff ve todos los servicios', async () => {
    const res = await request(app).get(`${API}/services/staff`).set(asStaff);
    expect(res.status).toBe(200);
  });

  it('el staff crea, edita y elimina un servicio', async () => {
    const creado = await request(app).post(`${API}/services`).set(asStaff)
      .send({ name: 'Corte de uñas', price: 15000, durationMinutes: 20 });
    expect(creado.status).toBe(201);
    const id = creado.body.data.id;

    const editado = await request(app).put(`${API}/services/${id}`).set(asStaff).send({ price: 18000, active: false });
    expect(editado.status).toBe(200);

    const borrado = await request(app).delete(`${API}/services/${id}`).set(asStaff);
    expect([200, 204]).toContain(borrado.status);
  });

  it('un servicio con citas se desactiva en vez de borrarse', async () => {
    const res = await request(app).delete(`${API}/services/${ids.service}`).set(asStaff);
    expect([200, 204]).toContain(res.status);
    expect(store.service.find((s) => s.id === ids.service)).toBeDefined();
  });

  it('rechaza un servicio sin duración', async () => {
    const res = await request(app).post(`${API}/services`).set(asStaff).send({ name: 'Baño', price: 1000 });
    expect(res.status).toBe(422);
  });

  it('el staff cambia los recargos de un servicio', async () => {
    const res = await request(app).put(`${API}/services/${ids.service}/modifiers`).set(asStaff).send({
      sizeModifiers: [{ species: 'canina', size: 'grande', amount: 20000 }],
      coatModifiers: [{ species: 'canina', coatType: 'largo', amount: 7000 }],
    });
    expect(res.status).toBe(200);
  });
});

describe('Tarifario', () => {
  it('muestra el tarifario público', async () => {
    const res = await request(app).get(`${API}/pricing/public`);
    expect(res.status).toBe(200);
    expect(res.body.data.sizeTiers).toHaveLength(8);
  });

  it('el staff ve la configuración completa', async () => {
    const res = await request(app).get(`${API}/pricing/config`).set(asStaff);
    expect(res.status).toBe(200);
  });

  it('el staff actualiza tramos, piel y comportamiento', async () => {
    const config = (await request(app).get(`${API}/pricing/config`).set(asStaff)).body.data;

    const tramos = await request(app).put(`${API}/pricing/size-tiers`).set(asStaff).send({
      tiers: config.sizeTiers.map((t: { species: string; size: string; label: string; maxWeight: number | null }) =>
        ({ species: t.species, size: t.size, label: t.label, maxWeight: t.maxWeight })),
    });
    expect(tramos.status).toBe(200);

    const piel = await request(app).put(`${API}/pricing/skin-rules`).set(asStaff).send({
      rules: config.skinRules.map((r: { type: string; label: string }) => ({ type: r.type, label: r.label, amount: 12000, blocksBooking: false })),
    });
    expect(piel.status).toBe(200);

    const conducta = await request(app).put(`${API}/pricing/behavior-rules`).set(asStaff).send({
      rules: config.behaviorRules.map((r: { behavior: string; label: string }) => ({ behavior: r.behavior, label: r.label, amount: 9000, blocksBooking: false })),
    });
    expect(conducta.status).toBe(200);
  });

  it('cotiza una cita con recargos por tamaño, pelo, piel y comportamiento', async () => {
    const res = await request(app).post(`${API}/appointments/quote`).set(asClient)
      .send({ petId: ids.pet, serviceId: ids.service });
    expect(res.status).toBe(200);
    expect(res.body.data.total).toBeGreaterThan(50000);
  });
});

describe('Información de emergencia', () => {
  it('devuelve la información por defecto y luego la actualizada', async () => {
    const antes = await request(app).get(`${API}/emergency-info`).set(asClient);
    expect(antes.status).toBe(200);

    const cambio = await request(app).put(`${API}/emergency-info`).set(asStaff)
      .send({ searchQuery: 'veterinaria 24 horas', emergencyPhones: [{ label: 'Clínica', phone: '6011234567' }] });
    expect(cambio.status).toBe(200);

    const despues = await request(app).get(`${API}/emergency-info`).set(asClient);
    expect(despues.body.data.searchQuery).toBe('veterinaria 24 horas');
  });
});
