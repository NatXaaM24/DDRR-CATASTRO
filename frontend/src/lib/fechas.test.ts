import { describe, expect, it } from 'vitest'
import { haceCuanto, limiteDelDia } from './fechas'

describe('haceCuanto', () => {
  const ahora = new Date('2026-12-03T12:00:00Z')

  it('muestra "ahora mismo" por debajo de un minuto', () => {
    expect(haceCuanto('2026-12-03T11:59:30Z', ahora)).toBe('ahora mismo')
  })

  it('usa minutos, horas y días', () => {
    expect(haceCuanto('2026-12-03T11:55:00Z', ahora)).toBe('hace 5 min')
    expect(haceCuanto('2026-12-03T09:00:00Z', ahora)).toBe('hace 3 h')
    expect(haceCuanto('2026-12-01T12:00:00Z', ahora)).toBe('hace 2 d')
  })

  it('no devuelve tiempos negativos si el reloj del servidor va adelantado', () => {
    expect(haceCuanto('2026-12-03T12:00:10Z', ahora)).toBe('ahora mismo')
  })
})

describe('limiteDelDia', () => {
  it('cubre el día completo en hora local', () => {
    const inicio = new Date(limiteDelDia('2026-12-03', 'inicio') ?? '')
    const fin = new Date(limiteDelDia('2026-12-03', 'fin') ?? '')
    expect(inicio.getHours()).toBe(0)
    expect(fin.getHours()).toBe(23)
    expect(fin.getTime() - inicio.getTime()).toBe(24 * 3600 * 1000 - 1)
  })

  it('rechaza textos que no son fechas', () => {
    expect(limiteDelDia('', 'inicio')).toBeNull()
    expect(limiteDelDia('03/12/2026', 'fin')).toBeNull()
  })
})
