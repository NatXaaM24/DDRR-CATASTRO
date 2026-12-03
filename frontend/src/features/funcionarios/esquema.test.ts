import { describe, expect, it } from 'vitest'
import { esquemaFuncionario } from './esquema'

const validos = {
  nombre_completo: 'Ana Rojas',
  username: 'ana.rojas',
  rol: 'funcionario',
  password: 'clave-segura-1',
  confirmacion: 'clave-segura-1',
}

describe('esquemaFuncionario', () => {
  it('acepta datos válidos', () => {
    expect(esquemaFuncionario.safeParse(validos).success).toBe(true)
  })

  it('rechaza usuarios con mayúsculas o espacios', () => {
    expect(
      esquemaFuncionario.safeParse({ ...validos, username: 'Ana Rojas' })
        .success,
    ).toBe(false)
  })

  it('exige al menos 10 caracteres de contraseña', () => {
    const r = esquemaFuncionario.safeParse({
      ...validos,
      password: 'corta',
      confirmacion: 'corta',
    })
    expect(r.success).toBe(false)
  })

  it('exige que la confirmación coincida', () => {
    const r = esquemaFuncionario.safeParse({
      ...validos,
      confirmacion: 'otra-clave-99',
    })
    expect(r.success).toBe(false)
    if (!r.success) expect(r.error.issues[0].path).toEqual(['confirmacion'])
  })
})
