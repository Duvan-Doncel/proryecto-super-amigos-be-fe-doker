/**
 * Archivo: tests/pets.ramas.db.test.ts
 * Descripción: Semana 8 · capa BD (Álvaro): ramas sin cubrir de pets.service.ts que salieron
 *   en el reporte de cobertura del job "integracion" (líneas 54, 97 y 120).
 * ¿Para qué? Probar contra PostgreSQL real lo que el staff hace con las mascotas y que nadie
 *   había probado: registrar a nombre de alguien que no es cliente, forzar la talla y
 *   reemplazar las condiciones de piel (que en la BD es borrar las filas hijas y crear otras).
 * ¿Impacto? Corre en el proyecto "integracion" (setup.ts limpia la BD antes de cada test),
 *   así que cada test crea sus propios usuarios y mascotas.
 */

import { describe, it, expect } from 'vitest';
import request from 'supertest';
import app from '../app.js';
import { db } from '../db/index.js';
import { generateAccessToken } from '../utils/security.js';

// ¿Qué? Crea un usuario con el rol pedido y devuelve su token.
// ¿Para qué? Sin login por HTTP: el token se firma igual que en el API y el test no depende
//   del límite de intentos de login.
async function createUser(email: string, role: 'client' | 'staff') {
  const user = await db.user.create({
    data: {
      email,
      hashedPassword: 'no-se-usa-en-este-test',
      firstName: role === 'staff' ? 'Staff' : 'Cliente',
      lastName: 'Prueba',
      role,
      isEmailVerified: true,
    },
  });
  return { user, token: generateAccessToken(user.id, user.email, role) };
}

describe('Mascotas desde el staff contra la BD real (semana 8, capa BD)', () => {
  it('POST /pets con el id de un usuario STAFF como dueño responde 404 y no guarda nada', async () => {
    // Arrange: el "dueño" existe en la tabla users, pero no es cliente
    const staff = await createUser('staff.s8@superamigos.test', 'staff');
    const otroStaff = await createUser('otro.staff.s8@superamigos.test', 'staff');

    // Act
    const res = await request(app)
      .post('/api/v1/pets')
      .set('Authorization', `Bearer ${staff.token}`)
      .send({ clientId: otroStaff.user.id, name: 'Rocky', species: 'canina' });

    // Assert: rama `client.role !== 'client'` (línea 54)
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
    expect(await db.pet.count()).toBe(0);
  });

  it('PUT /pets/:id con una talla explícita la guarda aunque el peso diga otra cosa', async () => {
    // Arrange: 40 kg en un perro sería "grande" según los tramos de la BD
    const staff = await createUser('staff2.s8@superamigos.test', 'staff');
    const { user } = await createUser('duena.s8@superamigos.test', 'client');
    const pet = await db.pet.create({
      data: { clientId: user.id, name: 'Bruno', species: 'canina', weight: 8, size: 'pequeno' },
    });

    // Act: el staff corrige el peso y fija la talla a mano
    const res = await request(app)
      .put(`/api/v1/pets/${pet.id}`)
      .set('Authorization', `Bearer ${staff.token}`)
      .send({ weight: 40, size: 'mediano' });

    // Assert: rama `data.size !== undefined` (línea 97): gana la talla enviada, no la calculada
    expect(res.status).toBe(200);
    const row = await db.pet.findUnique({ where: { id: pet.id } });
    expect(Number(row!.weight)).toBe(40);
    expect(row!.size).toBe('mediano');
  });

  it('PUT /pets/:id con skinConditions REEMPLAZA la lista: borra las filas viejas en la BD', async () => {
    // Arrange: la mascota llega con pulgas y nudos
    const staff = await createUser('staff3.s8@superamigos.test', 'staff');
    const { user } = await createUser('duena2.s8@superamigos.test', 'client');
    const pet = await db.pet.create({
      data: {
        clientId: user.id,
        name: 'Nala',
        species: 'felina',
        skinConditions: { create: [{ type: 'pulgas' }, { type: 'nudos' }] },
      },
    });

    // Act: después del baño solo queda la alergia
    const res = await request(app)
      .put(`/api/v1/pets/${pet.id}`)
      .set('Authorization', `Bearer ${staff.token}`)
      .send({ skinConditions: [{ type: 'alergia', note: 'champú sin perfume' }] });

    // Assert: rama de la línea 120 (deleteMany + create). Se mira la tabla hija, no solo la respuesta
    expect(res.status).toBe(200);
    const rows = await db.petSkinCondition.findMany({ where: { petId: pet.id } });
    expect(rows.map((r) => r.type)).toEqual(['alergia']);
    expect(rows[0].note).toBe('champú sin perfume');
  });
});
