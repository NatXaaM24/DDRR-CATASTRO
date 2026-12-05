import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import {
  useFieldArray,
  useForm,
  type Control,
  type FieldErrors,
  type UseFormRegister,
} from 'react-hook-form'
import { useNavigate } from 'react-router'
import { IconoMas, IconoPapelera } from '../../components/Iconos'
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
import { editarDocumentoDdrr, registrarDocumentoDdrr } from './api'
import {
  FORMULARIO_VACIO,
  aEntrada,
  desdeDocumento,
  esquemaDocumentoDdrr,
  type DatosDocumentoDdrr,
} from './esquema'
import type { DocumentoDdrr } from './types'

type Lista = 'propietarios' | 'restricciones' | 'tramites_pendientes'

function Bloque({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <fieldset className="border-t border-slate-200/80 px-6 py-5 first:border-t-0">
      <legend className="sr-only">{titulo}</legend>
      <h2 className="mb-4 text-sm font-semibold tracking-wide text-marca-800 uppercase">
        {titulo}
      </h2>
      {children}
    </fieldset>
  )
}

function Campo({
  id,
  etiqueta,
  error,
  children,
}: {
  id: string
  etiqueta: string
  error?: string
  children: ReactNode
}) {
  return (
    <div>
      <Etiqueta htmlFor={id}>{etiqueta}</Etiqueta>
      {children}
      <ErrorCampo mensaje={error} />
    </div>
  )
}

// Lista de textos con filas que se añaden y se quitan.
function ListaEditable({
  nombre,
  etiqueta,
  textoAnadir,
  vacio,
  ejemplo,
  control,
  register,
  errors,
}: {
  nombre: Lista
  etiqueta: string
  textoAnadir: string
  vacio: string
  ejemplo: string
  control: Control<DatosDocumentoDdrr>
  register: UseFormRegister<DatosDocumentoDdrr>
  errors: FieldErrors<DatosDocumentoDdrr>
}) {
  const { fields, append, remove } = useFieldArray({ control, name: nombre })
  const errorLista = errors[nombre]

  return (
    <div>
      {fields.length === 0 ? (
        <p className="rounded-lg border border-dashed border-slate-300 px-3.5 py-3 text-sm text-slate-500">
          {vacio}
        </p>
      ) : (
        <ol className="space-y-2">
          {fields.map((fila, i) => {
            const id = `${nombre}-${i}`
            const error = errorLista?.[i]?.valor?.message
            return (
              <li key={fila.id}>
                <div className="flex items-start gap-2">
                  <span className="w-6 shrink-0 pt-2.5 text-right text-sm text-slate-400 tabular-nums">
                    {i + 1}.
                  </span>
                  <div className="min-w-0 flex-1">
                    <label htmlFor={id} className="sr-only">
                      {etiqueta} {i + 1}
                    </label>
                    <input
                      id={id}
                      autoComplete="off"
                      placeholder={ejemplo}
                      aria-invalid={error ? true : undefined}
                      className={clasesCampo}
                      {...register(`${nombre}.${i}.valor`)}
                    />
                    <ErrorCampo mensaje={error} />
                  </div>
                  <Boton
                    variante="fantasma"
                    className="shrink-0 px-2.5"
                    onClick={() => remove(i)}
                    aria-label={`Quitar ${etiqueta.toLowerCase()} ${i + 1}`}
                    title="Quitar fila"
                  >
                    <IconoPapelera className="size-4" />
                  </Boton>
                </div>
              </li>
            )
          })}
        </ol>
      )}
      <ErrorCampo mensaje={errorLista?.message ?? errorLista?.root?.message} />
      <Boton
        variante="secundario"
        className="mt-3 px-3 py-2"
        onClick={() => append({ valor: '' }, { shouldFocus: true })}
        disabled={fields.length >= 50}
      >
        <IconoMas className="size-4" />
        {textoAnadir}
      </Boton>
    </div>
  )
}

export function FormularioDocumentoDdrr({
  documento,
}: {
  documento?: DocumentoDdrr
}) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const edicion = documento !== undefined

  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isDirty },
  } = useForm<DatosDocumentoDdrr>({
    resolver: zodResolver(esquemaDocumentoDdrr),
    defaultValues: documento ? desdeDocumento(documento) : FORMULARIO_VACIO,
  })

  const guardado = useMutation({
    mutationFn: (datos: DatosDocumentoDdrr) =>
      documento
        ? editarDocumentoDdrr(documento.id, aEntrada(datos))
        : registrarDocumentoDdrr(aEntrada(datos)),
    onSuccess: (guardado) => {
      queryClient.setQueryData(
        ['documentos-ddrr', 'detalle', guardado.id],
        guardado,
      )
      void queryClient.invalidateQueries({
        queryKey: ['documentos-ddrr', 'lista'],
      })
      void queryClient.invalidateQueries({ queryKey: ['bitacora'] })
      void navigate(`/registro-ddrr/${guardado.id}`)
    },
  })

  const texto = (
    id: keyof Omit<DatosDocumentoDdrr, Lista | 'colindancias'>,
    etiqueta: string,
    opciones: { placeholder?: string; decimal?: boolean } = {},
  ) => (
    <Campo id={id} etiqueta={etiqueta} error={errors[id]?.message}>
      <input
        id={id}
        autoComplete="off"
        inputMode={opciones.decimal ? 'decimal' : undefined}
        placeholder={opciones.placeholder}
        aria-invalid={errors[id] ? true : undefined}
        className={clasesCampo}
        {...register(id)}
      />
    </Campo>
  )

  const lado = (
    id: keyof DatosDocumentoDdrr['colindancias'],
    etiqueta: string,
  ) => (
    <Campo
      id={`colindancia-${id}`}
      etiqueta={etiqueta}
      error={errors.colindancias?.[id]?.message}
    >
      <input
        id={`colindancia-${id}`}
        autoComplete="off"
        aria-invalid={errors.colindancias?.[id] ? true : undefined}
        className={clasesCampo}
        {...register(`colindancias.${id}`)}
      />
    </Campo>
  )

  const propsLista = { control, register, errors }

  return (
    <form onSubmit={handleSubmit((datos) => guardado.mutate(datos))} noValidate>
      <Tarjeta className="overflow-hidden">
        <Bloque titulo="Cabecera">
          <div className="grid gap-4 sm:grid-cols-[1fr_1fr_14rem]">
            {texto('numero_documento', 'Documento (Nro.)', {
              placeholder: 'D-2026-0001',
            })}
            {texto('numero_tramite', 'Trámite (Nro.)', {
              placeholder: 'TR-2026/0042',
            })}
            <div
              aria-label="Recuadro reservado"
              className="flex min-h-24 items-center justify-center rounded-lg border-2 border-dashed border-slate-300 bg-slate-50 text-xs text-slate-400 sm:row-span-1"
            >
              Recuadro reservado
            </div>
          </div>
        </Bloque>

        <Bloque titulo="Inmueble">
          <div className="grid gap-4 sm:grid-cols-3">
            {texto('matricula', 'Matrícula Nro.', {
              placeholder: '3.01.1.01.0001234',
            })}
            {texto('superficie_m2', 'Superficie (m²)', { decimal: true })}
            {texto('superficie_restante_m2', 'Superficie restante (m²)', {
              decimal: true,
            })}
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {texto('ubicacion', 'Ubicación')}
            {texto('denominacion', 'Denominación')}
          </div>
        </Bloque>

        <Bloque titulo="Colindancias">
          <div className="grid gap-4 sm:grid-cols-2">
            {lado('norte', 'Norte')}
            {lado('sur', 'Sur')}
            {lado('este', 'Este')}
            {lado('oeste', 'Oeste')}
          </div>
        </Bloque>

        <Bloque titulo="Catastro">
          {texto('catastro_nombre', 'Nombre')}
          <p className="mt-5 mb-2 text-sm font-medium text-slate-700">
            Propietarios vigentes
          </p>
          <ListaEditable
            nombre="propietarios"
            etiqueta="Propietario"
            textoAnadir="Añadir propietario"
            vacio="Añade al menos un propietario."
            ejemplo="Nombre completo"
            {...propsLista}
          />
        </Bloque>

        <Bloque titulo="Restricciones vigentes">
          <ListaEditable
            nombre="restricciones"
            etiqueta="Restricción"
            textoAnadir="Añadir restricción"
            vacio="Sin restricciones vigentes."
            ejemplo="Hipoteca"
            {...propsLista}
          />
        </Bloque>

        <Bloque titulo="Trámites pendientes">
          <ListaEditable
            nombre="tramites_pendientes"
            etiqueta="Trámite"
            textoAnadir="Añadir trámite"
            vacio="Sin trámites pendientes."
            ejemplo="Descripción del trámite"
            {...propsLista}
          />
        </Bloque>

        <div className="space-y-4 border-t border-slate-200/80 bg-slate-50/60 px-6 py-4">
          {guardado.isError && (
            <Aviso tipo="error">
              {guardado.error instanceof ErrorApi
                ? guardado.error.message
                : 'No se pudo guardar el documento.'}
            </Aviso>
          )}
          <div className="flex flex-wrap justify-end gap-2">
            <Boton
              variante="secundario"
              onClick={() =>
                void navigate(
                  documento
                    ? `/registro-ddrr/${documento.id}`
                    : '/registro-ddrr',
                )
              }
            >
              Cancelar
            </Boton>
            <Boton
              type="submit"
              disabled={guardado.isPending || (edicion && !isDirty)}
            >
              {guardado.isPending && <Girador className="size-4" />}
              {edicion ? 'Guardar cambios' : 'Registrar documento'}
            </Boton>
          </div>
        </div>
      </Tarjeta>
    </form>
  )
}
