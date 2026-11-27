import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import Swal from 'sweetalert2';

export default function Login() {
    const [rut, setRut] = useState('');
    const [password, setPassword] = useState('');
    const [cargando, setCargando] = useState(false);
    const navigate = useNavigate();

    const rutasPorRol = {
        1: '/directora',
        2: '/jefe-programa',
        3: '/gestor',
        4: '/subdireccion',
    };

    const handleLogin = async (e) => {
        e.preventDefault();
        setCargando(true);
        try {
            const response = await api.post('/api/auth/login', {
                rut: rut.trim(),
                password,
            });

            const { access_token, usuario } = response.data;
            const idRol = usuario?.id_rol ?? response.data.id_rol;
            const nombreUsuario = usuario?.nombre ?? response.data.nombre ?? '';

            localStorage.setItem('token', access_token);
            localStorage.setItem('rol', idRol);
            localStorage.setItem('nombre', nombreUsuario);
            if (usuario) {
                localStorage.setItem('usuario', JSON.stringify(usuario));
            }

            navigate(rutasPorRol[idRol] || '/');
        } catch (error) {
            const detalle = error.response?.data?.detail;
            const mensaje =
                typeof detalle === 'string'
                    ? detalle
                    : 'RUT o contraseña incorrectos.';
            Swal.fire('Acceso Denegado', mensaje, 'error');
        } finally {
            setCargando(false);
        }
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-brand-900 via-sidebar to-[#072629] flex items-center justify-center p-4">
            <div className="max-w-3xl w-full bg-white rounded-3xl shadow-2xl overflow-hidden grid grid-cols-1 md:grid-cols-12">
                {/* Panel Izquierdo */}
                <div className="md:col-span-5 bg-gradient-to-b from-brand-800 to-sidebar text-white p-8 flex flex-col justify-between">
                    <div className="w-12 h-12 rounded-2xl bg-white/10 border border-white/20 flex items-center justify-center">
                        <i className="fa-solid fa-house-medical text-2xl text-teal-200"></i>
                    </div>

                    <div className="my-8 md:my-0">
                        <h1 className="text-2xl font-extrabold tracking-tight">
                            CESFAM Santa Rosa
                        </h1>
                        <p className="text-sm text-teal-200/90 mt-1">
                            Metas Sanitarias e IAAPS
                        </p>
                    </div>

                    <p className="text-xs text-teal-300/75">
                        Salud Municipal • Temuco
                    </p>
                </div>

                {/* Panel Derecho */}
                <div className="md:col-span-7 p-8 md:p-10 flex flex-col justify-center">
                    <h2 className="text-2xl font-extrabold text-slate-800 mb-6">
                        Iniciar Sesión
                    </h2>

                    <form onSubmit={handleLogin} className="space-y-4">
                        <div>
                            <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">
                                RUT
                            </label>
                            <div className="relative">
                                <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-400">
                                    <i className="fa-regular fa-id-card"></i>
                                </span>
                                <input
                                    type="text"
                                    value={rut}
                                    onChange={(e) => setRut(e.target.value)}
                                    placeholder="11111111-1"
                                    className="w-full pl-10 pr-4 py-3 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500"
                                    required
                                />
                            </div>
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">
                                Contraseña
                            </label>
                            <div className="relative">
                                <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-400">
                                    <i className="fa-solid fa-lock"></i>
                                </span>
                                <input
                                    type="password"
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    placeholder="••••••••"
                                    className="w-full pl-10 pr-4 py-3 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500"
                                    required
                                />
                            </div>
                        </div>

                        <button
                            type="submit"
                            disabled={cargando}
                            className="w-full bg-brand-800 hover:bg-brand-900 text-white font-bold py-3 px-6 rounded-xl shadow-lg shadow-brand-800/20 transition-all text-sm flex items-center justify-center space-x-2 mt-2"
                        >
                            <span>{cargando ? 'Ingresando...' : 'Ingresar'}</span>
                            {!cargando && <i className="fa-solid fa-arrow-right"></i>}
                        </button>
                    </form>
                </div>
            </div>
        </div>
    );
}