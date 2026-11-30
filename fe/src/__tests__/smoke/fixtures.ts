/**
 * Archivo: __tests__/smoke/fixtures.ts
 * Descripción: Respuestas falsas del backend para las pruebas de humo de las páginas.
 * ¿Para qué? Renderizar cada página con datos realistas sin levantar el backend.
 * ¿Impacto? Si cambia la forma de una respuesta del API, se actualiza aquí una sola vez.
 */

const fecha = '2026-11-20T10:00:00Z';
const cliente = { id: 'cli-1', firstName: 'Ana', lastName: 'Gómez', phone: '3001112233' };

export const pet = {
  id: 'pet-1', clientId: 'cli-1', name: 'Luna', species: 'canina', breed: 'Poodle',
  gender: 'hembra', age: 3, weight: 8, color: 'Blanco', size: 'pequeno', coatType: 'largo',
  behavior: 'tranquilo', skinConditions: [], pathology: '', photoUrl: null, createdAt: fecha,
  client: cliente,
};

export const service = {
  id: 'svc-1', name: 'Baño completo', description: 'Baño y secado', price: 50000,
  durationMinutes: 60, active: true, createdAt: fecha,
};

export const product = {
  id: 'prod-1', name: 'Shampoo', description: 'Para pelo largo', price: 25000, stock: 3,
  category: 'Higiene', active: true, createdAt: fecha, updatedAt: fecha,
  createdBy: { id: 'staff-1', firstName: 'Santi', lastName: 'D' }, updatedBy: null,
};

const meta = { page: 1, limit: 10, total: 1, totalPages: 1 };

const order = {
  id: 'ord-1', clientId: 'cli-1', status: 'pending', paymentStatus: 'unpaid', total: 50000,
  items: [{ productId: 'prod-1', name: 'Shampoo', quantity: 2, unitPrice: 25000 }],
  createdAt: fecha, client: cliente,
};

const appointment = {
  id: 'apt-1', clientId: 'cli-1', petId: 'pet-1', serviceId: 'svc-1', date: '2026-12-10',
  time: '10:00', status: 'pending', notes: null, totalPrice: 50000, priceBreakdown: null,
  createdAt: fecha, pet: { id: 'pet-1', name: 'Luna' }, client: cliente,
  service: { id: 'svc-1', name: 'Baño completo', durationMinutes: 60 },
};

const symptom = {
  id: 'sym-1', clientId: 'cli-1', petId: 'pet-1', symptom: 'Picazón', daysWithSymptom: 2,
  notes: null, status: 'pending', recommendation: null, reviewedAt: null, createdAt: fecha,
  pet: { id: 'pet-1', name: 'Luna', species: 'canina' }, client: cliente,
};

const supplier = {
  id: 'sup-1', name: 'Distribuidora Can', contactName: 'Pedro', phone: '3009998877',
  email: 'ventas@can.test', address: 'Calle 1', active: true, createdAt: fecha,
};

const supplierOrder = {
  id: 'so-1', supplierId: 'sup-1', supplierName: 'Distribuidora Can', status: 'ordered',
  expectedDate: '2026-12-01', receivedDate: null, createdAt: fecha,
  items: [{ productId: 'prod-1', productName: 'Shampoo', quantity: 10, unitCost: 12000 }],
};

const sizeTiers = [{ species: 'canina', size: 'pequeno', label: 'Pequeño', maxWeight: 10 }];
const skin = [{ type: 'dermatitis', label: 'Dermatitis', amount: 10000, blocksBooking: false }];
const behavior = [{ behavior: 'agresivo', label: 'Agresivo', amount: 15000, blocksBooking: false }];
const serviceModifiers = [{
  id: 'svc-1', name: 'Baño completo', basePrice: 50000, active: true,
  sizeModifiers: [{ species: 'canina', size: 'pequeno', amount: 0 }],
  coatModifiers: [{ coatType: 'largo', amount: 5000 }],
}];

export function userFor(role: 'client' | 'staff') {
  return {
    id: role === 'staff' ? 'staff-1' : 'cli-1', documentId: '1000000001', firstName: 'Ana',
    lastName: 'Gómez', phone: '3001112233', email: 'ana@superamigos.test', role,
    isEmailVerified: true, createdAt: fecha,
  };
}

// ¿Qué? Devuelve el cuerpo { data, meta? } que respondería el backend para una URL GET.
export function responseFor(url: string, role: 'client' | 'staff'): unknown {
  const path = url.split('?')[0];
  const table: Array<[RegExp, unknown]> = [
    [/^\/users\/me$/, { data: userFor(role) }],
    [/^\/auth\/me$/, { data: userFor(role) }],
    [/^\/staff\/clients/, { data: [{ ...cliente, documentId: '1000000001', email: 'ana@x.test', petCount: 1, createdAt: fecha, deactivatedAt: null }], meta }],
    [/^\/staff\/agenda/, { data: [appointment] }],
    [/^\/staff\/symptom-reports/, { data: [symptom] }],
    [/^\/staff\/sales-report/, { data: { from: '2026-11-01', to: '2026-11-30', totalRevenue: 50000, totalOrders: 1, byProduct: [{ productId: 'prod-1', name: 'Shampoo', unitsSold: 2, revenue: 50000 }] } }],
    [/^\/staff\/orders/, { data: [order] }],
    [/^\/appointments\/availability/, { data: { capacity: 10, days: [{ date: '2026-12-10', booked: 2 }] } }],
    [/^\/appointments/, { data: [appointment] }],
    [/^\/symptom-reports/, { data: [symptom] }],
    [/^\/pricing\/public/, { data: { sizeTiers, skinSurcharges: skin, behaviorSurcharges: behavior, blockingConditions: ['sarna'], services: serviceModifiers } }],
    [/^\/pricing\/config/, { data: { sizeTiers, skinRules: skin, behaviorRules: behavior, services: serviceModifiers } }],
    [/^\/pets/, { data: [pet] }],
    [/^\/supplier-orders/, { data: [supplierOrder] }],
    [/^\/suppliers/, { data: [supplier] }],
    [/^\/orders/, { data: [order] }],
    [/^\/emergency-info/, { data: { searchQuery: 'veterinaria 24 horas', emergencyPhones: [{ label: 'Línea 123', phone: '123' }] } }],
    [/^\/services/, { data: [service] }],
    [/^\/products/, { data: [product], meta }],
    [/^\/sales/, { data: [] }],
  ];
  const hit = table.find(([re]) => re.test(path));
  return hit ? hit[1] : { data: [] };
}
