import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { AgendarCitaPage } from './support/agendar-cita.page.js';
import { CLIENT_STATE } from './support/session.js';

// Semana 7 · E2E (Santiago) · flujo crítico: AGENDAR UNA CITA DE GROOMING (RF-009).
// ¿Por qué es crítico? Es lo que la clienta hace en cada visita y es el corazón del negocio:
//   si falla, el spa no recibe reservas.
// Requisitos: backend en :3000 contra la BD de pruebas (5434) con e2e/seed-ci.sql cargado.
//   La sesión la prepara auth.setup.js UNA sola vez y aquí se reutiliza.
const API_URL = process.env.E2E_API_URL ?? 'http://localhost:3000/api/v1';

test.use({ storageState: CLIENT_STATE });

// ¿Qué? Cliente HTTP de la API con el token de la sesión guardada.
// ¿Para qué? Preparar datos (crear la mascota) y comprobar la BD sin pasar por la UI.
function api(request) {
  const state = JSON.parse(readFileSync(CLIENT_STATE, 'utf8'));
  const token = state.origins[0].localStorage.find((item) => item.name === 'accessToken').value;
  const headers = { Authorization: `Bearer ${token}` };
  return {
    // Mascota con nombre único: el test no depende de lo que ya hay en la BD
    // y dos ejecuciones en paralelo no se pisan.
    async createPet(prefix) {
      const name = `${prefix} ${Date.now()}-${Math.floor(Math.random() * 1000)}`;
      const res = await request.post(`${API_URL}/pets/me`, { headers, data: { name, species: 'canina' } });
      expect(res.ok(), 'no se pudo crear la mascota por la API').toBeTruthy();
      return { id: (await res.json()).data.id, name };
    },
    // Citas guardadas en la BD para una mascota.
    async appointmentsOf(petId) {
      const res = await request.get(`${API_URL}/appointments/me`, { headers });
      return (await res.json()).data.filter((a) => a.petId === petId);
    },
  };
}

// Día al azar del mes siguiente (1-28 existe en todos los meses): hay tope de 10 citas por día.
const randomDay = () => Math.floor(Math.random() * 28) + 1;

test.describe('Agendar cita de grooming', () => {
  test('should confirm the appointment and save it for the pet', async ({ page, request }) => {
    // Arrange
    const client = api(request);
    const pet = await client.createPet('Toby S7');
    const agenda = new AgendarCitaPage(page);
    await agenda.goto();

    // Act
    await agenda.book({ pet: pet.name, day: randomDay(), time: '10:00' });

    // Assert: la clienta ve el popup de éxito con el resumen de SU cita...
    const ok = agenda.result('Tu cita quedó guardada');
    await expect(ok).toContainText('¡Cita agendada!');
    await expect(ok).toContainText(pet.name);
    await expect(ok).toContainText('10:00');
    // ...y la cita quedó en la BD. Se consulta por la API y no en "Mis citas": esa lista
    // pagina de 8 en 8 por fecha y la clienta de pruebas acumula citas de otras ejecuciones.
    await expect.poll(async () => (await client.appointmentsOf(pet.id)).length).toBe(1);
  });

  test('should explain the error and not save the appointment outside business hours', async ({ page, request }) => {
    // Arrange
    const client = api(request);
    const pet = await client.createPet('Luna S7');
    const agenda = new AgendarCitaPage(page);
    await agenda.goto();

    // Act: 7:00 p. m., después del cierre (regla RN-093 del backend)
    await agenda.book({ pet: pet.name, day: randomDay(), time: '19:00' });

    // Assert: ve el motivo exacto y la cita NO se guardó
    const error = agenda.result('No se pudo agendar');
    await expect(error).toContainText('La hora debe estar entre las 9:00am y las 6:00pm.');
    await expect(error).toContainText('Tu información sigue en el formulario');
    expect(await client.appointmentsOf(pet.id)).toHaveLength(0);
  });
});