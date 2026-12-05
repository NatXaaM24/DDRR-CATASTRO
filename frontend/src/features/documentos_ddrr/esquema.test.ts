import { describe, expect, it } from 'vitest'
import { FORMULARIO_VACIO, aEntrada, esquemaDocumentoDdrr } from './esquema'
import { aJson, nombreArchivo } from './exportar'
import type { DocumentoDdrr } from './types'

const validos = {
  ...FORMULARIO_VACIO,
  numero_documento: 'D-2026-0001',
  numero_tramite: 'TR-2026/0042',
  matricula: '3.01.1.01.0000007',
  superficie_m2: '300,5',
  superficie_restante_m2: '120',
  ubicacion: 'Calle Jordán N° 245',
  denominacion: 'Lote 7',
  colindancias: {
    norte: 'Lote 6',
    sur: 'Calle',
    este: 'Lote 8',
    oeste: 'Pasaje',
  },
  catastro_nombre: 'Urbanización Central',
  propietarios: [{ valor: 'Ana Rojas' }],
  restricciones: [{ valor: 'Hipoteca' }],
}

const errorEn = (datos: unknown, campo: string) => {
  const r = esquemaDocumentoDdrr.safeParse(datos)
  return !r.success && r.error.issues.some((i) => i.path[0] === campo)
}

describe('esquemaDocumentoDdrr', () => {
  it('acepta datos válidos', () => {
    expect(esquemaDocumentoDdrr.safeParse(validos).success).toBe(true)
  })

  it('exige superficie mayor que 0', () => {
    expect(errorEn({ ...validos, superficie_m2: '0' }, 'superficie_m2')).toBe(
      true,
    )
  })

  it('la superficie restante no supera la superficie', () => {
    expect(
      errorEn(
        { ...validos, superficie_restante_m2: '300,51' },
        'superficie_restante_m2',
      ),
    ).toBe(true)
    expect(
      errorEn(
        { ...validos, superficie_restante_m2: '300.5' },
        'superficie_restante_m2',
      ),
    ).toBe(false)
  })

  it('valida el formato de la matrícula', () => {
    expect(errorEn({ ...validos, matricula: '3-01-1' }, 'matricula')).toBe(true)
  })

  it('exige al menos un propietario y sin repetidos', () => {
    expect(errorEn({ ...validos, propietarios: [] }, 'propietarios')).toBe(true)
    expect(
      errorEn(
        { ...validos, propietarios: [{ valor: 'Ana' }, { valor: 'ana ' }] },
        'propietarios',
      ),
    ).toBe(true)
  })

  it('convierte el formulario a lo que espera la API', () => {
    const entrada = aEntrada(validos)
    expect(entrada.superficie_m2).toBe('300.5')
    expect(entrada.propietarios).toEqual(['Ana Rojas'])
    expect(entrada.tramites_pendientes).toEqual([])
  })
})

describe('exportar', () => {
  it('genera nombres de archivo seguros', () => {
    expect(nombreArchivo('TR/2026 01', 'pdf')).toBe(
      'documento-ddrr-TR-2026-01.pdf',
    )
  })

  it('exporta el JSON por secciones y sin ids de usuarios', () => {
    const documento: DocumentoDdrr = {
      ...aEntrada(validos),
      id: 'x',
      fecha_registro: '2026-12-05T14:00:00Z',
      registrado_por_id: 'u1',
      actualizado_por_id: null,
      created_at: '2026-12-05T14:00:00Z',
      updated_at: '2026-12-05T14:00:00Z',
    }
    const json = JSON.parse(aJson(documento)) as Record<string, unknown>
    expect(json.catastro).toEqual({
      nombre: 'Urbanización Central',
      propietarios_vigentes: ['Ana Rojas'],
    })
    expect(JSON.stringify(json)).not.toContain('u1')
  })
})
