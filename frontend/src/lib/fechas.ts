// Formatos de fecha en español de Bolivia, siempre en la hora local del equipo.

const dia = new Intl.DateTimeFormat('es-BO', {
  weekday: 'short',
  day: '2-digit',
  month: 'short',
  year: 'numeric',
})

const hora = new Intl.DateTimeFormat('es-BO', {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
})

export function formatearDia(iso: string): string {
  return dia.format(new Date(iso))
}

export function formatearHora(iso: string): string {
  return hora.format(new Date(iso))
}

// "hace 3 min", "hace 2 h"… para la última actividad de un conectado.
export function haceCuanto(iso: string, ahora: Date = new Date()): string {
  const segundos = Math.max(
    0,
    Math.round((ahora.getTime() - new Date(iso).getTime()) / 1000),
  )
  if (segundos < 60) return 'ahora mismo'
  const minutos = Math.floor(segundos / 60)
  if (minutos < 60) return `hace ${minutos} min`
  const horas = Math.floor(minutos / 60)
  if (horas < 24) return `hace ${horas} h`
  return `hace ${Math.floor(horas / 24)} d`
}

// Convierte un día del calendario (AAAA-MM-DD, hora local) al instante ISO
// del inicio o del final de ese día, para filtrar por rango.
export function limiteDelDia(
  fecha: string,
  extremo: 'inicio' | 'fin',
): string | null {
  const partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fecha)
  if (!partes) return null
  const [, a, m, d] = partes
  const instante =
    extremo === 'inicio'
      ? new Date(Number(a), Number(m) - 1, Number(d), 0, 0, 0, 0)
      : new Date(Number(a), Number(m) - 1, Number(d), 23, 59, 59, 999)
  return instante.toISOString()
}
