/**
 * Archivo: tests/api/helpers/fakeDb.ts
 * Descripción: Base de datos FALSA en memoria con la misma forma que el cliente de Prisma.
 * ¿Para qué? Correr pruebas de API completas (router → middlewares → service) en el job
 *   "backend" del CI, que no tiene PostgreSQL. Cada prueba arranca con datos de ejemplo (seed).
 * ¿Impacto? No reemplaza a las pruebas de integración: no valida SQL, índices ni restricciones
 *   reales. Solo entiende los filtros simples que usa este backend (igualdad, in, contains,
 *   gte/lte, not, OR/AND) y las relaciones declaradas en RELATIONS.
 */

import { randomUUID } from 'node:crypto';

type Row = Record<string, unknown>;
type Args = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

// ¿Qué? Relaciones del schema.prisma: campo → [modelo destino, llave, tipo].
//   'one'  = la llave está en esta fila (appointment.petId → pet.id)
//   'many' = la llave está en la otra tabla (pet.id ← appointment.petId)
const RELATIONS: Record<string, Record<string, [string, string, 'one' | 'many']>> = {
  user: { pets: ['pet', 'clientId', 'many'], appointments: ['appointment', 'clientId', 'many'], orders: ['order', 'clientId', 'many'] },
  pet: { client: ['user', 'clientId', 'one'], skinConditions: ['petSkinCondition', 'petId', 'many'], appointments: ['appointment', 'petId', 'many'], symptomReports: ['symptomReport', 'petId', 'many'] },
  service: { appointments: ['appointment', 'serviceId', 'many'], sizeModifiers: ['serviceSizeModifier', 'serviceId', 'many'], coatModifiers: ['serviceCoatModifier', 'serviceId', 'many'] },
  appointment: { client: ['user', 'clientId', 'one'], pet: ['pet', 'petId', 'one'], service: ['service', 'serviceId', 'one'] },
  symptomReport: { client: ['user', 'clientId', 'one'], pet: ['pet', 'petId', 'one'] },
  product: { createdBy: ['user', 'createdById', 'one'], updatedBy: ['user', 'updatedById', 'one'], orderItems: ['orderItem', 'productId', 'many'], saleItems: ['saleItem', 'productId', 'many'], supplierOrderItems: ['supplierOrderItem', 'productId', 'many'] },
  order: { client: ['user', 'clientId', 'one'], items: ['orderItem', 'orderId', 'many'] },
  orderItem: { product: ['product', 'productId', 'one'], order: ['order', 'orderId', 'one'] },
  supplier: { supplierOrders: ['supplierOrder', 'supplierId', 'many'] },
  supplierOrder: { supplier: ['supplier', 'supplierId', 'one'], items: ['supplierOrderItem', 'supplierOrderId', 'many'] },
  supplierOrderItem: { product: ['product', 'productId', 'one'], supplierOrder: ['supplierOrder', 'supplierOrderId', 'one'] },
  sale: { client: ['user', 'clientId', 'one'], registeredBy: ['user', 'registeredById', 'one'], items: ['saleItem', 'saleId', 'many'] },
  saleItem: { product: ['product', 'productId', 'one'], sale: ['sale', 'saleId', 'one'] },
  passwordResetToken: { user: ['user', 'userId', 'one'] },
  emailVerificationToken: { user: ['user', 'userId', 'one'] },
};

export const store: Record<string, Row[]> = {};
const table = (model: string) => (store[model] ??= []);

const comparable = (v: unknown) => (v instanceof Date ? v.getTime() : typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v) ? Date.parse(v) : v);

function matchValue(value: unknown, cond: unknown): boolean {
  if (cond === null || typeof cond !== 'object' || cond instanceof Date) {
    return comparable(value) === comparable(cond);
  }
  const c = cond as Args;
  if ('in' in c) return (c.in as unknown[]).some((x) => comparable(x) === comparable(value));
  if ('notIn' in c) return !(c.notIn as unknown[]).some((x) => comparable(x) === comparable(value));
  if ('equals' in c) return comparable(value) === comparable(c.equals);
  if ('contains' in c) return String(value ?? '').toLowerCase().includes(String(c.contains).toLowerCase());
  if ('startsWith' in c) return String(value ?? '').toLowerCase().startsWith(String(c.startsWith).toLowerCase());
  let ok = true;
  const v = comparable(value) as number;
  if ('gte' in c) ok &&= v >= (comparable(c.gte) as number);
  if ('gt' in c) ok &&= v > (comparable(c.gt) as number);
  if ('lte' in c) ok &&= v <= (comparable(c.lte) as number);
  if ('lt' in c) ok &&= v < (comparable(c.lt) as number);
  if ('not' in c) ok &&= !matchValue(value, c.not);
  return ok;
}

function matches(model: string, row: Row, where: Args | undefined): boolean {
  if (!where) return true;
  return Object.entries(where).every(([key, cond]) => {
    if (cond === undefined) return true;
    if (key === 'OR') return (cond as Args[]).some((w) => matches(model, row, w));
    if (key === 'AND') return ([] as Args[]).concat(cond).every((w) => matches(model, row, w));
    if (key === 'NOT') return !([] as Args[]).concat(cond).some((w) => matches(model, row, w));
    const rel = RELATIONS[model]?.[key];
    if (rel) {
      const [target, fk, kind] = rel;
      if (kind === 'one') {
        const other = table(target).find((r) => r.id === row[fk]);
        return other ? matches(target, other, cond as Args) : cond === null;
      }
      const children = table(target).filter((r) => r[fk] === row.id);
      const c = cond as Args;
      if (c.some) return children.some((ch) => matches(target, ch, c.some));
      if (c.none) return !children.some((ch) => matches(target, ch, c.none));
      if (c.every) return children.every((ch) => matches(target, ch, c.every));
      return true;
    }
    // Llaves compuestas de Prisma (p. ej. species_size: { species, size })
    if (key.includes('_') && cond && typeof cond === 'object' && !(key in row)) {
      return matches(model, row, cond as Args);
    }
    return matchValue(row[key], cond);
  });
}

function shape(model: string, row: Row | undefined, args: Args = {}): Row | null {
  if (!row) return null;
  const out: Row = { ...row };
  const nested: Args = { ...(args.include ?? {}), ...(args.select ?? {}) };
  for (const [field, spec] of Object.entries(nested)) {
    if (!spec) continue;
    if (field === '_count') {
      const counts: Row = {};
      for (const relName of Object.keys((spec as Args).select ?? {})) {
        const [target, fk] = RELATIONS[model][relName];
        counts[relName] = table(target).filter((r) => r[fk] === row.id).length;
      }
      out._count = counts;
      continue;
    }
    const rel = RELATIONS[model]?.[field];
    if (!rel) continue;
    const [target, fk, kind] = rel;
    const sub = spec === true ? {} : (spec as Args);
    if (kind === 'one') out[field] = shape(target, table(target).find((r) => r.id === row[fk]), sub);
    else out[field] = list(target, { ...sub, where: { ...(sub.where ?? {}), [fk]: row.id } });
  }
  return out;
}

function list(model: string, args: Args = {}): Row[] {
  let rows = table(model).filter((r) => matches(model, r, args.where));
  const order = ([] as Args[]).concat(args.orderBy ?? []);
  for (const o of order.reverse()) {
    const [k, dir] = Object.entries(o)[0] ?? [];
    if (typeof dir !== 'string') continue;
    rows = [...rows].sort((a, b) => {
      const x = comparable(a[k]) as number; const y = comparable(b[k]) as number;
      return (x > y ? 1 : x < y ? -1 : 0) * (dir === 'desc' ? -1 : 1);
    });
  }
  if (args.skip) rows = rows.slice(args.skip);
  if (args.take) rows = rows.slice(0, args.take);
  return rows.map((r) => shape(model, r, args) as Row);
}

// ¿Qué? Aplica un `data` de Prisma: { increment }, { decrement }, connect y creates anidados.
function applyData(model: string, row: Row, data: Args): Row {
  for (const [key, value] of Object.entries(data ?? {})) {
    if (value === undefined) continue;
    const rel = RELATIONS[model]?.[key];
    if (rel && value && typeof value === 'object') {
      const [target, fk, kind] = rel;
      const v = value as Args;
      if (kind === 'one' && v.connect) row[fk] = v.connect.id;
      if (kind === 'many' && (v.create || v.createMany)) {
        const items = ([] as Args[]).concat(v.create ?? v.createMany.data);
        items.forEach((item) => create(target, { data: { ...item, [fk]: row.id } }));
      }
      if (kind === 'many' && v.deleteMany !== undefined) {
        store[target] = table(target).filter((r) => r[fk] !== row.id);
      }
      continue;
    }
    if (value && typeof value === 'object' && !(value instanceof Date) && !Array.isArray(value)) {
      const v = value as Args;
      if ('increment' in v) { row[key] = Number(row[key] ?? 0) + Number(v.increment); continue; }
      if ('decrement' in v) { row[key] = Number(row[key] ?? 0) - Number(v.decrement); continue; }
      if ('set' in v) { row[key] = v.set; continue; }
    }
    row[key] = value;
  }
  row.updatedAt = new Date();
  return row;
}

function create(model: string, args: Args): Row {
  const row: Row = { id: randomUUID(), createdAt: new Date(), ...DEFAULTS[model] };
  applyData(model, row, args.data);
  table(model).push(row);
  return shape(model, row, args) as Row;
}

const DEFAULTS: Record<string, Row> = {
  user: { isEmailVerified: false, deactivatedAt: null, deactivationReason: null, phone: null, documentId: null },
  pet: { breed: null, gender: null, age: null, weight: null, color: null, size: null, coatType: null, behavior: null, pathology: 'No aplica', photoUrl: null },
  service: { active: true, description: null },
  product: { active: true, stock: 0, description: null, category: null, createdById: null, updatedById: null },
  supplier: { active: true, contactName: null, phone: null, email: null, address: null },
  appointment: { status: 'pending', notes: null, totalPrice: null, priceBreakdown: null },
  order: { status: 'pending', paymentStatus: 'unpaid' },
  sale: { status: 'completed', paymentStatus: 'paid', clientId: null, clientName: null },
  supplierOrder: { status: 'ordered', expectedDate: null, receivedDate: null },
  symptomReport: { status: 'pending', recommendation: null, reviewedAt: null, notes: null },
  passwordResetToken: { used: false },
  emailVerificationToken: { used: false },
};

function notFound(): never {
  throw Object.assign(new Error('Record not found'), { code: 'P2025' });
}

function modelApi(model: string) {
  const findFirst = (args: Args = {}) => list(model, { ...args, take: 1 })[0] ?? null;
  return {
    findMany: async (args?: Args) => list(model, args),
    findFirst: async (args?: Args) => findFirst(args),
    findUnique: async (args: Args) => findFirst(args),
    findUniqueOrThrow: async (args: Args) => findFirst(args) ?? notFound(),
    findFirstOrThrow: async (args: Args) => findFirst(args) ?? notFound(),
    count: async (args: Args = {}) => table(model).filter((r) => matches(model, r, args.where)).length,
    create: async (args: Args) => create(model, args),
    createMany: async (args: Args) => {
      const items = ([] as Args[]).concat(args.data);
      items.forEach((data) => create(model, { data }));
      return { count: items.length };
    },
    update: async (args: Args) => {
      const row = table(model).find((r) => matches(model, r, args.where)) ?? notFound();
      return shape(model, applyData(model, row, args.data), args);
    },
    updateMany: async (args: Args) => {
      const rows = table(model).filter((r) => matches(model, r, args.where));
      rows.forEach((r) => applyData(model, r, args.data));
      return { count: rows.length };
    },
    upsert: async (args: Args) => {
      const row = table(model).find((r) => matches(model, r, args.where));
      return row ? shape(model, applyData(model, row, args.update), args) : create(model, { ...args, data: args.create });
    },
    delete: async (args: Args) => {
      const row = table(model).find((r) => matches(model, r, args.where)) ?? notFound();
      store[model] = table(model).filter((r) => r !== row);
      return row;
    },
    deleteMany: async (args: Args = {}) => {
      const before = table(model).length;
      store[model] = table(model).filter((r) => !matches(model, r, args.where));
      return { count: before - table(model).length };
    },
    aggregate: async (args: Args = {}) => {
      const rows = table(model).filter((r) => matches(model, r, args.where));
      const sum: Row = {};
      for (const f of Object.keys(args._sum ?? {})) sum[f] = rows.reduce((t, r) => t + Number(r[f] ?? 0), 0);
      return { _sum: sum, _count: rows.length };
    },
    groupBy: async (args: Args = {}) => {
      const rows = table(model).filter((r) => matches(model, r, args.where));
      const groups = new Map<string, Row[]>();
      for (const r of rows) {
        const k = JSON.stringify(args.by.map((b: string) => comparable(r[b])));
        groups.set(k, [...(groups.get(k) ?? []), r]);
      }
      return [...groups.values()].map((g) => {
        const out: Row = {};
        args.by.forEach((b: string) => (out[b] = g[0][b]));
        out._count = args._count === true ? g.length : Object.fromEntries(Object.keys(args._count ?? {}).map((k) => [k, g.length]));
        if (args._sum) out._sum = Object.fromEntries(Object.keys(args._sum).map((k) => [k, g.reduce((t, r) => t + Number(r[k] ?? 0), 0)]));
        return out;
      });
    },
  };
}

// ¿Qué? El objeto `db` falso: cualquier modelo (db.pet, db.order…) se crea al usarlo.
export const db: Args = new Proxy(
  {
    $transaction: async (arg: unknown) =>
      typeof arg === 'function' ? (arg as (tx: unknown) => unknown)(db) : Promise.all(arg as Promise<unknown>[]),
    $queryRaw: async () => [],
    $executeRaw: async () => 0,
    $connect: async () => undefined,
    $disconnect: async () => undefined,
  } as Args,
  {
    get(target, prop: string) {
      if (prop in target) return target[prop];
      return (target[prop] = modelApi(prop));
    },
  },
);

export function resetDb() {
  for (const k of Object.keys(store)) delete store[k];
}

export function insert(model: string, row: Row): Row {
  const full = { id: randomUUID(), createdAt: new Date(), updatedAt: new Date(), ...DEFAULTS[model], ...row };
  table(model).push(full);
  return full;
}
