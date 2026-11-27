import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Login from './pages/Login';
import ProtectedRoute from './components/ProtectedRoute';
import Layout from './components/Layout';
import DashboardDirectora from './pages/directora/DashboardDirectora';
import ReportesDirectora from './pages/directora/ReportesDirectora';
import AuditoriaDirectora from './pages/directora/AuditoriaDirectora';
import PanelJefe from './pages/jefe_programa/PanelJefe';
import TransversalesJefe from './pages/jefe_programa/TransversalesJefe';
import ExtrasistemaJefe from './pages/jefe_programa/ExtrasistemaJefe';
import PanelGestor from './pages/gestor/PanelGestor';
import ParametrizacionMetas from './pages/gestor/ParametrizacionMetas';
import CargaGestor from './pages/gestor/CargaGestor';
import PanelSubdireccion from './pages/subdireccion/PanelSubdireccion';
import ParametrizacionSubdireccion from './pages/subdireccion/ParametrizacionSubdireccion';
import ReportesSubdireccion from './pages/subdireccion/ReportesSubdireccion';
import HistorialREM from './pages/subdireccion/HistorialREM';

export default function App() {
    return (
        <BrowserRouter>
            <Routes>
                <Route path="/" element={<Login />} />

                <Route element={<Layout />}>
                    <Route element={<ProtectedRoute rolesPermitidos={[1]} />}>
                        <Route path="/directora" element={<DashboardDirectora />} />
                        <Route path="/directora/reportes" element={<ReportesDirectora />} />
                    </Route>

                    <Route element={<ProtectedRoute rolesPermitidos={[2]} />}>
                        <Route path="/jefe-programa" element={<PanelJefe />} />
                        <Route path="/jefe-programa/transversales" element={<TransversalesJefe />} />
                        <Route path="/jefe-programa/extrasistema" element={<ExtrasistemaJefe />} />
                    </Route>

                    <Route element={<ProtectedRoute rolesPermitidos={[3]} />}>
                        <Route path="/gestor" element={<PanelGestor />} />
                        <Route path="/gestor/parametrizacion" element={<ParametrizacionMetas />} />
                        <Route path="/gestor/carga-rem" element={<CargaGestor />} />
                        <Route path="/gestor/reportes" element={<ReportesSubdireccion />} />
                        <Route path="/gestor/auditoria" element={<AuditoriaDirectora />} />
                    </Route>

                    <Route element={<ProtectedRoute rolesPermitidos={[4]} />}>
                        <Route path="/subdireccion" element={<PanelSubdireccion />} />
                        <Route path="/subdireccion/parametrizacion" element={<ParametrizacionSubdireccion />} />
                        <Route path="/subdireccion/historial" element={<HistorialREM />} />
                        <Route path="/subdireccion/reportes" element={<ReportesSubdireccion />} />
                    </Route>
                </Route>
            </Routes>
        </BrowserRouter>
    );
}