import { useState, useEffect } from 'react';
import api from '../../services/api';
import Swal from 'sweetalert2';

function extraerMensajeError(error, fallback = 'Ocurrió un error inesperado.') {
    const detail = error.response?.data?.detail;
    if (Array.isArray(detail)) {
        return detail
            .map((err) => {
                const campo = Array.isArray(err.loc) ? err.loc.slice(1).join('.') : '';
                return campo ? `${campo}: ${err.msg}` : err.msg;
            })
            .join(' | ');
    }
    if (typeof detail === 'string') return detail;
    return fallback;
}

export default function PanelGestor() {
    const [usuarios, setUsuarios] = useState([]);

    const fetchUsuarios = async () => {
        try {
            const response = await api.get('/api/auth/usuarios');
            setUsuarios(response.data);
        } catch (error) {
            console.error('Error al cargar usuarios:', error);
        }
    };

    useEffect(() => {
        fetchUsuarios();
    }, []);

    const rolesUI = {
        1: { nombre: 'Directora', icono: 'fa-user-tie', color: 'text-brand-500' },
        2: { nombre: 'Jefe de Programa', icono: 'fa-user-doctor', color: 'text-blue-500' },
        3: { nombre: 'GDI (Gestor)', icono: 'fa-users-gear', color: 'text-purple-500' },
        4: { nombre: 'Subdirección', icono: 'fa-user-shield', color: 'text-amber-500' },
    };

    const handleToggleEstado = async (user) => {
        try {
            await api.patch(`/api/auth/usuarios/${user.id_usuario}/estado`, {
                activo: !user.activo,
            });
            fetchUsuarios();
        } catch (err) {
            Swal.fire(
                'Error',
                extraerMensajeError(err, 'No se pudo cambiar el estado del usuario'),
                'error'
            );
        }
    };

    const handleCambiarPrograma = async (user) => {
        const { value: programa } = await Swal.fire({
            title: `Asignar Programa — ${user.nombre}`,
            input: 'select',
            inputOptions: {
                Cardiovascular: 'Cardiovascular',
                Infantil: 'Infantil',
                Mujer: 'Mujer',
                'Adulto Mayor': 'Adulto Mayor',
                Odontológico: 'Odontológico',
                Respiratorio: 'Respiratorio',
                'Salud Mental': 'Salud Mental',
            },
            inputValue: user.programa_asignado || 'Cardiovascular',
            showCancelButton: true,
            confirmButtonText: 'Guardar Programa',
            confirmButtonColor: '#0E5459',
        });

        if (programa) {
            try {
                await api.patch(`/api/auth/usuarios/${user.id_usuario}/programa`, {
                    programa_asignado: programa,
                });
                Swal.fire('Actualizado', 'Programa clínico asignado correctamente.', 'success');
                fetchUsuarios();
            } catch (err) {
                Swal.fire(
                    'Error',
                    extraerMensajeError(err, 'No se pudo asignar el programa'),
                    'error'
                );
            }
        }
    };

    const handleCambiarPassword = async (user) => {
        const { value: nuevaPassword } = await Swal.fire({
            title: `Cambiar Contraseña — ${user.nombre}`,
            html: `
                <p style="font-size: 13px; color: #64748b; margin-bottom: 10px;">RUT: <strong>${user.rut}</strong></p>
                <input id="swal-nueva-pass" type="password" class="swal2-input" placeholder="Nueva contraseña (mín. 6 caracteres)">
                <input id="swal-confirm-pass" type="password" class="swal2-input" placeholder="Confirmar nueva contraseña">
            `,
            focusConfirm: false,
            showCancelButton: true,
            confirmButtonText: 'Actualizar Contraseña',
            confirmButtonColor: '#0E5459',
            preConfirm: () => {
                const pass1 = document.getElementById('swal-nueva-pass').value;
                const pass2 = document.getElementById('swal-confirm-pass').value;

                if (!pass1 || pass1.length < 6) {
                    Swal.showValidationMessage('La contraseña debe tener al menos 6 caracteres.');
                    return false;
                }
                if (pass1 !== pass2) {
                    Swal.showValidationMessage('Las contraseñas no coinciden.');
                    return false;
                }
                return pass1;
            },
        });

        if (nuevaPassword) {
            try {
                const response = await api.patch(`/api/auth/usuarios/${user.id_usuario}/password`, {
                    nueva_password: nuevaPassword,
                });
                Swal.fire('Contraseña Actualizada', response.data.mensaje, 'success');
            } catch (error) {
                Swal.fire(
                    'Error al Cambiar Contraseña',
                    extraerMensajeError(error, 'No se pudo actualizar la contraseña'),
                    'error'
                );
            }
        }
    };

    const handleCrearUsuario = async () => {
        const { value: formValues } = await Swal.fire({
            title: 'Registrar Nuevo Funcionario',
            html: `
                <input id="swal-rut" class="swal2-input" placeholder="RUT (ej: 12345678-9)">
                <input id="swal-nombre" class="swal2-input" placeholder="Nombre Completo">
                <input id="swal-email" type="email" class="swal2-input" placeholder="Correo Electrónico">
                <input id="swal-pass" type="password" class="swal2-input" placeholder="Contraseña Temporal">
                <select id="swal-rol" class="swal2-select" style="width: 75%; padding: 10px; margin-top: 12px;">
                    <option value="" disabled selected>Seleccione el Rol del Sistema</option>
                    <option value="Directora">Directora</option>
                    <option value="Jefe de Programa">Jefe de Programa</option>
                    <option value="GDI">Gestor de Información (GDI)</option>
                    <option value="Subdireccion">Subdirección</option>
                </select>
                <select id="swal-prog" class="swal2-select" style="width: 75%; padding: 10px; margin-top: 12px;">
                    <option value="">Programa (Solo si es Jefe de Programa)</option>
                    <option value="Cardiovascular">Cardiovascular</option>
                    <option value="Infantil">Infantil</option>
                    <option value="Mujer">Mujer</option>
                    <option value="Adulto Mayor">Adulto Mayor</option>
                    <option value="Odontológico">Odontológico</option>
                    <option value="Respiratorio">Respiratorio</option>
                    <option value="Salud Mental">Salud Mental</option>
                </select>
            `,
            focusConfirm: false,
            showCancelButton: true,
            confirmButtonText: 'Crear Funcionario',
            confirmButtonColor: '#0E5459',
            preConfirm: () => {
                const rut = document.getElementById('swal-rut').value.trim();
                const nombre = document.getElementById('swal-nombre').value.trim();
                const email = document.getElementById('swal-email').value.trim();
                const password = document.getElementById('swal-pass').value;
                const rol = document.getElementById('swal-rol').value;
                const programa_asignado = document.getElementById('swal-prog').value.trim() || null;

                if (!rut || !nombre || !password || !rol) {
                    Swal.showValidationMessage('RUT, nombre, contraseña y rol son obligatorios.');
                    return false;
                }
                if (rol === 'Jefe de Programa' && !programa_asignado) {
                    Swal.showValidationMessage('Debes seleccionar un programa clínico para el Jefe de Programa.');
                    return false;
                }

                return {
                    rut,
                    nombre,
                    email: email || null,
                    password,
                    rol,
                    programa_asignado,
                };
            },
        });

        if (formValues) {
            try {
                const response = await api.post('/api/auth/crear-usuario', formValues);
                Swal.fire('Usuario Creado', response.data.mensaje, 'success');
                fetchUsuarios();
            } catch (error) {
                Swal.fire(
                    'Error al Crear Usuario',
                    extraerMensajeError(error, 'No se pudo crear el usuario'),
                    'error'
                );
            }
        }
    };

    return (
        <div className="max-w-7xl mx-auto">
            <div className="flex justify-between items-center mb-6 border-b border-slate-200 pb-3">
                <div>
                    <h2 className="text-2xl font-bold text-slate-800">Gestión de Usuarios y Roles</h2>
                    <p className="text-sm text-slate-500">Administración de cuentas institucionales, asignación de programas, claves y estado de acceso</p>
                </div>
                <button
                    onClick={handleCrearUsuario}
                    className="bg-brand-800 hover:bg-brand-900 text-white px-4 py-2 rounded font-bold shadow text-sm transition-colors"
                >
                    <i className="fa-solid fa-user-plus mr-2"></i>Nuevo Funcionario
                </button>
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-slate-100 overflow-hidden">
                <table className="min-w-full divide-y divide-slate-200">
                    <thead className="bg-slate-800">
                        <tr>
                            <th className="px-6 py-3 text-left text-xs font-bold text-slate-200 uppercase">Funcionario</th>
                            <th className="px-6 py-3 text-left text-xs font-bold text-slate-200 uppercase">Rol de Sistema</th>
                            <th className="px-6 py-3 text-left text-xs font-bold text-slate-200 uppercase">Programa Asignado</th>
                            <th className="px-6 py-3 text-center text-xs font-bold text-slate-200 uppercase">Estado</th>
                            <th className="px-6 py-3 text-center text-xs font-bold text-slate-200 uppercase">Acciones</th>
                        </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-slate-200 text-sm">
                        {usuarios.map((user) => (
                            <tr key={user.id_usuario} className="hover:bg-slate-50">
                                <td className="px-6 py-4">
                                    <div className="font-bold text-slate-900">{user.nombre}</div>
                                    <div className="text-xs text-slate-500">{user.rut}</div>
                                </td>
                                <td className="px-6 py-4 font-semibold text-slate-700">
                                    <i className={`fa-solid ${rolesUI[user.id_rol]?.icono || 'fa-user'} ${rolesUI[user.id_rol]?.color || 'text-slate-500'} mr-2`}></i>
                                    {rolesUI[user.id_rol]?.nombre || user.rol || 'Rol Desconocido'}
                                </td>
                                <td className="px-6 py-4 text-slate-600">{user.programa_asignado || 'Global / No aplica'}</td>
                                <td className="px-6 py-4 text-center">
                                    {user.activo ? (
                                        <span className="bg-emerald-100 text-emerald-800 text-xs font-bold px-3 py-1 rounded-full">Activo</span>
                                    ) : (
                                        <span className="bg-rose-100 text-rose-800 text-xs font-bold px-3 py-1 rounded-full">Bloqueado</span>
                                    )}
                                </td>
                                <td className="px-6 py-4 text-center space-x-2">
                                    {user.id_rol === 2 && (
                                        <button
                                            onClick={() => handleCambiarPrograma(user)}
                                            className="text-xs bg-brand-50 hover:bg-brand-100 text-brand-800 border border-brand-200 font-bold px-3 py-1 rounded"
                                        >
                                            Programa
                                        </button>
                                    )}
                                    <button
                                        onClick={() => handleCambiarPassword(user)}
                                        className="text-xs bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 font-bold px-3 py-1 rounded"
                                    >
                                        Contraseña
                                    </button>
                                    <button
                                        onClick={() => handleToggleEstado(user)}
                                        className="text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold px-3 py-1 rounded"
                                    >
                                        {user.activo ? 'Bloquear' : 'Activar'}
                                    </button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}