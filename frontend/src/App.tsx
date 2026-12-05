import { Navigate, Route, Routes } from 'react-router'
import { DisenoApp } from './components/DisenoApp'
import { LoginPage } from './features/auth/LoginPage'
import { RequiereRol } from './features/auth/RequiereRol'
import { RutaProtegida } from './features/auth/RutaProtegida'
import { PaginaInicio } from './features/auth/inicio/PaginaInicio'
import { PaginaBitacora } from './features/bitacora/PaginaBitacora'
import { PaginaDashboard } from './features/dashboard/PaginaDashboard'
import { PaginaConsultas } from './features/ddrr_catastro/PaginaConsultas'
import { PaginaDocumentos } from './features/documentos/PaginaDocumentos'
import {
  PaginaDocumentoDdrr,
  PaginaDocumentosDdrr,
  PaginaEditarDocumentoDdrr,
  PaginaNuevoDocumentoDdrr,
} from './features/documentos_ddrr/PaginasDocumentoDdrr'
import { VisorDocumento } from './features/documentos/VisorDocumento'
import { PaginaFuncionarios } from './features/funcionarios/PaginaFuncionarios'
import { PaginaModificaciones } from './features/modificaciones/PaginaModificaciones'

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<RutaProtegida />}>
        <Route element={<DisenoApp />}>
          <Route path="/" element={<PaginaInicio />} />
          <Route path="/documentos" element={<PaginaDocumentos />} />
          <Route path="/documentos/:id" element={<VisorDocumento />} />
          <Route path="/ddrr-catastro" element={<PaginaConsultas />} />
          <Route path="/modificaciones" element={<PaginaModificaciones />} />
          <Route path="/registro-ddrr" element={<PaginaDocumentosDdrr />} />
          <Route path="/registro-ddrr/:id" element={<PaginaDocumentoDdrr />} />
          <Route element={<RequiereRol roles={['encargado']} />}>
            <Route path="/panel" element={<PaginaDashboard />} />
            <Route
              path="/registro-ddrr/nuevo"
              element={<PaginaNuevoDocumentoDdrr />}
            />
            <Route
              path="/registro-ddrr/:id/editar"
              element={<PaginaEditarDocumentoDdrr />}
            />
            <Route path="/funcionarios" element={<PaginaFuncionarios />} />
            <Route path="/bitacora" element={<PaginaBitacora />} />
          </Route>
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
