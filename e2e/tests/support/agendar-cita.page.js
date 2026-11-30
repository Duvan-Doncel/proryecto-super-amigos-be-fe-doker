// ¿Qué? Objeto de página de /app/cita: solo localiza y actúa, NO tiene aserciones.
// ¿Para qué? Los tests de agendar repiten los mismos pasos del formulario; aquí quedan una vez
//   y las aserciones se ven en cada test.
export class AgendarCitaPage {
  constructor(page) {
    this.page = page;
    this.submit = page.getByRole('button', { name: 'Agendar cita' });
  }

  async goto() {
    await this.page.goto('/app/cita');
  }

  // Llena el formulario con mascota, primer servicio, día del mes siguiente y hora, y agenda.
  async book({ pet, day, time }) {
    await this.page.getByLabel('Mascota').selectOption({ label: pet });
    await this.page.getByLabel('Servicio').selectOption({ index: 1 });
    await this.page.getByRole('button', { name: 'Mes siguiente' }).click();
    await this.page.getByRole('button', { name: new RegExp(`^${day} de `) }).click();
    await this.page.getByLabel('Hora (entre 9:00am y 6:00pm)').fill(time);
    await this.submit.click();
  }

  // Popup con el resultado: "Tu cita quedó guardada" o "No se pudo agendar".
  result(title) {
    return this.page.getByRole('dialog', { name: title });
  }
}