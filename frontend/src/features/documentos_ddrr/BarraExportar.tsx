import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import {
  IconoCompartir,
  IconoDescargar,
  IconoImprimir,
} from '../../components/Iconos'
import { Aviso, Boton, Girador } from '../../components/ui'
import { ErrorApi } from '../../lib/api'
import { exportarPdf } from './api'
import {
  aJson,
  compartirArchivo,
  crearArchivo,
  descargar,
  nombreArchivo,
  type Formato,
} from './exportar'
import type { DocumentoDdrr } from './types'

type Accion = { tipo: 'descargar' | 'compartir'; formato: Formato }

// Imprimir, exportar (PDF del servidor o JSON) y compartir el archivo.
export function BarraExportar({ documento }: { documento: DocumentoDdrr }) {
  const [aviso, setAviso] = useState<string | null>(null)

  const archivo = async (formato: Formato): Promise<File> => {
    const nombre = nombreArchivo(documento.numero_documento, formato)
    const contenido =
      formato === 'pdf' ? await exportarPdf(documento.id) : aJson(documento)
    return crearArchivo(contenido, nombre, formato)
  }

  const accion = useMutation({
    mutationFn: async ({ tipo, formato }: Accion) => {
      setAviso(null)
      const generado = await archivo(formato)
      if (tipo === 'descargar') return descargar(generado)
      const resultado = await compartirArchivo(
        generado,
        `Documento DDRR ${documento.numero_documento}`,
      )
      if (resultado === 'no_disponible') {
        descargar(generado)
        setAviso(
          'Este navegador no permite compartir archivos: se descargó para que lo envíes.',
        )
      }
    },
  })

  const ocupado = (a: Accion) =>
    accion.isPending &&
    accion.variables.tipo === a.tipo &&
    accion.variables.formato === a.formato

  const boton = (a: Accion, texto: string) => (
    <Boton
      variante="secundario"
      className="px-3 py-2"
      onClick={() => accion.mutate(a)}
      disabled={accion.isPending}
    >
      {ocupado(a) ? (
        <Girador className="size-4" />
      ) : a.tipo === 'descargar' ? (
        <IconoDescargar className="size-4" />
      ) : (
        <IconoCompartir className="size-4" />
      )}
      {texto}
    </Boton>
  )

  return (
    <div className="mb-6 space-y-3 print:hidden">
      <div className="flex flex-wrap gap-2">
        <Boton
          variante="secundario"
          className="px-3 py-2"
          onClick={() => window.print()}
        >
          <IconoImprimir className="size-4" />
          Imprimir
        </Boton>
        {boton({ tipo: 'descargar', formato: 'pdf' }, 'PDF')}
        {boton({ tipo: 'descargar', formato: 'json' }, 'JSON')}
        {boton({ tipo: 'compartir', formato: 'pdf' }, 'Compartir PDF')}
        {boton({ tipo: 'compartir', formato: 'json' }, 'Compartir JSON')}
      </div>
      {accion.isError && (
        <Aviso tipo="error">
          {accion.error instanceof ErrorApi
            ? accion.error.message
            : 'No se pudo exportar o compartir el documento.'}
        </Aviso>
      )}
      {aviso && <Aviso tipo="exito">{aviso}</Aviso>}
    </div>
  )
}
