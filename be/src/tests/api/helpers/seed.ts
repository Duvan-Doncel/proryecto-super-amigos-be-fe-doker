/**
 * Archivo: tests/api/helpers/seed.ts
 * Descripción: Datos de ejemplo que se cargan en la BD falsa antes de cada prueba de API.
 * ¿Para qué? Que cada prueba tenga clientes, mascotas, servicios, productos y pedidos listos,
 *   y tokens para llamar a los endpoints como cliente o como staff.
 */

import bcrypt from 'bcryptjs';
import { insert, resetDb } from './fakeDb.js';
import { generateAccessToken } from '../../../utils/security.js';

export const PASSWORD = 'Clave1234';
// ¿Qué? Hash con pocas rondas: bcrypt.compare funciona igual y la prueba es rápida.
const HASH = bcrypt.hashSync(PASSWORD, 4);

export const ids = {
  client: '11111111-1111-4111-8111-111111111111',
  staff: '33333333-3333-4333-8333-333333333333',
  pet: '22222222-2222-4222-8222-222222222222',
  service: '44444444-4444-4444-8444-444444444444',
  product: '55555555-5555-4555-8555-555555555555',
  supplier: '66666666-6666-4666-8666-666666666666',
  supplierOrder: '77777777-7777-4777-8777-777777777777',
  order: '88888888-8888-4888-8888-888888888888',
  appointment: '99999999-9999-4999-8999-999999999999',
  symptom: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
};

export const clientToken = generateAccessToken(ids.client, 'cliente@superamigos.test', 'client');
export const staffToken = generateAccessToken(ids.staff, 'staff@superamigos.test', 'staff');
export const asClient = { Authorization: `Bearer ${clientToken}` };
export const asStaff = { Authorization: `Bearer ${staffToken}` };

const SIZES = ['pequeno', 'mediano', 'grande', 'gigante'] as const;
const SKINS = ['pulgas', 'garrapatas', 'piel_irritada', 'alergia', 'piel_sensible', 'nudos', 'hongos', 'sarna', 'heridas', 'infeccion'] as const;
const BEHAVIORS = ['tranquilo', 'nervioso', 'agresivo'] as const;

// ¿Qué? Fecha (YYYY-MM-DD) dentro de N días, para citas futuras.
export function inDays(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}

export function seed() {
  resetDb();
  insert('user', {
    id: ids.client, documentId: '1000000001', firstName: 'Ana', lastName: 'Gómez', phone: '3001112233',
    email: 'cliente@superamigos.test', hashedPassword: HASH, role: 'client', isEmailVerified: true,
  });
  insert('user', {
    id: ids.staff, firstName: 'Santi', lastName: 'Doncel', email: 'staff@superamigos.test',
    hashedPassword: HASH, role: 'staff', isEmailVerified: true,
  });
  insert('pet', {
    id: ids.pet, clientId: ids.client, name: 'Luna', species: 'canina', breed: 'Poodle', age: 3,
    weight: 8, size: 'pequeno', coatType: 'largo', behavior: 'nervioso',
  });
  insert('petSkinCondition', { petId: ids.pet, type: 'pulgas', note: null });
  insert('service', { id: ids.service, name: 'Baño completo', price: 50000, durationMinutes: 60 });
  insert('serviceSizeModifier', { serviceId: ids.service, species: 'canina', size: 'pequeno', amount: 0 });
  insert('serviceCoatModifier', { serviceId: ids.service, species: 'canina', coatType: 'largo', amount: 5000 });
  for (const species of ['canina', 'felina']) {
    SIZES.forEach((size, i) => insert('sizeTier', { species, size, label: size, maxWeight: i === 3 ? null : (i + 1) * 10 }));
  }
  SKINS.forEach((type) => insert('skinConditionRule', { type, label: type, amount: 10000, blocksBooking: type === 'sarna' }));
  BEHAVIORS.forEach((behavior) => insert('behaviorRule', { behavior, label: behavior, amount: 8000, blocksBooking: false }));
  insert('product', { id: ids.product, name: 'Shampoo', price: 25000, stock: 10, category: 'Higiene', createdById: ids.staff });
  insert('supplier', { id: ids.supplier, name: 'Distribuidora Can', email: 'ventas@can.test' });
  insert('supplierOrder', { id: ids.supplierOrder, supplierId: ids.supplier, status: 'ordered' });
  insert('supplierOrderItem', { supplierOrderId: ids.supplierOrder, productId: ids.product, quantity: 5, unitCost: 12000 });
  insert('order', { id: ids.order, clientId: ids.client, status: 'pending', paymentStatus: 'unpaid', total: 50000 });
  insert('orderItem', { orderId: ids.order, productId: ids.product, quantity: 2, unitPrice: 25000 });
  insert('appointment', {
    id: ids.appointment, clientId: ids.client, petId: ids.pet, serviceId: ids.service,
    date: new Date(`${inDays(3)}T00:00:00.000Z`), time: '10:00', status: 'pending', totalPrice: 63000,
  });
  insert('symptomReport', { id: ids.symptom, clientId: ids.client, petId: ids.pet, symptom: 'Picazón', daysWithSymptom: 4 });
}
