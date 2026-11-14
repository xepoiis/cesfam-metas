import { useState, useEffect } from 'react';
import api from '../../services/api';

export default function HistorialREM() {
    const [registros, setRegistros] = useState([]);

    useEffect(() => {
        api.get('/api/rem/resumen')
            .then((res) => setRegistros(res.data.registros_rem || []))
            .catch((err) => console.error('Error cargando historial REM:', err));
    }, []);

    return (
        <div className="max-w-6xl mx-auto space-y-6">
            <div className="border-b border-slate-200 pb-3">
                <h2 className="text-2xl font-bold text-slate-800">Historial de Planillas REM Procesadas</h2>
                <p className="text-sm text-slate-500">Registros almacenados en PostgreSQL por corte mensual y celda de referencia</p>
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                <table className="min-w-full divide-y divide-slate-200 text-sm">
                    <thead className="bg-slate-800 text-slate-200 text-xs uppercase">
                        <tr>
                            <th className="px-6 py-3 text-left">Período</th>
                            <th className="px-6 py-3 text-left">Hoja Excel</th>
                            <th className="px-6 py-3 text-left">Celda Referencia</th>
                            <th className="px-6 py-3 text-right">Pacientes Compensados</th>
                            <th className="px-6 py-3 text-center">Usuario Carga (ID)</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                        {registros.map((r) => (
                            <tr key={r.id_rem}>
                                <td className="px-6 py-3 font-semibold">{r.mes} {r.anio}</td>
                                <td className="px-6 py-3">{r.hoja_excel}</td>
                                <td className="px-6 py-3 font-mono">{r.celda_referencia}</td>
                                <td className="px-6 py-3 text-right font-bold text-brand-800">{r.valor_obtenido}</td>
                                <td className="px-6 py-3 text-center text-slate-500">#{r.id_usuario_carga}</td>
                            </tr>
                        ))}
                        {registros.length === 0 && (
                            <tr>
                                <td colSpan="5" className="px-6 py-6 text-center text-slate-400">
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