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
    if (!nombre) return 'US';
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
                { ruta: '/directora', icono: 'fa-chart-pie', label: 'Dashboard Global' },
                { ruta: '/directora/reportes', icono: 'fa-file-export', label: 'Reportes y Exportación' },
            ],
        },
        2: {
            titulo: 'Gestión Clínica',
            modulos: [
                { ruta: '/jefe-programa', icono: 'fa-heart-pulse', label: 'Mi Programa' },
                { ruta: '/jefe-programa/transversales', icono: 'fa-layer-group', label: 'Programas Transversales' },
            ],
        },
        3: {
            titulo: 'Administración Sistema',
            modulos: [
                { ruta: '/gestor', icono: 'fa-users-gear', label: 'Usuarios y Roles' },
                { ruta: '/gestor/parametrizacion', icono: 'fa-sliders', label: 'Metas, Celdas y PIV' },
                { ruta: '/gestor/carga-rem', icono: 'fa-file-excel', label: 'Carga REM y Aportes' },
                { ruta: '/gestor/reportes', icono: 'fa-chart-line', label: 'Reportes Consolidados' },
                { ruta: '/gestor/auditoria', icono: 'fa-shield-halved', label: 'Auditoría de Cambios' },
            ],
        },
        4: {
            titulo: 'Subdirección',
            modulos: [
                { ruta: '/subdireccion', icono: 'fa-file-arrow-up', label: 'Carga y Corrección REM' },
                { ruta: '/subdireccion/parametrizacion', icono: 'fa-sliders', label: 'Parametrización Metas' },
                { ruta: '/subdireccion/reportes', icono: 'fa-chart-column', label: 'Reportes Consolidados' },
            ],
        },
    };

    const menuActivo = menusPorRol[rolActual];

    return (
        <div className="w-72 bg-sidebar text-slate-300 flex-shrink-0 flex flex-col h-full">
            <div className="p-6 border-b border-slate-700 flex items-center space-x-3">
                <i className="fa-solid fa-notes-medical text-brand-500 text-2xl"></i>
                <span className="text-lg font-bold text-white tracking-wider">CESFAM APP</span>
            </div>

            <div className="overflow-y-auto flex-grow p-4 space-y-6">
                {menuActivo && (
                    <div>
                        <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3 ml-3">
                            {menuActivo.titulo}
                        </p>
                        <div className="space-y-1.5">
                            {menuActivo.modulos.map((mod) => {
                                const activo = location.pathname === mod.ruta;
                                return (
                                    <button
                                        key={mod.ruta}
                                        onClick={() => navigate(mod.ruta)}
                                        className={`w-full flex items-center space-x-3 px-3 py-2.5 rounded-lg transition-colors text-sm font-medium ${
                                            activo
                                                ? 'bg-brand-800 text-white shadow-sm'
                                                : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                                        }`}
                                    >
                                        <i className={`fa-solid ${mod.icono} w-5 text-center`}></i>
                                        <span>{mod.label}</span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                )}
            </div>

            <div className="p-4 border-t border-slate-700">
                <div className="flex items-center space-x-3 mb-4 px-2">
                    <div className="w-9 h-9 rounded-full bg-brand-500 flex-shrink-0 flex items-center justify-center text-white font-bold text-sm">
                        {iniciales}
                    </div>
                    <div className="min-w-0">
                        <p className="text-sm font-semibold text-white truncate" title={nombreUsuario}>
                            {nombreUsuario}
                        </p>
                        <p className="text-xs text-slate-400 truncate">
                            {nombreRol}
                        </p>
                    </div>
                </div>
                <button
                    onClick={cerrarSesion}
                    className="w-full flex items-center justify-center space-x-2 px-4 py-2 bg-slate-800 hover:bg-red-600 hover:text-white rounded-lg transition-colors text-sm font-semibold"
                >
                    <i className="fa-solid fa-power-off"></i>
                    <span>Cerrar Sesión</span>
                </button>
            </div>
        </div>
    );
}