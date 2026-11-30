# Matriz de rotaciÃ³n de capas

**Grupo**: Super Amigos Grooming Spa Â· **Ficha**: 3228970 Â· **Stack**: React + Express (TypeScript) + PostgreSQL (Prisma)

Capas: **Front** (React) Â· **API** (backend) Â· **BD** (integraciÃ³n) Â· **E2E** (Playwright)

Reglas:

- Cada semana cambias de capa. No repites capa hasta haber pasado por las cuatro.
- En la columna escribe la capa y, al cerrar la semana, el enlace a tu PR de tests.
- Quien revisa tu PR debe haber trabajado en otra capa esa semana.

| Integrante (usuario GitHub) | S1 | S2 | S3 | S4 | S5 | S6 | S7 | S8 | S9 |
|---|---|---|---|---|---|---|---|---|---|
| @ysvalenciarejercito-code (Yesid Valencia) | E2E ([#6](https://github.com/Duvan-Doncel/proryecto-super-amigos-be-fe-doker/pull/6)) | Front ([#8](https://github.com/Duvan-Doncel/proryecto-super-amigos-be-fe-doker/pull/8)) | Front: RegisterForm ([#10](https://github.com/Duvan-Doncel/proryecto-super-amigos-be-fe-doker/pull/10)) | E2E: seguridad del API ([#17](https://github.com/Duvan-Doncel/proryecto-super-amigos-be-fe-doker/pull/17)) | API: correo con dobles ([#19](https://github.com/Duvan-Doncel/proryecto-super-amigos-be-fe-doker/pull/19)) | BD: proveedores contra la BD real ([#20](https://github.com/Duvan-Doncel/proryecto-super-amigos-be-fe-doker/pull/20)) | | | |
| @Juan-wiki (Juan RodrÃ­guez) | E2E: login vÃ¡lido ([#36](https://github.com/Duvan-Doncel/proryecto-super-amigos-be-fe-doker/pull/36)) | API: tamaÃ±o por peso ([#37](https://github.com/Duvan-Doncel/proryecto-super-amigos-be-fe-doker/pull/37)) | Front: ChangePasswordPage ([#38](https://github.com/Duvan-Doncel/proryecto-super-amigos-be-fe-doker/pull/38)) | BD: API desde la BD ([#15](https://github.com/Duvan-Doncel/proryecto-super-amigos-be-fe-doker/pull/15)) | Front: cliente HTTP con MSW ([#21](https://github.com/Duvan-Doncel/proryecto-super-amigos-be-fe-doker/pull/21)) | | | | |
| @alvaroespejo2006-source (Ãlvaro Espejo) | E2E ([#3](https://github.com/Duvan-Doncel/proryecto-super-amigos-be-fe-doker/pull/3)) | BD: mascotas ([#11](https://github.com/Duvan-Doncel/proryecto-super-amigos-be-fe-doker/pull/11)) | Front: LoginForm ([#12](https://github.com/Duvan-Doncel/proryecto-super-amigos-be-fe-doker/pull/12)) | Front: contrato de mascotas ([#16](https://github.com/Duvan-Doncel/proryecto-super-amigos-be-fe-doker/pull/16)) | E2E: Mis mascotas con page.route ([#22](https://github.com/Duvan-Doncel/proryecto-super-amigos-be-fe-doker/pull/22)) | API: mascotas contra la BD real ([#23](https://github.com/Duvan-Doncel/proryecto-super-amigos-be-fe-doker/pull/23)) | | | |
| @Duvan-Doncel (Santiago Doncel) | E2E ([#2](https://github.com/Duvan-Doncel/proryecto-super-amigos-be-fe-doker/pull/2)) | E2E (CI) ([#5](https://github.com/Duvan-Doncel/proryecto-super-amigos-be-fe-doker/pull/5), [#7](https://github.com/Duvan-Doncel/proryecto-super-amigos-be-fe-doker/pull/7)) | Front: AppointmentPage ([#9](https://github.com/Duvan-Doncel/proryecto-super-amigos-be-fe-doker/pull/9)) | API: citas ([#13](https://github.com/Duvan-Doncel/proryecto-super-amigos-be-fe-doker/pull/13)) | BD: citas ([#24](https://github.com/Duvan-Doncel/proryecto-super-amigos-be-fe-doker/pull/24)) | Front: contrato real vs MSW ([#25](https://github.com/Duvan-Doncel/proryecto-super-amigos-be-fe-doker/pull/25)) | E2E: agendar cita ([#47](https://github.com/Duvan-Doncel/proryecto-super-amigos-be-fe-doker/pull/47)) | | |

## Cobertura semanal

Anota la cobertura real al cerrar cada semana. El umbral de la semana siguiente es el mayor entre el piso del plan y este valor, redondeado hacia abajo.

| Semana | Frontend (%) | Backend (%) | Umbral configurado para la semana siguiente |
|---|---|---|---|
| S1 (lÃ­nea base) | 1.93 | 57.56 | fe 30 / be 57 |
| S2 | | | |
| S3 | | | |
| S4 | | | |
| S5 | | | |
| S6 | | | |

## Registro de vocero aleatorio

| Semana | Vocero | Capa preguntada | Respuesta escrita | Resultado (Alto / Medio / Bajo) |
|---|---|---|---|---|
| S1 | | | | |
| S2 | | | | |
| S3 | | | | |
| S4 | | | | |
| S5 | | | | |
| S6 | | | | |
## Feedback del proceso

Cada integrante escribe con sus palabras quÃ© le dejÃ³ la rotaciÃ³n de capas y quÃ© mejorarÃ­a del proceso.

| Integrante | Feedback |
|---|---|
| Ãlvaro Espejo | La rotaciÃ³n de capas me obligÃ³ a probar el mismo mÃ³dulo de mascotas desde la BD, el API, el front y el E2E, y asÃ­ entendÃ­ cÃ³mo un error en una capa se ve en otra; mejorarÃ­a revisar cada PR con otro compaÃ±ero antes de mergear, porque varios entraron sin revisiÃ³n. |
| Santiago Doncel | La rotaciÃ³n de capas me llevÃ³ a probar el mÃ³dulo de citas desde el E2E, el front, el API y la BD, y al comparar el contrato real con los dobles del frontend encontrÃ© defectos que ninguna capa sola mostraba (un id invÃ¡lido respondÃ­a 500); mejorarÃ­a usar el tablero Scrum y hacer commits pequeÃ±os desde el primer sprint, y fijar un plazo para revisar cada PR, porque varios esperaron dÃ­as antes de integrarse. |
| Yesid Valencia | Probar el registro y el correo desde el front, el API y el E2E me ayudÃ³ a encontrar errores reales, como que "olvidÃ© mi contraseÃ±a" respondÃ­a 500 y dejaba saber quÃ© correos existÃ­an, o que un nombre con carÃ¡cter nulo rompÃ­a PostgreSQL. MejorarÃ­a tener desde el inicio una forma de levantar el proyecto que funcione en todos los computadores, porque en el mÃ­o Docker fallaba al instalar paquetes y perdÃ­ tiempo antes de poder revisar los PRs de mis compaÃ±eros. |
| Juan RodrÃ­guez | La rotaciÃ³n de capas me llevÃ³ a probar el login, luego la API y al final el frontend con ChangePasswordPage y la matriz de rotaciÃ³n de contraseÃ±as; asÃ­ entendÃ­ que el contrato de los endpoints tiene que estar documentado y al dÃ­a, porque el frontend depende de lo que responde el backend. MejorarÃ­a hacer PRs mÃ¡s pequeÃ±os y mergearlos seguido, porque mis 3 PRs de tests acumularon conflictos y uno quedÃ³ dependiendo del otro, lo que obliga a mergearlos en un orden especÃ­fico. |
