import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { IconoAlerta, IconoMas } from '../../components/Iconos'
import {
  Aviso,
  Boton,
  ErrorCampo,
  Etiqueta,
  Girador,
} from '../../components/ui'
import { clasesCampo } from '../../components/estilos'
import { ErrorApi } from '../../lib/api'
import { obtenerPartida, obtenerPredio } from '../ddrr_catastro/api'
import { listarCampos, solicitarModificacion } from './api'
import { esquemaSolicitud, type DatosSolicitud } from './esquema'
import {
  NOMBRES_IDENTIFICADOR,
  NOMBRES_OBJETIVO,
  type ObjetivoModificacion,
} from './types'
import { useInvalidarModificaciones } from './useInvalidarModificaciones'

const VACIO: DatosSolicitud = {
  objetivo: 'partida',
  identificador: '',
  campo: '',
  valor_propuesto: '',
  motivo: '',
}

// Valor actual del dato, para que el funcionario lo vea antes de proponer otro.
function useValorActual(
  objetivo: ObjetivoModificacion,
  identificador: string,
  campo: string,
) {
  const consulta = useQuery({
    queryKey:
      objetivo === 'partida'
        ? ['ddrr', 'partida', identificador]
        : ['catastro', 'predio', identificador],
    queryFn: (): Promise<object> =>
      objetivo === 'partida'
        ? obtenerPartida(identificador)
        : obtenerPredio(identificador),
    enabled: identificador !== '',
  })
  const registro: object | undefined = consulta.data
  const valor =
    registro && campo ? (registro as Record<string, unknown>)[campo] : undefined
  return {
    valor: typeof valor === 'string' ? valor : undefined,
    noExiste:
      consulta.error instanceof ErrorApi && consulta.error.status === 404,
    cargando: consulta.isFetching,
  }
}

export function FormularioSolicitud({ documentoId }: { documentoId: string }) {
  const invalidar = useInvalidarModificaciones()
  // Se consulta el registro al salir del campo, no en cada tecla.
  const [consultado, setConsultado] = useState('')

  const campos = useQuery({
    queryKey: ['modificaciones', 'campos'],
    queryFn: listarCampos,
    staleTime: Infinity,
  })

  const {
    register,
    handleSubmit,
    reset,
    control,
    setValue,
    formState: { errors },
  } = useForm<DatosSolicitud>({
    resolver: zodResolver(esquemaSolicitud),
    defaultValues: VACIO,
  })

  const objetivo = useWatch({ control, name: 'objetivo' })
  const campo = useWatch({ control, name: 'campo' })
  const opciones = (campos.data ?? []).filter((c) => c.objetivo === objetivo)
  const elegido = opciones.find((c) => c.campo === campo)
  const actual = useValorActual(objetivo, consultado, campo)

  const solicitud = useMutation({
    mutationFn: (datos: DatosSolicitud) =>
      solicitarModificacion({ ...datos, documento_id: documentoId }),
    onSuccess: () => {
      reset(VACIO)
      setConsultado('')
      invalidar()
    },
  })

  let mensajeError: string | null = null
  if (solicitud.error instanceof ErrorApi)
    mensajeError = solicitud.error.message
  else if (solicitud.error) mensajeError = 'Ocurrió un error inesperado.'

  const identificadorRegistro = register('identificador')
  const objetivoRegistro = register('objetivo')

  return (
    <form
      onSubmit={handleSubmit((datos) => solicitud.mutate(datos))}
      noValidate
      className="space-y-4"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Etiqueta htmlFor="sol-objetivo">Registro</Etiqueta>
          <select
            id="sol-objetivo"
            className={clasesCampo}
            {...objetivoRegistro}
            onChange={(e) => {
              void objetivoRegistro.onChange(e)
              // Los campos de una partida y de un predio son distintos.
              setValue('campo', '')
              setConsultado('')
            }}
          >
            {(['partida', 'predio'] as const).map((o) => (
              <option key={o} value={o}>
                {NOMBRES_OBJETIVO[o]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <Etiqueta htmlFor="sol-identificador">
            {NOMBRES_IDENTIFICADOR[objetivo]}
          </Etiqueta>
          <input
            id="sol-identificador"
            autoComplete="off"
            aria-invalid={errors.identificador ? true : undefined}
            className={clasesCampo}
            {...identificadorRegistro}
            onBlur={(e) => {
              void identificadorRegistro.onBlur(e)
              setConsultado(e.target.value.trim())
            }}
          />
          <ErrorCampo
            mensaje={
              errors.identificador?.message ??
              (actual.noExiste ? 'No existe ese registro.' : undefined)
            }
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Etiqueta htmlFor="sol-campo">Dato a cambiar</Etiqueta>
          <select
            id="sol-campo"
            aria-invalid={errors.campo ? true : undefined}
            className={clasesCampo}
            disabled={campos.isPending}
            {...register('campo')}
          >
            <option value="">Elige…</option>
            {opciones.map((c) => (
              <option key={c.campo} value={c.campo}>
                {c.etiqueta}
              </option>
            ))}
          </select>
          <ErrorCampo mensaje={errors.campo?.message} />
        </div>
        <div>
          <Etiqueta htmlFor="sol-valor">Valor correcto</Etiqueta>
          <input
            id="sol-valor"
            type={elegido?.tipo === 'fecha' ? 'date' : 'text'}
            inputMode={elegido?.tipo === 'decimal' ? 'decimal' : undefined}
            autoComplete="off"
            aria-invalid={errors.valor_propuesto ? true : undefined}
            className={clasesCampo}
            {...register('valor_propuesto')}
          />
          <ErrorCampo mensaje={errors.valor_propuesto?.message} />
        </div>
      </div>

      {(actual.cargando || actual.valor !== undefined) && (
        <p className="text-sm text-slate-600">
          Valor actual:{' '}
          {actual.cargando ? (
            <Girador className="inline size-3.5 text-marca-600" />
          ) : (
            <strong className="text-slate-900">{actual.valor}</strong>
          )}
        </p>
      )}

      {elegido?.afecta_ddrr && (
        <p className="flex items-start gap-2 rounded-lg bg-amber-50 px-3.5 py-2.5 text-sm text-amber-800 ring-1 ring-amber-200 ring-inset">
          <IconoAlerta className="mt-px size-4 shrink-0" />
          Este cambio afecta datos de Derechos Reales: solo se aplicará si el
          encargado lo aprueba.
        </p>
      )}

      <div>
        <Etiqueta htmlFor="sol-motivo">Motivo</Etiqueta>
        <textarea
          id="sol-motivo"
          rows={3}
          placeholder="Qué dice el documento y por qué el dato registrado no es correcto."
          aria-invalid={errors.motivo ? true : undefined}
          className={clasesCampo}
          {...register('motivo')}
        />
        <ErrorCampo mensaje={errors.motivo?.message} />
      </div>

      {mensajeError && <Aviso tipo="error">{mensajeError}</Aviso>}
      {solicitud.isSuccess && (
        <Aviso tipo="exito">
          Solicitud enviada. El encargado recibió el aviso para revisarla.
        </Aviso>
      )}

      <Boton type="submit" disabled={solicitud.isPending}>
        {solicitud.isPending ? (
          <Girador className="size-4" />
        ) : (
          <IconoMas className="size-4" />
        )}
        {solicitud.isPending ? 'Enviando…' : 'Enviar solicitud'}
      </Boton>
    </form>
  )
}
