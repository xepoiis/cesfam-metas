import { useState, useEffect } from 'react';
import api from '../../services/api';

export default function HistorialREM() {
    const [registros, setRegistros] = useState([]);
    const [soloVigentes, setSoloVigentes] = useState(false);

    useEffect(() => {
        api.get('/api/rem/resumen', { params: { solo_vigentes: soloVigentes } })
            .then((res) => setRegistros(res.data.registros_rem || []))
            .catch((err) => console.error('Error cargando historial REM:', err));
    }, [soloVigentes]);

    return (
        <div className="max-w-6xl mx-auto space-y-6">
            <div className="flex flex-wrap justify-between items-center gap-3 border-b border-slate-200 pb-3">
                <div>
                    <h2 className="text-2xl font-bold text-slate-800">Historial de Planillas REM Procesadas</h2>
                    <p className="text-sm text-slate-500">
                        Control de versiones cargadas y rectificadas en PostgreSQL (v1, v2...)
                    </p>
                </div>
                <label className="inline-flex items-center space-x-2 text-xs font-bold text-slate-700 bg-white px-3.5 py-2 rounded-lg border border-slate-200 cursor-pointer">
                    <input
                        type="checkbox"
                        checked={soloVigentes}
                        onChange={(e) => setSoloVigentes(e.target.checked)}
                        className="rounded text-brand-700"
                    />
                    <span>Solo versiones vigentes</span>
                </label>
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                <table className="min-w-full divide-y divide-slate-200 text-sm">
                    <thead className="bg-slate-800 text-slate-200 text-xs uppercase">
                        <tr>
                            <th className="px-6 py-3 text-left">Indicador</th>
                            <th className="px-6 py-3 text-left">Período</th>
                            <th className="px-6 py-3 text-left">Hoja / Celda</th>
                            <th className="px-6 py-3 text-center">Versión</th>
                            <th className="px-6 py-3 text-right">Pacientes Compensados</th>
                            <th className="px-6 py-3 text-left">Archivo / Motivo</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                        {registros.map((r) => (
                            <tr key={r.id_rem} className="hover:bg-slate-50">
                                <td className="px-6 py-3 font-mono font-bold text-brand-800">
                                    {r.codigo_indicador || 'N/A'}
                                </td>
                                <td className="px-6 py-3 font-semibold">{r.mes} {r.anio}</td>
                                <td className="px-6 py-3 font-mono text-xs">
                                    {r.hoja_excel} ({r.celda_referencia})
                                </td>
                                <td className="px-6 py-3 text-center">
                                    <span
                                        className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${
                                            r.estado === 'VIGENTE'
                                                ? 'bg-emerald-100 text-emerald-800'
                                                : 'bg-slate-200 text-slate-700'
                                        }`}
                                    >
                                        v{r.version || 1} ({r.estado || 'VIGENTE'})
                                    </span>
                                </td>
                                <td className="px-6 py-3 text-right font-bold text-brand-800">{r.valor_obtenido}</td>
                                <td className="px-6 py-3 text-xs text-slate-500">
                                    <span className="block text-slate-700">{r.nombre_archivo || '-'}</span>
                                    {r.motivo_reemplazo && (
                                        <span className="text-amber-700">Rectificación: {r.motivo_reemplazo}</span>
                                    )}
                                </td>
                            </tr>
                        ))}
                        {registros.length === 0 && (
                            <tr>
                                <td colSpan="6" className="px-6 py-6 text-center text-slate-400">
                                    Aún no se han cargado planillas REM.
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
}