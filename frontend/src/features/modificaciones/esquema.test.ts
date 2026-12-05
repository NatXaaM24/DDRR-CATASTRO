import { describe, expect, it } from 'vitest'
import { esquemaRechazo, esquemaSolicitud } from './esquema'

const validos = {
  objetivo: 'partida',
  identificador: '3.01.1.01.0000007',
  campo: 'superficie_m2',
  valor_propuesto: '320.5',
  motivo: 'El testimonio indica otra superficie.',
}

describe('esquemaSolicitud', () => {
  it('acepta datos válidos', () => {
    expect(esquemaSolicitud.safeParse(validos).success).toBe(true)
  })

  it('exige un motivo de al menos 10 caracteres', () => {
    expect(
      esquemaSolicitud.safeParse({ ...validos, motivo: 'corto' }).success,
    ).toBe(false)
  })

  it('no acepta un valor propuesto en blanco', () => {
    expect(
      esquemaSolicitud.safeParse({ ...validos, valor_propuesto: '   ' })
        .success,
    ).toBe(false)
  })

  it('solo acepta partida o predio', () => {
    expect(
      esquemaSolicitud.safeParse({ ...validos, objetivo: 'documento' }).success,
    ).toBe(false)
  })
})

describe('esquemaRechazo', () => {
  it('exige una observación', () => {
    expect(esquemaRechazo.safeParse({ observacion: ' ' }).success).toBe(false)
    expect(
      esquemaRechazo.safeParse({ observacion: 'Falta el testimonio.' }).success,
    ).toBe(true)
  })
})
