import { useState, useEffect } from 'react';
import api from '../../services/api';

export default function PanelJefe() {
    const [indicadores, setIndicadores] = useState([]);
    const [registros, setRegistros] = useState([]);

    useEffect(() => {
        Promise.all([api.get('/api/rem/indicadores'), api.get('/api/rem/resumen')])
            .then(([resInd, resRes]) => {
                setIndicadores((resInd.data || []).filter((i) => !i.es_transversal));
                setRegistros(resRes.data.registros_rem || []);
            })
            .catch((err) => console.error('Error cargando panel Jefe de Programa:', err));
    }, []);

    return (
        <div className="max-w-6xl mx-auto space-y-6">
            <div className="border-b border-slate-200 pb-3">
                <h2 className="text-2xl font-bold text-slate-800">Indicadores de Mi Programa Clínico</h2>
                <p className="text-sm text-slate-500">Vista de monitoreo y seguimiento (solo lectura según perfil institucional)</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {indicadores.map((ind) => (
                    <div key={ind.id_indicador} className="bg-white p-5 rounded-xl shadow-sm border border-slate-200">
                        <span className="text-xs font-mono font-bold text-brand-800 bg-blue-50 px-2.5 py-1 rounded">
                            {ind.codigo} — {ind.area_programa}
                        </span>
                        <h3 className="font-bold text-slate-800 mt-2">{ind.nombre}</h3>
                        <p className="text-sm text-slate-500 mt-1">
                            Meta exigida: <strong>{ind.meta_esperada_pct}%</strong> | Hoja fuente: <strong>{ind.hoja_excel}</strong>
                        </p>
                    </div>
                ))}
                {indicadores.length === 0 && (
                    <p className="text-sm text-slate-400">No hay indicadores específicos asignados a tu programa aún.</p>
                )}
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-200">
                    <h3 className="font-bold text-slate-800">Resultados Mensuales Procesados</h3>
                </div>
                <table className="min-w-full divide-y divide-slate-200 text-sm">
                    <thead className="bg-slate-800 text-slate-200 text-xs uppercase">
                        <tr>
                            <th className="px-6 py-3 text-left">Período</th>
                            <th className="px-6 py-3 text-left">Hoja REM</th>
                            <th className="px-6 py-3 text-right">Pacientes Compensados</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                        {registros.map((r) => (
                            <tr key={r.id_rem}>
                                <td className="px-6 py-3 font-semibold">{r.mes} {r.anio}</td>
                                <td className="px-6 py-3">{r.hoja_excel}</td>
                                <td className="px-6 py-3 text-right font-bold text-brand-800">{r.valor_obtenido}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}