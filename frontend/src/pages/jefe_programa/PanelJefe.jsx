import { useState, useEffect } from 'react';
import api from '../../services/api';

export default function PanelJefe() {
    const [indicadores, setIndicadores] = useState([]);
    const [evaluaciones, setEvaluaciones] = useState([]);

    useEffect(() => {
        Promise.all([api.get('/api/rem/indicadores'), api.get('/api/rem/resumen')])
            .then(([resInd, resRes]) => {
                const propios = (resInd.data || []).filter((i) => !i.es_transversal);
                setIndicadores(propios);
                const codigosPropios = new Set(propios.map((p) => p.codigo));
                setEvaluaciones(
                    (resRes.data.continuidad_iaaps || []).filter(
                        (c) => !c.codigo_indicador || codigosPropios.has(c.codigo_indicador)
                    )
                );
            })
            .catch((err) => console.error('Error cargando panel Jefe de Programa:', err));
    }, []);

    return (
        <div className="max-w-6xl mx-auto space-y-6">
            <div className="border-b border-slate-200 pb-3">
                <h2 className="text-2xl font-bold text-slate-800">Indicadores de Mi Programa Clínico</h2>
                <p className="text-sm text-slate-500">
                    Monitoreo de metas sanitarias, cortes IAAPS y brechas pendientes (solo lectura)
                </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {indicadores.map((ind) => (
                    <div key={ind.id || ind.id_indicador} className="bg-white p-5 rounded-xl shadow-sm border border-slate-200 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-mono font-bold text-brand-800 bg-brand-50 border border-brand-200 px-2.5 py-1 rounded">
                                {ind.codigo} — {ind.area_programa}
                            </span>
                            <span className="text-[11px] font-bold bg-slate-100 text-slate-700 px-2 py-0.5 rounded">
                                {ind.instrumento}
                            </span>
                        </div>
                        <h3 className="font-bold text-slate-800">{ind.nombre}</h3>
                        <p className="text-xs text-slate-600">
                            Meta anual: <strong>{ind.meta_anual ?? ind.meta_esperada_pct}%</strong> | Hoja:{' '}
                            <strong className="font-mono">{ind.hoja_excel}</strong> ({ind.celda_numerador} /{' '}
                            {ind.origen_denominador === 'PIV_MENSUAL' ? 'PIV' : ind.celda_denominador})
                        </p>
                        {ind.metas_corte && Object.keys(ind.metas_corte).length > 0 && (
                            <div className="flex flex-wrap gap-1.5 pt-1 text-[11px] font-mono text-slate-600">
                                {Object.entries(ind.metas_corte).map(([mesNum, pct]) => (
                                    <span key={mesNum} className="bg-slate-50 border border-slate-200 px-2 py-0.5 rounded">
                                        Corte M{mesNum}: {pct}%
                                    </span>
                                ))}
                            </div>
                        )}
                    </div>
                ))}
                {indicadores.length === 0 && (
                    <p className="text-sm text-slate-400">No hay indicadores específicos asignados a tu programa aún.</p>
                )}
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-200">
                    <h3 className="font-bold text-slate-800">Evaluaciones Mensuales del Programa</h3>
                </div>
                <table className="min-w-full divide-y divide-slate-200 text-sm">
                    <thead className="bg-slate-800 text-slate-200 text-xs uppercase">
                        <tr>
                            <th className="px-6 py-3 text-left">Indicador</th>
                            <th className="px-6 py-3 text-left">Período</th>
                            <th className="px-6 py-3 text-right">Logro (%)</th>
                            <th className="px-6 py-3 text-right">Meta Corte</th>
                            <th className="px-6 py-3 text-right">Faltantes</th>
                            <th className="px-6 py-3 text-center">Estado</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                        {evaluaciones.map((e) => (
                            <tr key={e.id_cont} className="hover:bg-slate-50">
                                <td className="px-6 py-3 font-mono font-bold text-brand-800">{e.codigo_indicador}</td>
                                <td className="px-6 py-3 font-semibold">{e.mes} {e.anio}</td>
                                <td className="px-6 py-3 text-right font-extrabold">{e.porcentaje_obtenido}%</td>
                                <td className="px-6 py-3 text-right text-slate-600">{e.meta_exigida ?? '-'}%</td>
                                <td className="px-6 py-3 text-right font-bold">{e.brecha_prestaciones ?? 0}</td>
                                <td className="px-6 py-3 text-center text-xs font-bold">
                                    {(e.estado_cumplimiento || 'EVALUADO').replaceAll('_', ' ')}
                                </td>
                            </tr>
                        ))}
                        {evaluaciones.length === 0 && (
                            <tr>
                                <td colSpan="6" className="px-6 py-6 text-center text-slate-400">
                                    Aún no hay evaluaciones mensuales cargadas para tu programa.
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
}