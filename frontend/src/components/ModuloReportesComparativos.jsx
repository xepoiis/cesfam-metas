import { useState, useEffect } from 'react';
import api from '../services/api';

export default function ModuloReportesComparativos({ titulo = 'Reportes por Área y Comparativa Histórica' }) {
    const [mesFiltro, setMesFiltro] = useState('');
    const [anioFiltro, setAnioFiltro] = useState('');
    const [resumen, setResumen] = useState({
        registros_rem: [],
        continuidad_iaaps: [],
    });

    const consultar = async () => {
        try {
            const params = {};
            if (mesFiltro) params.mes = mesFiltro;
            if (anioFiltro) params.anio = Number(anioFiltro);
            const res = await api.get('/api/rem/resumen', { params });
            setResumen(res.data);
        } catch (err) {
            console.error('Error consultando reportes:', err);
        }
    };

    useEffect(() => {
        consultar();
    }, []);

    const exportarCSV = () => {
        const filas = [
            ['Mes', 'Anio', 'Hoja_REM', 'Celda', 'Pacientes_Compensados'],
            ...resumen.registros_rem.map((r) => [
                r.mes,
                r.anio,
                r.hoja_excel,
                r.celda_referencia,
                r.valor_obtenido,
            ]),
        ];
        const contenido = filas.map((f) => f.join(';')).join('\n');
        const blob = new Blob([contenido], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const enlace = document.createElement('a');
        enlace.href = url;
        enlace.download = `Reporte_Metas_CESFAM_${anioFiltro || 'Historico'}.csv`;
        enlace.click();
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap justify-between items-center gap-3 border-b border-slate-200 pb-3">
                <div>
                    <h2 className="text-2xl font-bold text-slate-800">{titulo}</h2>
                    <p className="text-sm text-slate-500">Consulta por corte mensual, comparación anual y exportación para Power BI / Excel</p>
                </div>
                <button
                    onClick={exportarCSV}
                    className="bg-emerald-700 hover:bg-emerald-800 text-white font-bold px-4 py-2 rounded-lg text-sm shadow"
                >
                    <i className="fa-solid fa-file-csv mr-2"></i>Exportar CSV
                </button>
            </div>

            {/* Filtros por período (RF-06 / RF-07) */}
            <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-200 flex flex-wrap gap-4 items-end">
                <div>
                    <label className="block text-xs font-bold text-slate-600 uppercase mb-1">Filtrar por Mes</label>
                    <input
                        type="text"
                        value={mesFiltro}
                        onChange={(e) => setMesFiltro(e.target.value)}
                        placeholder="Todos los meses"
                        className="border border-slate-300 rounded-lg px-3 py-2 text-sm"
                    />
                </div>
                <div>
                    <label className="block text-xs font-bold text-slate-600 uppercase mb-1">Filtrar por Año</label>
                    <input
                        type="number"
                        value={anioFiltro}
                        onChange={(e) => setAnioFiltro(e.target.value)}
                        placeholder="Ej: 2026"
                        className="border border-slate-300 rounded-lg px-3 py-2 text-sm"
                    />
                </div>
                <button
                    onClick={consultar}
                    className="bg-brand-800 hover:bg-brand-900 text-white font-bold px-4 py-2 rounded-lg text-sm"
                >
                    Aplicar Filtros
                </button>
            </div>

            {/* Tabla de resultados */}
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                <table className="min-w-full divide-y divide-slate-200 text-sm">
                    <thead className="bg-slate-800 text-slate-200 text-xs uppercase">
                        <tr>
                            <th className="px-6 py-3 text-left">Período</th>
                            <th className="px-6 py-3 text-left">Hoja REM</th>
                            <th className="px-6 py-3 text-left">Celda</th>
                            <th className="px-6 py-3 text-right">Compensados Consolidados</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                        {resumen.registros_rem.map((r) => (
                            <tr key={r.id_rem}>
                                <td className="px-6 py-3 font-semibold">{r.mes} {r.anio}</td>
                                <td className="px-6 py-3">{r.hoja_excel}</td>
                                <td className="px-6 py-3 font-mono">{r.celda_referencia}</td>
                                <td className="px-6 py-3 text-right font-bold text-brand-800">{r.valor_obtenido}</td>
                            </tr>
                        ))}
                        {resumen.registros_rem.length === 0 && (
                            <tr>
                                <td colSpan="4" className="px-6 py-6 text-center text-slate-400">
                                    No se encontraron registros para el filtro seleccionado.
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
}