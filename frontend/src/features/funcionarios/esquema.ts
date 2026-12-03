import { z } from 'zod'

// Las mismas reglas que valida el backend (FuncionarioCrear).
export const esquemaFuncionario = z
  .object({
    nombre_completo: z
      .string()
      .trim()
      .min(1, 'Escribe el nombre completo.')
      .max(150, 'Máximo 150 caracteres.'),
    username: z
      .string()
      .trim()
      .min(3, 'Mínimo 3 caracteres.')
      .max(50, 'Máximo 50 caracteres.')
      .regex(
        /^[a-z0-9._-]+$/,
        'Solo minúsculas, números, punto, guion y guion bajo.',
      ),
    rol: z.enum(['funcionario', 'encargado'], { message: 'Elige un rol.' }),
    password: z
      .string()
      .min(10, 'Mínimo 10 caracteres.')
      .max(128, 'Máximo 128 caracteres.'),
    confirmacion: z.string(),
  })
  .refine((datos) => datos.password === datos.confirmacion, {
    message: 'Las contraseñas no coinciden.',
    path: ['confirmacion'],
  })

export type DatosFuncionario = z.infer<typeof esquemaFuncionario>
