import { expect, test as setup } from '@playwright/test';
import { CLIENT_STATE } from './support/session.js';

// ¿Qué? Inicia sesión UNA sola vez con la clienta de pruebas y guarda la sesión en un archivo.
// ¿Para qué? Los tests que necesitan una clienta logueada reutilizan ese archivo con
//   test.use({ storageState }) y no repiten el login por la UI en cada test.
// ¿Impacto? El token queda en localStorage; .auth/ está en .gitignore (nunca se sube).
const email = process.env.E2E_CLIENT_EMAIL ?? 'cliente.e2e@superamigos.test';
const password = process.env.E2E_CLIENT_PASSWORD ?? 'ClienteE2e123!';

setup('login de la clienta de pruebas', async ({ page }) => {
  await page.goto('/login');
  const form = page.getByRole('main');
  await form.getByLabel('Correo electrónico').fill(email);
  await form.getByLabel('Contraseña', { exact: true }).fill(password);
  await form.getByRole('button', { name: 'Iniciar sesión' }).click();
  await expect(page).toHaveURL(/\/app/);
  await page.context().storageState({ path: CLIENT_STATE });
});