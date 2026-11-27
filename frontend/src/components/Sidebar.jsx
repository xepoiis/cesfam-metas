import { useNavigate, useLocation } from 'react-router-dom';

function obtenerDatosToken(token) {
    if (!token) return {};
    try {
        const base64Url = token.split('.')[1];
        const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
        const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
        return JSON.parse(new TextDecoder().decode(bytes));
    } catch {
        return {};
    }
}

function obtenerIniciales(nombre) {
    if (!nombre) return 'CS';
    const partes = nombre.trim().split(/\s+/);
    if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
    return (partes[0][0] + partes[1][0]).toUpperCase();
}

export default function Sidebar() {
    const navigate = useNavigate();
    const location = useLocation();
    const rolActual = parseInt(localStorage.getItem('rol'), 10);
    const datosToken = obtenerDatosToken(localStorage.getItem('token'));

    const nombreUsuario = localStorage.getItem('nombre') || datosToken.nombre || 'Funcionario CESFAM';
    const iniciales = obtenerIniciales(nombreUsuario);

    const nombresRoles = {
        1: 'Directora',
        2: 'Jefe de Programa',
        3: 'Gestor de Información',
        4: 'Subdirección',
    };

    const nombreRol = nombresRoles[rolActual] || 'Sin Rol Asignado';

    const cerrarSesion = () => {
        localStorage.removeItem('token');
        localStorage.removeItem('rol');
        localStorage.removeItem('nombre');
        navigate('/');
    };

    const menusPorRol = {
        1: {
            titulo: 'Dirección CESFAM',
            modulos: [
                { ruta: '/directora', icono: 'fa-chart-pie', label: 'Dashboard Ejecutivo' },
                { ruta: '/directora/reportes', icono: 'fa-file-export', label: 'Reportes y Exportación' },
            ],
        },
        2: {
            titulo: 'Gestión Clínica',
            modulos: [
                { ruta: '/jefe-programa', icono: 'fa-heart-pulse', label: 'Mi Programa' },
                { ruta: '/jefe-programa/transversales', icono: 'fa-layer-group', label: 'Programas Transversales' },
                { ruta: '/jefe-programa/extrasistema', icono: 'fa-notes-medical', label: 'Atenciones Extrasistema' },
            ],
        },
        3: {
            titulo: 'Administración Sistema',
            modulos: [
                { ruta: '/gestor', icono: 'fa-users-gear', label: 'Usuarios y Roles' },
                { ruta: '/gestor/parametrizacion', icono: 'fa-sliders', label: 'Metas y Parámetros' },
                { ruta: '/gestor/carga-rem', icono: 'fa-file-excel', label: 'Cargar Planilla REM' },
                { ruta: '/gestor/reportes', icono: 'fa-chart-line', label: 'Reportes Consolidados' },
                { ruta: '/gestor/auditoria', icono: 'fa-shield-halved', label: 'Auditoría de Cambios' },
            ],
        },
        4: {
            titulo: 'Subdirección',
            modulos: [
                { ruta: '/subdireccion', icono: 'fa-file-arrow-up', label: 'Cargar Planilla REM' },
                { ruta: '/subdireccion/parametrizacion', icono: 'fa-sliders', label: 'Metas y Parámetros' },
                { ruta: '/subdireccion/historial', icono: 'fa-clock-rotate-left', label: 'Historial Versiones REM' },
                { ruta: '/subdireccion/reportes', icono: 'fa-chart-column', label: 'Reportes Consolidados' },
            ],
        },
    };

    const menuActivo = menusPorRol[rolActual];

    return (
        <aside className="w-72 bg-sidebar text-teal-50 flex-shrink-0 flex flex-col h-full shadow-xl border-r border-teal-900/60">
            <div className="p-6 border-b border-teal-800/70">
                <div className="flex items-center space-x-3">
                    <div className="w-10 h-10 rounded-xl bg-brand-500/20 border border-brand-500/40 flex items-center justify-center text-teal-200">
                        <i className="fa-solid fa-house-medical text-lg"></i>
                    </div>
                    <div>
                        <span className="block text-base font-extrabold text-white tracking-tight leading-tight">
                            CESFAM Santa Rosa
                        </span>
                        <span className="block text-[11px] font-medium text-teal-300/80 uppercase tracking-wider">
                            Salud Municipal • Temuco
                        </span>
                    </div>
                </div>
            </div>

            <div className="overflow-y-auto flex-grow px-4 py-6 space-y-6">
                {menuActivo && (
                    <div>
                        <p className="text-[11px] font-bold text-teal-400/70 uppercase tracking-widest mb-3 px-3">
                            {menuActivo.titulo}
                        </p>
                        <div className="space-y-1.5">
                            {menuActivo.modulos.map((mod) => {
                                const activo = location.pathname === mod.ruta;
                                return (
                                    <button
                                        key={mod.ruta}
                                        onClick={() => navigate(mod.ruta)}
                                        className={`w-full flex items-center space-x-3 px-3.5 py-2.5 rounded-xl transition-all text-sm font-semibold ${
                                            activo
                                                ? 'bg-brand-500 text-white shadow-md shadow-teal-950/40'
                                                : 'text-teal-100/80 hover:bg-teal-900/60 hover:text-white'
                                        }`}
                                    >
                                        <i className={`fa-solid ${mod.icono} w-5 text-center ${activo ? 'text-white' : 'text-teal-300'}`}></i>
                                        <span>{mod.label}</span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                )}
            </div>

            <div className="p-4 border-t border-teal-800/70 bg-teal-950/30">
                <div className="flex items-center space-x-3 mb-3.5 px-2">
                    <div className="w-10 h-10 rounded-full bg-gradient-to-br from-brand-500 to-teal-700 border border-teal-300/30 flex-shrink-0 flex items-center justify-center text-white font-bold text-sm shadow">
                        {iniciales}
                    </div>
                    <div className="min-w-0">
                        <p className="text-sm font-bold text-white truncate" title={nombreUsuario}>
                            {nombreUsuario}
                        </p>
                        <span className="inline-block text-[11px] font-semibold text-teal-200 bg-teal-800/70 px-2 py-0.5 rounded-md mt-0.5">
                            {nombreRol}
                        </span>
                    </div>
                </div>
                <button
                    onClick={cerrarSesion}
                    className="w-full flex items-center justify-center space-x-2 px-4 py-2.5 bg-teal-900/70 hover:bg-salud-coral text-teal-100 hover:text-white rounded-xl transition-colors text-xs font-bold uppercase tracking-wider"
                >
                    <i className="fa-solid fa-right-from-bracket"></i>
                    <span>Cerrar Sesión</span>
                </button>
            </div>
        </aside>
    );
}