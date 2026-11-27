import { useState, useEffect } from 'react';
import api, { remService } from '../services/api';
import Swal from 'sweetalert2';

export default function ModuloReportesComparativos({ titulo = 'Reportes por Área y Comparativa Histórica' }) {
    const [mesFiltro, setMesFiltro] = useState('');
    const [anioFiltro, setAnioFiltro] = useState('');
    const [soloVigentes, setSoloVigentes] = useState(true);
    const [resumen, setResumen] = useState({
        registros_rem: [],
        continuidad_iaaps: [],
    });

    const consultar = async () => {
        try {
            const params = { solo_vigentes: soloVigentes };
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
    }, [soloVigentes]);

    const exportarCSV = () => {
        const filas = [
            ['Codigo_Indicador', 'Serie_REM', 'Mes', 'Anio', 'Version', 'Estado', 'Hoja_REM', 'Celda', 'Pacientes_Compensados', 'Archivo'],
            ...resumen.registros_rem.map((r) => [
                r.codigo_indicador || '',
                r.serie_rem || '',
                r.mes,
                r.anio,
                `v${r.version || 1}`,
                r.estado || 'VIGENTE',
                r.hoja_excel,
                r.celda_referencia,
                r.valor_obtenido,
                r.nombre_archivo || '',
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

    const descargarExcel = async () => {
        try {
            await remService.exportarExcel({
                anio: anioFiltro ? Number(anioFiltro) : undefined,
                mes: mesFiltro || undefined,
            });
        } catch (err) {
            Swal.fire('Error', err.response?.data?.detail || 'No se pudo generar el reporte Excel', 'error');
        }
    };

    const descargarPDF = async () => {
        try {
            await remService.exportarPDF({
                anio: anioFiltro ? Number(anioFiltro) : undefined,
                mes: mesFiltro || undefined,
            });
        } catch (err) {
            Swal.fire('Error', err.response?.data?.detail || 'No se pudo generar el reporte PDF', 'error');
        }
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap justify-between items-center gap-3 border-b border-slate-200 pb-3">
                <div>
                    <h2 className="text-2xl font-bold text-slate-800">{titulo}</h2>
                    <p className="text-sm text-slate-500">
                        Consulta por corte mensual, trazabilidad de versiones REM y exportación oficial en CSV, Excel y PDF
                    </p>
                </div>
                <div className="flex flex-wrap gap-2">
                    <button
                        onClick={exportarCSV}
                        className="bg-emerald-700 hover:bg-emerald-800 text-white font-bold px-3.5 py-2 rounded-lg text-xs shadow"
                    >
                        <i className="fa-solid fa-file-csv mr-1.5"></i>Exportar CSV
                    </button>
                    <button
                        onClick={descargarExcel}
                        className="bg-teal-700 hover:bg-teal-800 text-white font-bold px-3.5 py-2 rounded-lg text-xs shadow"
                    >
                        <i className="fa-solid fa-file-excel mr-1.5"></i>Excel Oficial
                    </button>
                    <button
                        onClick={descargarPDF}
                        className="bg-rose-700 hover:bg-rose-800 text-white font-bold px-3.5 py-2 rounded-lg text-xs shadow"
                    >
                        <i className="fa-solid fa-file-pdf mr-1.5"></i>PDF Ejecutivo
                    </button>
                </div>
            </div>

            {/* Filtros por período y vigencia */}
            <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-200 flex flex-wrap gap-4 items-end">
                <div>
                    <label className="block text-xs font-bold text-slate-600 uppercase mb-1">Filtrar por Mes</label>
                    <input
                        type="text"
                        value={mesFiltro}
                        onChange={(e) => setMesFiltro(e.target.value)}
                        placeholder="Ej: Junio"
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
                <label className="inline-flex items-center space-x-2 text-xs font-semibold text-slate-700 pb-2 cursor-pointer">
                    <input
                        type="checkbox"
                        checked={soloVigentes}
                        onChange={(e) => setSoloVigentes(e.target.checked)}
                        className="rounded text-brand-700"
                    />
                    <span>Mostrar solo cargas VIGENTES (ocultar reemplazadas)</span>
                </label>
                <button
                    onClick={consultar}
                    className="bg-brand-800 hover:bg-brand-900 text-white font-bold px-4 py-2 rounded-lg text-sm"
                >
                    Aplicar Filtros
                </button>
            </div>

            {/* Tabla de resultados */}
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-slate-200 text-sm">
                        <thead className="bg-slate-800 text-slate-200 text-xs uppercase">
                            <tr>
                                <th className="px-6 py-3 text-left">Indicador</th>
                                <th className="px-6 py-3 text-left">Período</th>
                                <th className="px-6 py-3 text-left">Hoja / Celda</th>
                                <th className="px-6 py-3 text-center">Versión / Estado</th>
                                <th className="px-6 py-3 text-right">Compensados</th>
                                <th className="px-6 py-3 text-left">Archivo / Motivo</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                            {resumen.registros_rem.map((r) => (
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
                                                    : 'bg-amber-100 text-amber-800'
                                            }`}
                                        >
                                            v{r.version || 1} • {r.estado || 'VIGENTE'}
                                        </span>
                                    </td>
                                    <td className="px-6 py-3 text-right font-extrabold text-slate-800">
                                        {r.valor_obtenido}
                                    </td>
                                    <td className="px-6 py-3 text-xs text-slate-500">
                                        <span className="block font-medium text-slate-700">{r.nombre_archivo || '-'}</span>
                                        {r.motivo_reemplazo && (
                                            <span className="text-amber-700">Motivo: {r.motivo_reemplazo}</span>
                                        )}
                                    </td>
                                </tr>
                            ))}
                            {resumen.registros_rem.length === 0 && (
                                <tr>
                                    <td colSpan="6" className="px-6 py-6 text-center text-slate-400">
                                        No se encontraron registros para el filtro seleccionado.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}