import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { IconoMas } from '../../components/Iconos'
import {
  Aviso,
  Boton,
  ErrorCampo,
  Etiqueta,
  Girador,
  Tarjeta,
} from '../../components/ui'
import { clasesCampo } from '../../components/estilos'
import { ErrorApi } from '../../lib/api'
import { crearFuncionario } from './api'
import { esquemaFuncionario, type DatosFuncionario } from './esquema'
import { NOMBRES_ROL } from './types'

const CAMPOS_TEXTO = [
  {
    id: 'nombre_completo',
    etiqueta: 'Nombre completo',
    tipo: 'text',
    auto: 'name',
  },
  { id: 'username', etiqueta: 'Usuario', tipo: 'text', auto: 'off' },
  {
    id: 'password',
    etiqueta: 'Contraseña',
    tipo: 'password',
    auto: 'new-password',
  },
  {
    id: 'confirmacion',
    etiqueta: 'Repite la contraseña',
    tipo: 'password',
    auto: 'new-password',
  },
] as const

export function FormularioFuncionario() {
  const queryClient = useQueryClient()
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<DatosFuncionario>({
    resolver: zodResolver(esquemaFuncionario),
    defaultValues: { rol: 'funcionario' },
  })

  const creacion = useMutation({
    // La confirmación solo se valida aquí: no se envía al servidor.
    mutationFn: ({
      nombre_completo,
      username,
      rol,
      password,
    }: DatosFuncionario) =>
      crearFuncionario({ nombre_completo, username, rol, password }),
    onSuccess: () => {
      reset({ rol: 'funcionario' })
      void queryClient.invalidateQueries({ queryKey: ['funcionarios'] })
      void queryClient.invalidateQueries({ queryKey: ['bitacora'] })
    },
  })

  let mensajeError: string | null = null
  if (creacion.error instanceof ErrorApi) mensajeError = creacion.error.message
  else if (creacion.error) mensajeError = 'Ocurrió un error inesperado.'

  return (
    <Tarjeta className="p-6">
      <h2 className="text-base font-semibold text-slate-900">Nuevo usuario</h2>
      <p className="mt-1 text-sm text-slate-500">
        Deberá registrar su huella o llave de seguridad en su primer ingreso.
      </p>

      <form
        onSubmit={handleSubmit((datos) => creacion.mutate(datos))}
        noValidate
        className="mt-6 space-y-4"
      >
        {CAMPOS_TEXTO.map(({ id, etiqueta, tipo, auto }) => (
          <div key={id}>
            <Etiqueta htmlFor={`nuevo-${id}`}>{etiqueta}</Etiqueta>
            <input
              id={`nuevo-${id}`}
              type={tipo}
              autoComplete={auto}
              aria-invalid={errors[id] ? true : undefined}
              className={clasesCampo}
              {...register(id)}
            />
            <ErrorCampo mensaje={errors[id]?.message} />
          </div>
        ))}

        <div>
          <Etiqueta htmlFor="nuevo-rol">Rol</Etiqueta>
          <select
            id="nuevo-rol"
            aria-invalid={errors.rol ? true : undefined}
            className={clasesCampo}
            {...register('rol')}
          >
            {(['funcionario', 'encargado'] as const).map((rol) => (
              <option key={rol} value={rol}>
                {NOMBRES_ROL[rol]}
              </option>
            ))}
          </select>
          <ErrorCampo mensaje={errors.rol?.message} />
        </div>

        {mensajeError && <Aviso tipo="error">{mensajeError}</Aviso>}
        {creacion.isSuccess && (
          <Aviso tipo="exito">
            Usuario <strong>{creacion.data.username}</strong> creado.
          </Aviso>
        )}

        <Boton type="submit" ancho disabled={creacion.isPending}>
          {creacion.isPending ? (
            <Girador className="size-4" />
          ) : (
            <IconoMas className="size-4" />
          )}
          {creacion.isPending ? 'Creando…' : 'Crear usuario'}
        </Boton>
      </form>
    </Tarjeta>
  )
}
