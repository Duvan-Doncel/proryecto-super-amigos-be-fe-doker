-- ¿Qué? Datos mínimos para las pruebas E2E en el CI.
-- ¿Para qué? crear-cita.spec.js necesita una clienta con correo verificado y un servicio activo.
-- ¿Impacto? Solo se usa en la BD temporal del job "e2e" de GitHub Actions; nunca en desarrollo.
INSERT INTO users (document_id, first_name, last_name, phone, email, hashed_password, role, is_email_verified)
VALUES ('1000000001', 'Clienta', 'E2E', '3000000000', 'cliente.e2e@superamigos.test',
        '$2a$10$z.UF4OgBqmlsLZF89tjI8.Nco8kg.eLvm10Na1yywvj9yRpiM9w0K', 'client', true)
ON CONFLICT (email) DO NOTHING;

INSERT INTO services (name, description, price, duration_minutes, active)
VALUES ('Baño E2E', 'Servicio de prueba para el CI', 30000, 60, true);
