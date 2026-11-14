import { useState } from 'react';
import CargaREM from '../../components/CargaREM';
import api from '../../services/api';
import Swal from 'sweetalert2';

export default function CargaGestor() {
    const [mes, setMes] = useState('Octubre');
    const [anio, setAnio] = useState(2026);
    const [metaAsociada, setMetaAsociada] = useState('IAAPS_DM2');
    const [cantidadAtenciones, setCantidadAtenciones] = useState('');

    const registrarExtrasistema = async (e) => {
        e.preventDefault();
        try {
            const res = await api.post('/api/rem/extrasistema', {
                mes,
                anio: Number(anio),
                meta_asociada: metaAsociada,
                cantidad_atenciones: Number(cantidadAtenciones),
            });
            Swal.fire('Aporte Registrado', res.data.mensaje, 'success');
            setCantidadAtenciones('');
        } catch (err) {
            Swal.fire('Error', err.response?.data?.detail || 'No se pudo registrar el aporte', 'error');
        }
    };

    return (
        <div className="max-w-6xl mx-auto space-y-8">
            <div className="border-b border-slate-200 pb-3">
                <h2 className="text-2xl font-bold text-slate-800">Carga de Planillas REM y Aportes Extrasistema</h2>
                <p className="text-sm text-slate-500">Ingreso mensual de datos REM y consolidación de atenciones externas</p>
            </div>

            <CargaREM/>

            <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
                <h3 className="text-base font-bold text-slate-800 mb-4">Registro de Atenciones Extrasistema</h3>
                <form onSubmit={registrarExtrasistema} className="grid grid-cols-1 md:grid-cols-5 gap-4 items-end">
                    <div>
                        <label className="block text-xs font-bold text-slate-600 uppercase mb-1">Código Meta</label>
                        <input
                            type="text"
                            value={metaAsociada}
                            onChange={(e) => setMetaAsociada(e.target.value)}
                            className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm uppercase"
                            required
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-slate-600 uppercase mb-1">Mes</label>
                        <input
                            type="text"
                            value={mes}
                            onChange={(e) => setMes(e.target.value)}
                            className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                            required
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-slate-600 uppercase mb-1">Año</label>
                        <input
                            type="number"
                            value={anio}
                            onChange={(e) => setAnio(e.target.value)}
                            className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                            required
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-slate-600 uppercase mb-1">Atenciones</label>
                        <input
                            type="number"
                            min={1}
                            value={cantidadAtenciones}
                            onChange={(e) => setCantidadAtenciones(e.target.value)}
                            className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                            required
                        />
                    </div>
                    <button type="submit" className="bg-brand-800 hover:bg-brand-900 text-white font-bold py-2 px-4 rounded-lg text-sm">
                        Registrar Aporte
                    </button>
                </form>
            </div>
        </div>
    );
}