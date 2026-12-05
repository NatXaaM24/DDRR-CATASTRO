import { z } from 'zod'
import type { DocumentoDdrr, DocumentoDdrrEntrada } from './types'

// Las mismas reglas que valida el backend (DocumentoDdrrEntrada).
export const PATRON_MATRICULA = /^\d\.\d{2}\.\d\.\d{2}\.\d{7}$/
const PATRON_NUMERO = /^[A-Za-z0-9][A-Za-z0-9\-/]{0,29}$/
const PATRON_SUPERFICIE = /^\d{1,10}([.,]\d{1,2})?$/

const numero = (nombre: string) =>
  z
    .string()
    .trim()
    .regex(PATRON_NUMERO, `${nombre}: letras, números, guiones o barras.`)

const texto = (max: number, mensaje: string) =>
  z.string().trim().min(1, mensaje).max(max, `Máximo ${max} caracteres.`)

const superficie = z
  .string()
  .trim()
  .regex(PATRON_SUPERFICIE, 'Número con hasta 2 decimales.')

// React Hook Form maneja las filas de una lista como objetos.
const filas = (max: number, mensaje: string) =>
  z
    .array(z.object({ valor: texto(max, mensaje) }))
    .max(50, 'Máximo 50 filas.')
    .refine(
      (lista) =>
        new Set(lista.map((f) => f.valor.trim().toLocaleLowerCase())).size ===
        lista.length,
      'Hay filas repetidas.',
    )

export const aNumero = (valor: string) => Number(valor.replace(',', '.'))

export const esquemaDocumentoDdrr = z
  .object({
    numero_documento: numero('Documento'),
    numero_tramite: numero('Trámite'),
    matricula: z
      .string()
      .trim()
      .regex(PATRON_MATRICULA, 'Formato 3.01.1.01.0001234.'),
    superficie_m2: superficie.refine(
      (v) => aNumero(v) > 0,
      'Debe ser mayor que 0.',
    ),
    superficie_restante_m2: superficie,
    ubicacion: texto(300, 'Escribe la ubicación.'),
    denominacion: texto(200, 'Escribe la denominación.'),
    colindancias: z.object({
      norte: texto(300, 'Escribe la colindancia norte.'),
      sur: texto(300, 'Escribe la colindancia sur.'),
      este: texto(300, 'Escribe la colindancia este.'),
      oeste: texto(300, 'Escribe la colindancia oeste.'),
    }),
    catastro_nombre: texto(200, 'Escribe el nombre en Catastro.'),
    propietarios: filas(200, 'Escribe el nombre o quita la fila.').min(
      1,
      'Añade al menos un propietario.',
    ),
    restricciones: filas(300, 'Escribe la restricción o quita la fila.'),
    tramites_pendientes: filas(300, 'Escribe el trámite o quita la fila.'),
  })
  .refine(
    (d) =>
      !PATRON_SUPERFICIE.test(d.superficie_m2) ||
      !PATRON_SUPERFICIE.test(d.superficie_restante_m2) ||
      aNumero(d.superficie_restante_m2) <= aNumero(d.superficie_m2),
    {
      message: 'No puede superar la superficie.',
      path: ['superficie_restante_m2'],
    },
  )

export type DatosDocumentoDdrr = z.infer<typeof esquemaDocumentoDdrr>

export const FORMULARIO_VACIO: DatosDocumentoDdrr = {
  numero_documento: '',
  numero_tramite: '',
  matricula: '',
  superficie_m2: '',
  superficie_restante_m2: '',
  ubicacion: '',
  denominacion: '',
  colindancias: { norte: '', sur: '', este: '', oeste: '' },
  catastro_nombre: '',
  propietarios: [{ valor: '' }],
  restricciones: [],
  tramites_pendientes: [],
}

const aFilas = (lista: string[]) => lista.map((valor) => ({ valor }))
const deFilas = (lista: { valor: string }[]) => lista.map((f) => f.valor.trim())

export function desdeDocumento(d: DocumentoDdrr): DatosDocumentoDdrr {
  return {
    numero_documento: d.numero_documento,
    numero_tramite: d.numero_tramite,
    matricula: d.matricula,
    superficie_m2: d.superficie_m2,
    superficie_restante_m2: d.superficie_restante_m2,
    ubicacion: d.ubicacion,
    denominacion: d.denominacion,
    colindancias: { ...d.colindancias },
    catastro_nombre: d.catastro_nombre,
    propietarios: aFilas(d.propietarios),
    restricciones: aFilas(d.restricciones),
    tramites_pendientes: aFilas(d.tramites_pendientes),
  }
}

export function aEntrada(d: DatosDocumentoDdrr): DocumentoDdrrEntrada {
  return {
    ...d,
    superficie_m2: d.superficie_m2.replace(',', '.'),
    superficie_restante_m2: d.superficie_restante_m2.replace(',', '.'),
    propietarios: deFilas(d.propietarios),
    restricciones: deFilas(d.restricciones),
    tramites_pendientes: deFilas(d.tramites_pendientes),
  }
}
