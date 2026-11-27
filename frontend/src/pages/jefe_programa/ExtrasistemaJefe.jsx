import { useState, useEffect } from 'react';
import api from '../../services/api';
import Swal from 'sweetalert2';

export default function ExtrasistemaJefe() {
    const [indicadores, setIndicadores] = useState([]);
    const [mes, setMes] = useState('Junio');
    const [anio, setAnio] = useState(2026);
    const [metaAsociada, setMetaAsociada] = useState('');
    const [cantidadAtenciones, setCantidadAtenciones] = useState('');
    const [aportes, setAportes] = useState([]);

    const cargarDatos = async () => {
        try {
            const [resInd, resRes] = await Promise.all([
                api.get('/api/rem/indicadores'),
                api.get('/api/rem/resumen'),
            ]);
            const lista = resInd.data || [];
            setIndicadores(lista);
            if (lista.length > 0 && !metaAsociada) {
                setMetaAsociada(lista[0].codigo);
            }
            setAportes(resRes.data.registros_extrasistema || []);
        } catch (err) {
            console.error('Error cargando extrasistema:', err);
        }
    };

    useEffect(() => {
        cargarDatos();
    }, []);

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
            cargarDatos();
        } catch (err) {
            Swal.fire('Error', err.response?.data?.detail || 'No se pudo registrar el aporte', 'error');
        }
    };

    return (
        <div className="max-w-6xl mx-auto space-y-6">
            <div className="border-b border-slate-200 pb-3">
                <h2 className="text-2xl font-bold text-slate-800">Registro de Atenciones Extrasistema</h2>
                <p className="text-sm text-slate-500">Aportes clínicos externos que se suman al numerador en el cálculo REM</p>
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
                <form onSubmit={registrarExtrasistema} className="grid grid-cols-1 md:grid-cols-6 gap-4 items-end">
                    <div className="md:col-span-2">
                        <label className="block text-xs font-bold text-slate-600 uppercase mb-1">Indicador Asociado</label>
                        {indicadores.length > 0 ? (
                            <select
                                value={metaAsociada}
                                onChange={(e) => setMetaAsociada(e.target.value)}
                                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"
                            >
                                {indicadores.map((ind) => (
                                    <option key={ind.codigo} value={ind.codigo}>
                                        {ind.codigo} — {ind.nombre}
                                    </option>
                                ))}
                            </select>
                        ) : (
                            <input
                                type="text"
                                value={metaAsociada}
                                onChange={(e) => setMetaAsociada(e.target.value)}
                                placeholder="Ej: META_4A_DM2"
                                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm uppercase"
                                required
                            />
                        )}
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
                        <label className="block text-xs font-bold text-slate-600 uppercase mb-1">N° Atenciones</label>
                        <input
                            type="number"
                            min={1}
                            value={cantidadAtenciones}
                            onChange={(e) => setCantidadAtenciones(e.target.value)}
                            placeholder="Ej: 25"
                            className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                            required
                        />
                    </div>
                    <button
                        type="submit"
                        className="bg-brand-800 hover:bg-brand-900 text-white font-bold py-2 px-4 rounded-lg text-sm shadow"
                    >
                        Guardar Aporte
                    </button>
                </form>
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                <table className="min-w-full divide-y divide-slate-200 text-sm">
                    <thead className="bg-slate-800 text-slate-200 text-xs uppercase">
                        <tr>
                            <th className="px-6 py-3 text-left">Meta</th>
                            <th className="px-6 py-3 text-left">Período</th>
                            <th className="px-6 py-3 text-right">Cantidad Atenciones</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                        {aportes.map((a) => (
                            <tr key={a.id_extra}>
                                <td className="px-6 py-3 font-mono font-bold text-brand-800">{a.meta_asociada}</td>
                                <td className="px-6 py-3">{a.mes} {a.anio}</td>
                                <td className="px-6 py-3 text-right font-bold text-blue-700">{a.cantidad_atenciones}</td>
                            </tr>
                        ))}
                        {aportes.length === 0 && (
                            <tr>
                                <td colSpan="3" className="px-6 py-6 text-center text-slate-400">
                                    No hay atenciones extrasistema registradas aún.
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
}