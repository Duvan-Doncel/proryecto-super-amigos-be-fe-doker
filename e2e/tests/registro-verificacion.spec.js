import { expect, test } from '@playwright/test';

// Semana 7 · capa E2E (Yesid): el flujo completo de una cuenta nueva, con el stack real.
// Sigue donde termina registro.spec.js (semana 1): ahí la prueba se quedaba en el aviso de
// "revisa tu correo". Aquí la persona abre ese correo en Mailpit, verifica la cuenta e inicia
// sesión. Requisitos: backend en :3000 y Mailpit en :8025 (docker compose up -d).
const MAILPIT_URL = process.env.E2E_MAILPIT_URL ?? 'http://localhost:8025';
const PASSWORD = 'Clave.Segura123';

// ¿Qué? Busca en Mailpit el correo de verificación enviado a `email` y devuelve el enlace.
// ¿Para qué? El correo es parte del flujo: sin abrirlo, la cuenta nunca se activa.
// ¿Impacto? expect.poll reintenta hasta que llega el correo, sin waitForTimeout fijos.
async function getVerificationLink(request, email) {
  let messageId;
  await expect
    .poll(
      async () => {
        const res = await request.get(`${MAILPIT_URL}/api/v1/search`, {
          params: { query: `to:"${email}"` },
        });
        messageId = (await res.json()).messages?.[0]?.ID;
        return messageId;
      },
      { message: `no llegó el correo de verificación a ${email}`, timeout: 10_000 },
    )
    .toBeTruthy();

  const message = await (await request.get(`${MAILPIT_URL}/api/v1/message/${messageId}`)).json();
  expect(message.Subject).toContain('Verifica tu cuenta');
  const link = message.Text.match(/https?:\/\/\S+\/verify-email\?token=\S+/)?.[0];
  expect(link, 'el correo no trae el enlace de verificación').toBeTruthy();
  return link;
}

// ¿Qué? Llena y envía el formulario "Crear cuenta" del menú superior con datos únicos.
// ¿Para qué? La BD conserva los registros entre ejecuciones: correo y documento no se repiten.
async function registerFromForm(page) {
  const unique = `${Date.now()}${Math.floor(Math.random() * 10)}`;
  const email = `yesid.s7.${unique}@superamigos.test`;
  await page.goto('/');
  await page.getByRole('banner').getByRole('button', { name: 'Crear cuenta' }).click();
  const form = page.getByRole('dialog', { name: 'Crear cuenta' });
  await form.getByLabel('Número de documento').fill(unique.slice(-10));
  await form.getByLabel('Nombre').fill('Yesid');
  await form.getByLabel('Apellido').fill('Prueba');
  await form.getByLabel('Teléfono').fill(`3${unique.slice(-9)}`);
  await form.getByLabel('Correo electrónico').fill(email);
  await form.getByLabel('Contraseña', { exact: true }).fill(PASSWORD);
  await form.getByLabel('Confirmar contraseña').fill(PASSWORD);
  await form.getByRole('checkbox', { name: /acepto los Términos/ }).check();
  await form.getByRole('button', { name: 'Crear cuenta' }).click();
  await expect(page.getByText(/revisa tu correo/i)).toBeVisible({ timeout: 15_000 });
  return email;
    }

async function submitLogin(page, email) {
  await page.goto('/login');
  const form = page.getByRole('main');
  await form.getByLabel('Correo electrónico').fill(email);
  await form.getByLabel('Contraseña', { exact: true }).fill(PASSWORD);
  // El menú superior también tiene un botón "Iniciar sesión": se usa el del formulario
  await form.getByRole('button', { name: 'Iniciar sesión' }).click();
  return form;
}

test.describe('Cuenta nueva: registro, correo de verificación e inicio de sesión', () => {
  test('should let a new client log in after opening the verification link from the email', async ({
    page,
    request,
  }) => {
    // Arrange: la persona crea su cuenta desde el formulario
    const email = await registerFromForm(page);

    // Act: abre el correo en Mailpit, sigue el enlace y luego inicia sesión
    const link = await getVerificationLink(request, email);
    await page.goto(link);
    await expect(page.getByRole('alert')).toContainText('¡Cuenta verificada!');
    await page.getByRole('button', { name: 'Ir a iniciar sesión' }).click();
    await expect(page).toHaveURL(/\/login$/);
    await submitLogin(page, email);

    // Assert: entra a la zona del cliente y la saluda por su nombre
    await expect(page).toHaveURL(/\/app/);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Hola, Yesid');
  });

  test('should not let the client log in before verifying the email', async ({ page }) => {
    // Arrange: cuenta recién creada, sin abrir el correo
    const email = await registerFromForm(page);

    // Act: intenta iniciar sesión de una vez
    const form = await submitLogin(page, email);

    // Assert: el sistema le pide verificar el correo y no la deja salir del login
    await expect(form.getByRole('alert')).toContainText('Debes verificar tu email');
    await expect(page).toHaveURL(/\/login$/);
  });

  test('should show an error when the verification link has an invalid token', async ({ page }) => {
    // Arrange + Act: alguien abre un enlace de verificación con un token inventado
    await page.goto('/verify-email?token=token-inventado-e2e');

    // Assert: ve que no se pudo verificar y el botón para crear cuenta
    await expect(page.getByRole('alert')).toContainText('No pudimos verificar tu cuenta');
    await expect(page.getByRole('button', { name: 'Crear cuenta' }).last()).toBeVisible();
  });
});