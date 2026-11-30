/**
 * Archivo: tests/api/atencion.fake.api.test.ts
 * Responsable: Santiago Doncel
 * Descripción: Pruebas de API de citas, agenda, reportes de síntomas y gestión de clientes
 *   del staff, con la BD falsa en memoria (corren en el job "backend", sin PostgreSQL).
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';

vi.mock('../../db/index.js', async () => ({ db: (await import('./helpers/fakeDb.js')).db }));
// ¿Qué? Crear una cuenta envía un correo de verificación; aquí no hay servidor SMTP.
vi.mock('../../utils/email.js', async (original) => {
  const real = await original<Record<string, unknown>>();
  return Object.fromEntries(Object.keys(real).map((k) => [k, typeof real[k] === 'function' ? vi.fn(async () => undefined) : real[k]]));
});

import app from '../../app.js';
import { store } from './helpers/fakeDb.js';
import { seed, ids, asClient, asStaff, inDays } from './helpers/seed.js';

const API = '/api/v1';

// ¿Qué? Próximo día hábil (lunes a sábado) a partir de dentro de 5 días.
function nextWorkday(): string {
  for (let n = 5; ; n++) {
    const d = inDays(n);
    if (new Date(`${d}T12:00:00`).getDay() !== 0) return d;
  }
}

beforeEach(() => seed());

describe('Citas del cliente', () => {
  it('agenda una cita y la ve en su lista', async () => {
    const cita = await request(app).post(`${API}/appointments`).set(asClient)
      .send({ petId: ids.pet, serviceId: ids.service, date: nextWorkday(), time: '11:00', notes: 'Es nerviosa' });
    expect(cita.status).toBe(201);

    const mias = await request(app).get(`${API}/appointments/me`).set(asClient);
    expect(mias.status).toBe(200);
    expect(mias.body.data.length).toBe(2);
  });

  it('rechaza una cita fuera del horario', async () => {
    const res = await request(app).post(`${API}/appointments`).set(asClient)
      .send({ petId: ids.pet, serviceId: ids.service, date: nextWorkday(), time: '23:00' });
    expect(res.status).toBeGreaterThanOrEqual(400);
  });

  it('rechaza una cita en una fecha pasada', async () => {
    const res = await request(app).post(`${API}/appointments`).set(asClient)
      .send({ petId: ids.pet, serviceId: ids.service, date: '2020-01-10', time: '10:00' });
    expect(res.status).toBeGreaterThanOrEqual(400);
  });

  it('no deja agendar con una mascota de otra persona', async () => {
    const res = await request(app).post(`${API}/appointments`).set(asClient)
      .send({ petId: ids.product, serviceId: ids.service, date: nextWorkday(), time: '10:00' });
    expect(res.status).toBe(404);
  });

  it('consulta los cupos ocupados por día', async () => {
    const res = await request(app).get(`${API}/appointments/availability`).set(asClient)
      .query({ from: inDays(1), to: inDays(10) });
    expect(res.status).toBe(200);
    expect(res.body.data.days.length).toBeGreaterThan(0);
  });

  it('rechaza un rango de fechas al revés', async () => {
    const res = await request(app).get(`${API}/appointments/availability`).set(asClient)
      .query({ from: inDays(10), to: inDays(1) });
    expect(res.status).toBe(422);
  });
});

describe('Agenda del staff', () => {
  it('muestra las citas del día pedido', async () => {
    const res = await request(app).get(`${API}/staff/agenda`).set(asStaff).query({ date: inDays(3) });
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
  });

  it('rechaza una fecha con formato inválido', async () => {
    const res = await request(app).get(`${API}/staff/agenda`).set(asStaff).query({ date: '10/12/2026' });
    expect(res.status).toBeGreaterThanOrEqual(400);
  });

  it('confirma, completa y no deja reabrir una cita', async () => {
    const confirmada = await request(app).put(`${API}/appointments/${ids.appointment}`).set(asStaff).send({ status: 'confirmed' });
    expect(confirmada.status).toBe(200);

    const completada = await request(app).put(`${API}/appointments/${ids.appointment}`).set(asStaff).send({ status: 'completed' });
    expect(completada.status).toBe(200);

    const otraVez = await request(app).put(`${API}/appointments/${ids.appointment}`).set(asStaff).send({ status: 'cancelled' });
    expect(otraVez.status).toBeGreaterThanOrEqual(400);
  });
});

describe('Reportes de síntomas', () => {
  it('el cliente reporta un síntoma y lo ve en su lista', async () => {
    const res = await request(app).post(`${API}/symptom-reports`).set(asClient)
      .send({ petId: ids.pet, symptom: 'Se rasca las orejas', daysWithSymptom: 2 });
    expect(res.status).toBe(201);

    const mios = await request(app).get(`${API}/symptom-reports/me`).set(asClient);
    expect(mios.body.data).toHaveLength(2);
  });

  it('el staff ve los pendientes y envía una recomendación', async () => {
    const pendientes = await request(app).get(`${API}/staff/symptom-reports`).set(asStaff);
    expect(pendientes.status).toBe(200);
    expect(pendientes.body.data).toHaveLength(1);

    const revisado = await request(app).put(`${API}/staff/symptom-reports/${ids.symptom}`).set(asStaff)
      .send({ recommendation: 'Llevar al veterinario' });
    expect(revisado.status).toBe(200);
    expect(revisado.body.data.status).toBe('reviewed');
  });

  it('no deja revisar un reporte que no existe', async () => {
    const res = await request(app).put(`${API}/staff/symptom-reports/${ids.product}`).set(asStaff)
      .send({ recommendation: 'X' });
    expect(res.status).toBe(404);
  });
});

describe('Clientes y cuentas (staff)', () => {
  it('lista y busca clientes con su número de mascotas', async () => {
    const res = await request(app).get(`${API}/staff/clients`).set(asStaff).query({ q: 'Ana', status: 'all', page: 1, limit: 10 });
    expect(res.status).toBe(200);
    expect(res.body.data[0].petCount).toBe(1);
  });

  it('da de baja a un cliente (cancela sus citas) y luego lo reactiva', async () => {
    const baja = await request(app).post(`${API}/staff/clients/${ids.client}/deactivate`).set(asStaff)
      .send({ reason: 'Se mudó de ciudad' });
    expect(baja.status).toBe(200);
    expect(store.user.find((u) => u.id === ids.client)?.deactivatedAt).not.toBeNull();

    const alta = await request(app).post(`${API}/staff/clients/${ids.client}/reactivate`).set(asStaff);
    expect(alta.status).toBe(200);
  });

  it('crea una cuenta de staff y rechaza un correo repetido', async () => {
    const nueva = { firstName: 'Laura', lastName: 'Pérez', email: 'laura@superamigos.test', password: 'Clave1234' };
    const res = await request(app).post(`${API}/staff`).set(asStaff).send(nueva);
    expect(res.status).toBe(201);

    const repetida = await request(app).post(`${API}/staff`).set(asStaff).send(nueva);
    expect(repetida.status).toBe(409);
  });
});
