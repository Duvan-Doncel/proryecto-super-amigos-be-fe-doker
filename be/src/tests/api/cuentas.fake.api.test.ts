/**
 * Archivo: tests/api/cuentas.fake.api.test.ts
 * Responsable: Juan Rodríguez
 * Descripción: Pruebas de API de autenticación y perfil (registro, login, tokens,
 *   contraseñas, verificación de correo), con la BD falsa en memoria (sin PostgreSQL).
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';

vi.mock('../../db/index.js', async () => ({ db: (await import('./helpers/fakeDb.js')).db }));
// ¿Qué? El envío de correos se simula: en el job "backend" no hay servidor SMTP.
vi.mock('../../utils/email.js', async (original) => {
  const real = await original<Record<string, unknown>>();
  const fakes = Object.fromEntries(Object.keys(real).map((k) => [k, typeof real[k] === 'function' ? vi.fn(async () => undefined) : real[k]]));
  return fakes;
});

import app from '../../app.js';
import { store, insert } from './helpers/fakeDb.js';
import { seed, ids, asClient, PASSWORD } from './helpers/seed.js';

const API = '/api/v1';
const nuevo = {
  documentId: '1234567890', firstName: 'Pedro', lastName: 'Ruiz', phone: '3105556677',
  email: 'pedro@superamigos.test', password: 'Segura123',
};

beforeEach(() => seed());

describe('Registro y verificación de correo', () => {
  it('registra un cliente nuevo sin verificar', async () => {
    const res = await request(app).post(`${API}/auth/register`).send(nuevo);
    expect(res.status).toBe(201);
    expect(store.user.find((u) => u.email === nuevo.email)?.isEmailVerified).toBe(false);
  });

  it('no deja registrar un correo repetido', async () => {
    const res = await request(app).post(`${API}/auth/register`).send({ ...nuevo, email: 'cliente@superamigos.test' });
    expect(res.status).toBe(409);
  });

  it('rechaza una contraseña débil', async () => {
    const res = await request(app).post(`${API}/auth/register`).send({ ...nuevo, password: 'abc' });
    expect(res.status).toBe(422);
  });

  it('verifica el correo con un token válido y rechaza uno inventado', async () => {
    await request(app).post(`${API}/auth/register`).send(nuevo);
    const token = store.emailVerificationToken.at(-1)?.token as string;

    const ok = await request(app).post(`${API}/auth/verify-email`).send({ token });
    expect(ok.status).toBe(200);

    const malo = await request(app).post(`${API}/auth/verify-email`).send({ token: 'inventado' });
    expect(malo.status).toBeGreaterThanOrEqual(400);
  });
});

describe('Login y tokens', () => {
  it('inicia sesión y renueva el token', async () => {
    const login = await request(app).post(`${API}/auth/login`).send({ email: 'cliente@superamigos.test', password: PASSWORD });
    expect(login.status).toBe(200);

    const refresh = await request(app).post(`${API}/auth/refresh`).send({ refreshToken: login.body.data.refreshToken });
    expect(refresh.status).toBe(200);
    expect(refresh.body.data.accessToken).toBeDefined();
  });

  it('rechaza una contraseña incorrecta', async () => {
    const res = await request(app).post(`${API}/auth/login`).send({ email: 'cliente@superamigos.test', password: 'Mala1234' });
    expect(res.status).toBe(401);
  });

  it('no deja entrar a un correo sin verificar', async () => {
    await request(app).post(`${API}/auth/register`).send(nuevo);
    const res = await request(app).post(`${API}/auth/login`).send({ email: nuevo.email, password: nuevo.password });
    expect(res.status).toBeGreaterThanOrEqual(400);
  });

  it('no deja entrar a un cliente dado de baja', async () => {
    store.user.find((u) => u.id === ids.client)!.deactivatedAt = new Date();
    const res = await request(app).post(`${API}/auth/login`).send({ email: 'cliente@superamigos.test', password: PASSWORD });
    expect(res.status).toBeGreaterThanOrEqual(400);
  });

  it('rechaza un refresh token inválido', async () => {
    const res = await request(app).post(`${API}/auth/refresh`).send({ refreshToken: 'no-es-un-token' });
    expect(res.status).toBe(401);
  });
});

describe('Contraseñas', () => {
  it('cambia la contraseña con la actual correcta', async () => {
    const res = await request(app).post(`${API}/auth/change-password`).set(asClient)
      .send({ currentPassword: PASSWORD, newPassword: 'Nueva12345' });
    expect(res.status).toBe(200);
  });

  it('no cambia la contraseña si la actual es incorrecta', async () => {
    const res = await request(app).post(`${API}/auth/change-password`).set(asClient)
      .send({ currentPassword: 'Otra12345', newPassword: 'Nueva12345' });
    expect(res.status).toBeGreaterThanOrEqual(400);
  });

  it('pide el enlace de recuperación y restablece la contraseña', async () => {
    const pedido = await request(app).post(`${API}/auth/forgot-password`).send({ email: 'cliente@superamigos.test' });
    expect(pedido.status).toBe(200);
    const token = store.passwordResetToken.at(-1)?.token as string;

    const reset = await request(app).post(`${API}/auth/reset-password`).send({ token, newPassword: 'Nueva12345' });
    expect(reset.status).toBe(200);
  });

  it('responde igual aunque el correo no exista (no revela cuentas)', async () => {
    const res = await request(app).post(`${API}/auth/forgot-password`).send({ email: 'nadie@superamigos.test' });
    expect(res.status).toBe(200);
  });

  it('rechaza un token de recuperación vencido', async () => {
    insert('passwordResetToken', { userId: ids.client, token: 'vencido', expiresAt: new Date('2020-01-01') });
    const res = await request(app).post(`${API}/auth/reset-password`).send({ token: 'vencido', newPassword: 'Nueva12345' });
    expect(res.status).toBeGreaterThanOrEqual(400);
  });
});

describe('Perfil', () => {
  it('devuelve el perfil sin la contraseña', async () => {
    const res = await request(app).get(`${API}/users/me`).set(asClient);
    expect(res.status).toBe(200);
    expect(res.body.data.hashedPassword).toBeUndefined();
  });

  it('edita nombre y teléfono', async () => {
    const res = await request(app).put(`${API}/users/me`).set(asClient).send({ firstName: 'Ana María', phone: '3009998877' });
    expect(res.status).toBe(200);
    expect(res.body.data.firstName).toBe('Ana María');
  });

  it('rechaza un nombre con números', async () => {
    const res = await request(app).put(`${API}/users/me`).set(asClient).send({ firstName: 'Ana123' });
    expect(res.status).toBe(422);
  });

  it('pide token para ver el perfil', async () => {
    const res = await request(app).get(`${API}/users/me`);
    expect(res.status).toBe(401);
  });
});
