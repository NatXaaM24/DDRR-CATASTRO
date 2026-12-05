import { z } from 'zod'

// Las mismas reglas de forma que valida el backend (SolicitudCrear). El valor
// propuesto se valida además en el servidor según el tipo del dato.
export const esquemaSolicitud = z.object({
  objetivo: z.enum(['partida', 'predio'], { message: 'Elige el registro.' }),
  identificador: z
    .string()
    .trim()
    .min(1, 'Escribe el identificador.')
    .max(30, 'Máximo 30 caracteres.'),
  campo: z.string().min(1, 'Elige el dato a cambiar.'),
  valor_propuesto: z
    .string()
    .trim()
    .min(1, 'Escribe el valor correcto.')
    .max(300, 'Máximo 300 caracteres.'),
  motivo: z
    .string()
    .trim()
    .min(10, 'Explica el motivo (mínimo 10 caracteres).')
    .max(1000, 'Máximo 1000 caracteres.'),
})

export type DatosSolicitud = z.infer<typeof esquemaSolicitud>

export const esquemaRechazo = z.object({
  observacion: z
    .string()
    .trim()
    .min(5, 'Indica el motivo del rechazo (mínimo 5 caracteres).')
    .max(1000, 'Máximo 1000 caracteres.'),
})
