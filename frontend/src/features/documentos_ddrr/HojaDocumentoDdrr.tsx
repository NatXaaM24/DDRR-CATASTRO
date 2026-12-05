import type { ReactNode } from 'react'
import { formatearDia, formatearHora } from '../../lib/fechas'
import type { DocumentoDdrr } from './types'

function metros(valor: string): string {
  return `${Number(valor).toLocaleString('es-BO', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} m²`
}

function Seccion({
  titulo,
  children,
}: {
  titulo: string
  children: ReactNode
}) {
  return (
    <section className="mt-6 break-inside-avoid print:mt-4">
      <h2 className="border-b border-slate-300 pb-1 text-sm font-semibold tracking-wide text-marca-800 uppercase print:text-black">
        {titulo}
      </h2>
      {children}
    </section>
  )
}

function Filas({ pares }: { pares: [string, string][] }) {
  return (
    <dl className="mt-2 divide-y divide-slate-200 rounded-lg ring-1 ring-slate-200 print:rounded-none">
      {pares.map(([etiqueta, valor]) => (
        <div key={etiqueta} className="grid grid-cols-[11rem_1fr] text-sm">
          <dt className="bg-slate-50 px-3 py-2 font-medium text-slate-600 print:bg-transparent">
            {etiqueta}
          </dt>
          <dd className="px-3 py-2 break-words text-slate-900">{valor}</dd>
        </div>
      ))}
    </dl>
  )
}

function Lista({ valores, vacio }: { valores: string[]; vacio: string }) {
  if (valores.length === 0)
    return <p className="mt-2 text-sm text-slate-500 italic">{vacio}</p>
  return (
    <ol className="mt-2 list-decimal space-y-1 pl-6 text-sm text-slate-900">
      {valores.map((v) => (
        <li key={v}>{v}</li>
      ))}
    </ol>
  )
}

// El formulario en modo lectura, con el mismo orden que el impreso y el PDF.
export function HojaDocumentoDdrr({
  documento: d,
}: {
  documento: DocumentoDdrr
}) {
  return (
    <article className="rounded-2xl bg-white p-6 shadow-xs ring-1 ring-slate-200/80 sm:p-8 print:rounded-none print:p-0 print:shadow-none print:ring-0">
      <header>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">
          Derechos Reales — Registro de inmueble
        </h1>
        <p className="mt-1 text-xs text-slate-500">
          Registrado el{' '}
          <span className="capitalize">{formatearDia(d.fecha_registro)}</span>,{' '}
          {formatearHora(d.fecha_registro)} (
          <time dateTime={d.fecha_registro}>{d.fecha_registro}</time>)
        </p>
      </header>

      <Seccion titulo="Cabecera">
        <div className="mt-2 grid gap-4 sm:grid-cols-[1fr_14rem] print:grid-cols-[1fr_14rem]">
          <Filas
            pares={[
              ['Documento Nro.', d.numero_documento],
              ['Trámite Nro.', d.numero_tramite],
            ]}
          />
          <div className="mt-2 flex min-h-24 items-center justify-center rounded-lg border-2 border-dashed border-slate-300 text-xs text-slate-400">
            Recuadro reservado
          </div>
        </div>
      </Seccion>

      <Seccion titulo="Inmueble">
        <Filas
          pares={[
            ['Matrícula Nro.', d.matricula],
            ['Superficie', metros(d.superficie_m2)],
            ['Superficie restante', metros(d.superficie_restante_m2)],
            ['Ubicación', d.ubicacion],
            ['Denominación', d.denominacion],
          ]}
        />
      </Seccion>

      <Seccion titulo="Colindancias">
        <Filas
          pares={[
            ['Norte', d.colindancias.norte],
            ['Sur', d.colindancias.sur],
            ['Este', d.colindancias.este],
            ['Oeste', d.colindancias.oeste],
          ]}
        />
      </Seccion>

      <Seccion titulo="Catastro">
        <Filas pares={[['Nombre', d.catastro_nombre]]} />
        <h3 className="mt-3 text-sm font-medium text-slate-700">
          Propietarios vigentes
        </h3>
        <Lista valores={d.propietarios} vacio="Sin propietarios." />
      </Seccion>

      <Seccion titulo="Restricciones vigentes">
        <Lista valores={d.restricciones} vacio="Sin restricciones vigentes." />
      </Seccion>

      <Seccion titulo="Trámites pendientes">
        <Lista
          valores={d.tramites_pendientes}
          vacio="Sin trámites pendientes."
        />
      </Seccion>
    </article>
  )
}
