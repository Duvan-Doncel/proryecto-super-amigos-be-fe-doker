import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { VerifyEmailPage } from '@/pages/VerifyEmailPage';
import * as authApi from '@/api/auth';
import { renderWithRouter } from '../helpers';

// Semana 8 · capa Front (Yesid): la pantalla que abre el enlace del correo de verificación.
// En la semana 7 (E2E) se probó el flujo completo con el backend real; aquí se prueban los
// cuatro estados de la pantalla por separado, sin backend: el API se reemplaza con vi.mock.
vi.mock('@/api/auth', () => ({ verifyEmail: vi.fn() }));
const verifyEmailMock = vi.mocked(authApi.verifyEmail);

function renderAt(url: string) {
  return renderWithRouter(<VerifyEmailPage />, { initialEntries: [url] });
}

describe('VerifyEmailPage', () => {
  beforeEach(() => {
    verifyEmailMock.mockReset();
  });

  it('sends the token from the link to the API and shows the success message', async () => {
    // Arrange — STUB: el API responde bien
    verifyEmailMock.mockResolvedValue(undefined);

    // Act
    renderAt('/verify-email?token=abc123');

    // Assert — ESTADO: la cuenta quedó verificada y ofrece ir al login
    expect(await screen.findByText('¡Cuenta verificada!')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ir a iniciar sesión' })).toHaveAttribute('href', '/login');
    // Assert — COMPORTAMIENTO (MOCK): llamó al API con el token del enlace
    expect(verifyEmailMock).toHaveBeenCalledWith({ token: 'abc123' });
  });

  it('shows a loading message while the API is answering', () => {
    // Arrange — STUB: una promesa que nunca termina, para quedarse en "procesando"
    verifyEmailMock.mockReturnValue(new Promise(() => {}));

    // Act
    renderAt('/verify-email?token=abc123');

    // Assert
    expect(screen.getByRole('status', { name: 'Cargando' })).toBeInTheDocument();
    expect(screen.getByText('Verificando tu cuenta...')).toBeInTheDocument();
  });

  it('shows the API error when the token is invalid or expired', async () => {
    // Arrange — STUB: el API rechaza el token
    verifyEmailMock.mockRejectedValue(new Error('El enlace de verificación expiró.'));

    // Act
    renderAt('/verify-email?token=vencido');

    // Assert — muestra el error del API y ofrece crear otra cuenta
    expect(await screen.findByText('No pudimos verificar tu cuenta.')).toBeInTheDocument();
    expect(screen.getByText(/El enlace de verificación expiró\./)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Crear cuenta' })).toHaveAttribute('href', '/register');
  });

  it('does not call the API when the link has no token', () => {
    // Act: alguien abre /verify-email sin ?token=
    renderAt('/verify-email');

    // Assert — avisa que falta el token y NUNCA llama al API
    expect(screen.getByText('Este enlace no tiene un token de verificación.')).toBeInTheDocument();
    expect(verifyEmailMock).not.toHaveBeenCalled();
  });
});