import { expect, test } from '@playwright/test';

// Semana 7 · flujo crítico de Álvaro: un cliente registra a su mascota en "Mis mascotas".
// ¿Por qué es crítico? Sin una mascota registrada el cliente no puede agendar ninguna cita
//   (RF-012 → RF-009): si este flujo falla, la app deja de servir para lo que existe.
// Corre contra el stack real: backend en :3000 con la BD de pruebas (semana 6) y el frontend
//   que levanta Playwright. Requisito en la BD: la cuenta de cliente verificada que ya usan
//   crear-cita.spec.js y login-valido.spec.js (E2E_CLIENT_EMAIL / E2E_CLIENT_PASSWORD).
const API_URL = process.env.E2E_API_URL ?? 'http://localhost:3000/api/v1';
const email = process.env.E2E_CLIENT_EMAIL ?? 'cliente.e2e@superamigos.test';
const password = process.env.E2E_CLIENT_PASSWORD ?? 'ClienteE2e123!';

// ¿Qué? Nombre único por test y por ejecución.
// ¿Para qué? La BD conserva las mascotas entre ejecuciones y los tests corren en paralelo
//   (--repeat-each=5): con nombres únicos ningún test ve la mascota de otro.
function uniquePetName(prefix) {
  return `${prefix} ${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
}

// ¿Qué? Objeto de página de "Mis mascotas": solo acciones y locators, sin aserciones.
// ¿Para qué? Los tres tests repiten los mismos pasos (abrir la pantalla, buscar, abrir el formulario).
class MascotasPage {
  constructor(page) {
    this.page = page;
    this.form = page.getByRole('dialog', { name: 'Agregar mascota' });
  }

  async goto() {
    await this.page.goto('/app/perfil/mascotas');
  }

  // La lista está paginada y la cuenta acumula mascotas: se busca por nombre para encontrarla.
  async search(name) {
    await this.page.getByLabel('Buscar por nombre o raza').fill(name);
  }

  card(name) {
    return this.page.getByRole('button', { name: `Eliminar ${name}` });
  }

  async openCreateForm() {
    await this.page.getByRole('button', { name: 'Agregar mascota' }).first().click();
  }

  async fillPet({ name, species, weight }) {
    await this.form.getByLabel('Nombre de la mascota').fill(name);
    await this.form.getByLabel('Especie').selectOption({ label: species });
    if (weight !== undefined) await this.form.getByLabel('Peso en kg (opcional)').fill(String(weight));
  }

  async submit() {
    await this.page.getByRole('button', { name: 'Registrar mascota' }).click();
  }
}

// ¿Qué? La sesión se prepara UNA sola vez por worker, por el API, no por la UI.
// ¿Para qué? El login ya tiene sus propios E2E (login-valido.spec.js); aquí solo estorba.
let tokens;
test.beforeAll(async ({ playwright }) => {
  const api = await playwright.request.newContext();
  const res = await api.post(`${API_URL}/auth/login`, { data: { email, password } });
  expect(res.ok(), `no se pudo iniciar sesión con ${email}: ¿existe la cuenta verificada?`).toBeTruthy();
  tokens = (await res.json()).data;
  await api.dispose();
});

test.beforeEach(async ({ page }) => {
  // AuthContext lee los tokens de localStorage al cargar: así la ruta protegida ya deja entrar.
  await page.addInitScript(({ accessToken, refreshToken }) => {
    localStorage.setItem('accessToken', accessToken);
    localStorage.setItem('refreshToken', refreshToken);
  }, tokens);
});

test.describe('Flujo crítico: registrar una mascota (semana 7)', () => {
  test('should register a pet from the form and show it in the list', async ({ page, request }) => {
    // Arrange
    const mascotas = new MascotasPage(page);
    const name = uniquePetName('Luna');
    await mascotas.goto();

    // Act: por la UI solo lo que el test prueba, el formulario
    await mascotas.openCreateForm();
    await mascotas.fillPet({ name, species: 'Felina', weight: 4.5 });
    await mascotas.submit();

    // Assert: el popup confirma el registro...
    const result = page.getByRole('dialog', { name: `¡Listo! Registramos a ${name}` });
    await expect(result).toContainText(`¡Mascota registrada! Ya puedes agendar citas para ${name}.`);
    await expect(result).toContainText('4.5 kg');
    await result.getByRole('button', { name: 'Listo' }).click();

    // ...la mascota aparece en la lista...
    await mascotas.search(name);
    await expect(mascotas.card(name)).toBeVisible();

    // ...y quedó guardada en el backend a nombre de este cliente
    const pets = await request.get(`${API_URL}/pets/me`, {
      headers: { Authorization: `Bearer ${tokens.accessToken}` },
    });
    expect((await pets.json()).data).toContainEqual(expect.objectContaining({ name, species: 'felina' }));
  });

  test('should show the API error and keep what the user typed when the weight is out of range', async ({ page }) => {
    // Arrange
    const mascotas = new MascotasPage(page);
    const name = uniquePetName('Gigante');
    await mascotas.goto();

    // Act: 1500 kg pasa el formulario, pero el backend lo rechaza (máximo 999,99 kg)
    await mascotas.openCreateForm();
    await mascotas.fillPet({ name, species: 'Canina', weight: 1500 });
    await mascotas.submit();

    // Assert: la persona ve el motivo exacto que manda el API...
    const error = page.getByRole('dialog', { name: 'No se pudo guardar la mascota' });
    await expect(error.getByRole('alert')).toContainText('El peso no puede pasar de 999,99 kg.');

    // ...y al corregir, el formulario conserva lo que ya había escrito
    await error.getByRole('button', { name: 'Corregir' }).click();
    await expect(mascotas.form.getByLabel('Nombre de la mascota')).toHaveValue(name);

    // ...y la mascota NO quedó registrada
    await mascotas.form.getByRole('button', { name: 'Cancelar' }).click();
    await mascotas.search(name);
    await expect(page.getByText('Sin resultados con estos filtros')).toBeVisible();
  });

  test('should delete a pet after confirming', async ({ page, request }) => {
    // Arrange: la mascota se crea por el API (no es lo que este test prueba)
    const mascotas = new MascotasPage(page);
    const name = uniquePetName('Toby');
    const created = await request.post(`${API_URL}/pets/me`, {
      headers: { Authorization: `Bearer ${tokens.accessToken}` },
      data: { name, species: 'canina' },
    });
    expect(created.ok()).toBeTruthy();
    await mascotas.goto();
    await mascotas.search(name);

    // Act
    await mascotas.card(name).click();
    await page.getByRole('dialog', { name: 'Eliminar mascota' }).getByRole('button', { name: 'Eliminar' }).click();

    // Assert: aviso de éxito y la tarjeta desaparece
    await expect(page.getByText('Mascota eliminada.')).toBeVisible();
    await expect(mascotas.card(name)).toBeHidden();
  });
});