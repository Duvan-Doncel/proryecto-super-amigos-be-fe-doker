/**
 * Archivo: __tests__/smoke/renderRoute.tsx
 * Descripción: Renderiza la app completa en una ruta, con el backend simulado.
 * ¿Para qué? Que cada prueba de página solo diga "abre esta ruta como staff/cliente".
 * ¿Impacto? Ninguna prueba llama al backend real: el adaptador de axios responde con fixtures.
 */

import { render } from '@testing-library/react';
import { vi } from 'vitest';
import App from '@/App';
import { apiClient } from '@/api/axios';
import { responseFor } from './fixtures';

// ¿Qué? jsdom no trae matchMedia ni ResizeObserver; el tema y los gráficos los usan.
if (!window.matchMedia) {
  window.matchMedia = (query: string) => ({
    matches: false, media: query, onchange: null,
    addEventListener: () => {}, removeEventListener: () => {},
    addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
  }) as MediaQueryList;
}
if (!('ResizeObserver' in window)) {
  (window as unknown as { ResizeObserver: unknown }).ResizeObserver = class {
    observe() {} unobserve() {} disconnect() {}
  };
}

type Role = 'client' | 'staff' | 'guest';

// ¿Qué? Llamadas que hizo la página al "backend", para poder revisarlas en la prueba.
export const calls: Array<{ method: string; url: string; data?: unknown }> = [];

export function renderRoute(path: string, role: Role = 'guest') {
  calls.length = 0;
  localStorage.clear();
  if (role !== 'guest') localStorage.setItem('accessToken', 'token-de-prueba');

  // ¿Qué? Reemplaza la red de axios por una función que responde con los fixtures.
  apiClient.defaults.adapter = vi.fn(async (config) => {
    const url = config.url ?? '';
    const method = (config.method ?? 'get').toUpperCase();
    calls.push({ method, url, data: config.data });
    const quien = role === 'staff' ? 'staff' : 'client';
    // Las escrituras del tarifario devuelven la configuración completa actualizada
    const esTarifario = url.startsWith('/pricing') || url.endsWith('/modifiers');
    const body = method === 'GET' ? responseFor(url, quien)
      : esTarifario ? responseFor('/pricing/config', quien) : { data: {} };
    return { data: body, status: 200, statusText: 'OK', headers: {}, config };
  });

  window.history.pushState({}, '', path);
  return render(<App />);
}

// ¿Qué? ¿La página envió esta petición al backend? (p. ej. 'POST', '/services')
export function sent(method: string, urlPart: string) {
  return calls.some((c) => c.method === method && c.url.includes(urlPart));
}
