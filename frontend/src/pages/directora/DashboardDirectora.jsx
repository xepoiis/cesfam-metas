import { useState, useEffect, useRef, useMemo } from 'react';
import {
    Chart as ChartJS,
    CategoryScale,
    LinearScale,
    PointElement,
    LineElement,
    BarElement,
    ArcElement,
    Title,
    Tooltip,
    Legend,
    Filler,
} from 'chart.js';
import { Line, Pie, Bar } from 'react-chartjs-2';
import api from '../../services/api';

ChartJS.register(
    CategoryScale,
    LinearScale,
    PointElement,
    LineElement,
    BarElement,
    ArcElement,
    Title,
    Tooltip,
    Legend,
    Filler
);

const fondoBlancoPlugin = {
    id: 'fondoBlanco',
    beforeDraw: (chart) => {
        const { ctx, width, height } = chart;
        ctx.save();
        ctx.globalCompositeOperation = 'destination-over';
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, width, height);
        ctx.restore();
    },
};

const ESTILOS_ESTADO = {
    CUMPLIDA: 'bg-emerald-100 text-emerald-800',
    EN_RIESGO: 'bg-amber-100 text-amber-800',
    RIESGO_RELIQUIDACION: 'bg-rose-100 text-rose-800',
    NO_CUMPLIDA: 'bg-red-100 text-red-800',
};

export default function DashboardDirectora() {
    const [resumen, setResumen] = useState({
        registros_rem: [],
        parametros_piv: [],
        continuidad_iaaps: [],
    });
    const [indicadores, setIndicadores] = useState([]);
    const [anioSeleccionado, setAnioSeleccionado] = useState('');
    const [codigoFiltro, setCodigoFiltro] = useState('');
    const [cargando, setCargando] = useState(true);

    const lineChartRef = useRef(null);
    const pieChartRef = useRef(null);
    const barChartRef = useRef(null);

    const cargarDatos = async (anio = '') => {
        setCargando(true);
        try {
            const params = anio ? { anio: Number(anio) } : {};
            const [resResumen, resIndicadores] = await Promise.all([
                api.get('/api/rem/resumen', { params }),
                api.get('/api/rem/indicadores', { params }),
            ]);
            setResumen(resResumen.data);
            setIndicadores(resIndicadores.data || []);
        } catch (err) {
            console.error('Error cargando dashboard ejecutivo:', err);
        } finally {
            setCargando(false);
        }
    };

    useEffect(() => {
        cargarDatos(anioSeleccionado);
    }, [anioSeleccionado]);

    // Unifica indicadores parametrizados + códigos cargados en REM aunque no estén en cfg_indicador_meta
    const opcionesIndicadores = useMemo(() => {
        const mapa = new Map();

        for (const ind of indicadores) {
            mapa.set(ind.codigo, {
                codigo: ind.codigo,
                nombre: ind.nombre,
                meta_anual: Number(ind.meta_anual ?? ind.meta_esperada_pct ?? 80),
                cortes: 0,
            });
        }

        for (const c of resumen.continuidad_iaaps || []) {
            if (!c.codigo_indicador) continue;
            if (!mapa.has(c.codigo_indicador)) {
                mapa.set(c.codigo_indicador, {
                    codigo: c.codigo_indicador,
                    nombre: `Indicador evaluado (${c.instrumento || 'REM'})`,
                    meta_anual: Number(c.meta_exigida ?? 80),
                    cortes: 1,
                });
            } else {
                mapa.get(c.codigo_indicador).cortes += 1;
            }
        }

        for (const r of resumen.registros_rem || []) {
            if (!r.codigo_indicador || mapa.has(r.codigo_indicador)) continue;
            mapa.set(r.codigo_indicador, {
                codigo: r.codigo_indicador,
                nombre: `Registro REM (${r.serie_rem || r.hoja_excel})`,
                meta_anual: 80,
                cortes: 0,
            });
        }

        return Array.from(mapa.values());
    }, [indicadores, resumen]);

    const exportarGraficoPNG = (chartRef, nombreArchivo) => {
        const chart = chartRef.current;
        if (!chart) return;
        const urlImagen = chart.toBase64Image('image/png', 1);
        const enlace = document.createElement('a');
        enlace.href = urlImagen;
        enlace.download = `${nombreArchivo}_${anioSeleccionado || 'Historico'}.png`;
        enlace.click();
    };

    const cortesFiltrados = codigoFiltro
        ? resumen.continuidad_iaaps.filter((c) => c.codigo_indicador === codigoFiltro)
        : resumen.continuidad_iaaps;

    const registrosFiltrados = codigoFiltro
        ? resumen.registros_rem.filter((r) => r.codigo_indicador === codigoFiltro)
        : resumen.registros_rem;

    const indicadorSeleccionado = opcionesIndicadores.find((o) => o.codigo === codigoFiltro);
    const ultimoIAAPS = cortesFiltrados.at(-1);
    const porcentajeActual = ultimoIAAPS ? Number(ultimoIAAPS.porcentaje_obtenido) : 0;
    const brechaActual = Math.max(0, Number((100 - porcentajeActual).toFixed(2)));
    const metaReferencia = ultimoIAAPS?.meta_exigida
        ? Number(ultimoIAAPS.meta_exigida)
        : indicadorSeleccionado
          ? indicadorSeleccionado.meta_anual
          : indicadores.length > 0
            ? Number(
                  (
                      indicadores.reduce((acc, i) => acc + Number(i.meta_anual ?? i.meta_esperada_pct), 0) /
                      indicadores.length
                  ).toFixed(1)
              )
            : 80.0;

    const brechaTotalPrestaciones = cortesFiltrados.reduce(
        (acc, c) => acc + Number(c.brecha_prestaciones || 0),
        0
    );

    const etiquetasMeses = cortesFiltrados.map(
        (c) => `${c.mes} ${c.anio}${c.codigo_indicador ? ` (${c.codigo_indicador})` : ''}`
    );

    const dataLineas = {
        labels: etiquetasMeses.length > 0 ? etiquetasMeses : ['Sin cortes'],
        datasets: [
            {
                label: 'Cumplimiento Obtenido (%)',
                data: cortesFiltrados.map((c) => c.porcentaje_obtenido),
                borderColor: '#126B71',
                backgroundColor: 'rgba(23, 133, 140, 0.14)',
                borderWidth: 3,
                pointBackgroundColor: '#0E5459',
                pointRadius: 5,
                tension: 0.3,
                fill: true,
            },
            {
                label: 'Meta Exigida del Corte (%)',
                data: cortesFiltrados.map((c) => c.meta_exigida ?? metaReferencia),
                borderColor: '#059669',
                borderDash: [6, 6],
                borderWidth: 2,
                pointRadius: 0,
                fill: false,
            },
        ],
    };

    const dataPie = {
        labels: ['Cobertura Lograda (%)', 'Brecha por Cubrir (%)'],
        datasets: [
            {
                data: ultimoIAAPS ? [porcentajeActual, brechaActual] : [0, 100],
                backgroundColor: ['#17858C', '#e2e8f0'],
                borderColor: ['#ffffff', '#ffffff'],
                borderWidth: 2,
            },
        ],
    };

    const registrosOrdenados = [...registrosFiltrados].reverse();
    const dataBarras = {
        labels: registrosOrdenados.map(
            (r) => `${r.mes} ${r.anio} (${r.codigo_indicador || r.hoja_excel})`
        ),
        datasets: [
            {
                label: 'Pacientes Compensados Consolidados (REM + Extrasistema)',
                data: registrosOrdenados.map((r) => r.valor_obtenido),
                backgroundColor: '#0E5459',
                borderRadius: 6,
            },
        ],
    };

    const opcionesComunes = {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            legend: {
                position: 'bottom',
                labels: { boxWidth: 12, font: { size: 12 } },
            },
        },
    };

    return (
        <div className="max-w-7xl mx-auto space-y-6">
            <div className="flex flex-wrap justify-between items-center gap-4 border-b border-slate-200 pb-4">
                <div>
                    <h2 className="text-2xl font-bold text-slate-800">
                        Dashboard Ejecutivo — Dirección CESFAM Santa Rosa
                    </h2>
                    <p className="text-sm text-slate-500">
                        Análisis visual de cumplimiento IAAPS, Metas Ley 19.813 y brechas de prestaciones
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                    <select
                        value={codigoFiltro}
                        onChange={(e) => setCodigoFiltro(e.target.value)}
                        className="border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white font-semibold text-slate-700"
                    >
                        <option value="">Todos los Indicadores</option>
                        {opcionesIndicadores.map((ind) => (
                            <option key={ind.codigo} value={ind.codigo}>
                                {ind.codigo} — {ind.nombre} ({ind.cortes > 0 ? `${ind.cortes} corte(s)` : 'sin cargas'})
                            </option>
                        ))}
                    </select>

                    <select
                        value={anioSeleccionado}
                        onChange={(e) => setAnioSeleccionado(e.target.value)}
                        className="border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white font-semibold text-slate-700"
                    >
                        <option value="">Todos los años (Histórico)</option>
                        <option value="2026">Año 2026</option>
                        <option value="2025">Año 2025</option>
                        <option value="2024">Año 2024</option>
                    </select>
                </div>
            </div>

            {/* Tarjetas KPI */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
                    <p className="text-xs font-bold text-slate-500 uppercase">Último Cumplimiento Evaluado</p>
                    <div className="flex items-baseline justify-between mt-2">
                        <p className="text-3xl font-extrabold text-brand-800">
                            {ultimoIAAPS ? `${porcentajeActual}%` : 'Sin datos'}
                        </p>
                        {ultimoIAAPS?.estado_cumplimiento && (
                            <span
                                className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                                    ESTILOS_ESTADO[ultimoIAAPS.estado_cumplimiento] ||
                                    'bg-slate-100 text-slate-700'
                                }`}
                            >
                                {ultimoIAAPS.estado_cumplimiento.replaceAll('_', ' ')}
                            </span>
                        )}
                    </div>
                    <p className="text-xs text-slate-400 mt-1">
                        {ultimoIAAPS
                            ? `${ultimoIAAPS.codigo_indicador || ''} • ${ultimoIAAPS.mes} ${ultimoIAAPS.anio}`
                            : 'Sin cortes cargados'}
                    </p>
                </div>

                <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
                    <p className="text-xs font-bold text-slate-500 uppercase">Meta Exigida de Referencia</p>
                    <p className="text-3xl font-extrabold text-teal-700 mt-2">{metaReferencia}%</p>
                    <p className="text-xs text-slate-400 mt-1">
                        {codigoFiltro
                            ? `Meta asociada a ${codigoFiltro}`
                            : `${opcionesIndicadores.length} indicador(es) disponible(s)`}
                    </p>
                </div>

                <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
                    <p className="text-xs font-bold text-slate-500 uppercase">Brecha de Prestaciones Acumulada</p>
                    <p className="text-3xl font-extrabold text-slate-800 mt-2">
                        {brechaTotalPrestaciones}
                    </p>
                    <p className="text-xs text-slate-400 mt-1">
                        En {cortesFiltrados.length} evaluación(es) vigente(s)
                    </p>
                </div>
            </div>

            {cargando ? (
                <p className="text-slate-500">Generando visualizaciones...</p>
            ) : (
                <>
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                        <div className="lg:col-span-2 bg-white p-6 rounded-xl shadow-sm border border-slate-200 flex flex-col">
                            <div className="flex justify-between items-center mb-4">
                                <div>
                                    <h3 className="font-bold text-slate-800">Evolución Mensual de Cumplimiento (%)</h3>
                                    <p className="text-xs text-slate-500">Tendencia frente a la meta exigida por corte</p>
                                </div>
                                <button
                                    onClick={() => exportarGraficoPNG(lineChartRef, 'Evolucion_IAAPS')}
                                    className="bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold px-3 py-1.5 rounded-lg transition-colors"
                                >
                                    <i className="fa-solid fa-download mr-1.5"></i>Exportar PNG
                                </button>
                            </div>
                            <div className="h-72">
                                <Line
                                    ref={lineChartRef}
                                    data={dataLineas}
                                    plugins={[fondoBlancoPlugin]}
                                    options={{
                                        ...opcionesComunes,
                                        scales: {
                                            y: { min: 0, max: 100, ticks: { callback: (v) => `${v}%` } },
                                        },
                                    }}
                                />
                            </div>
                        </div>

                        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 flex flex-col">
                            <div className="flex justify-between items-center mb-4">
                                <div>
                                    <h3 className="font-bold text-slate-800">Distribución de Cobertura</h3>
                                    <p className="text-xs text-slate-500">
                                        {ultimoIAAPS ? `${ultimoIAAPS.mes} ${ultimoIAAPS.anio}` : 'Último corte'}
                                    </p>
                                </div>
                                <button
                                    onClick={() => exportarGraficoPNG(pieChartRef, 'Cobertura_Circular')}
                                    className="bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold px-3 py-1.5 rounded-lg transition-colors"
                                >
                                    <i className="fa-solid fa-download mr-1.5"></i>Exportar PNG
                                </button>
                            </div>
                            <div className="h-72">
                                <Pie
                                    ref={pieChartRef}
                                    data={dataPie}
                                    plugins={[fondoBlancoPlugin]}
                                    options={opcionesComunes}
                                />
                            </div>
                        </div>
                    </div>

                    <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
                        <div className="flex justify-between items-center mb-4">
                            <div>
                                <h3 className="font-bold text-slate-800">Pacientes Compensados por Corte e Indicador</h3>
                                <p className="text-xs text-slate-500">Comparativa de volumen efectivo (REM + Extrasistema)</p>
                            </div>
                            <button
                                onClick={() => exportarGraficoPNG(barChartRef, 'Pacientes_Compensados')}
                                className="bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold px-3 py-1.5 rounded-lg transition-colors"
                            >
                                <i className="fa-solid fa-download mr-1.5"></i>Exportar PNG
                            </button>
                        </div>
                        <div className="h-72">
                            <Bar
                                ref={barChartRef}
                                data={dataBarras}
                                plugins={[fondoBlancoPlugin]}
                                options={{
                                    ...opcionesComunes,
                                    scales: { y: { beginAtZero: true } },
                                }}
                            />
                        </div>
                    </div>

                    {/* Tabla Semáforo Ejecutivo */}
                    <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                        <div className="px-6 py-4 border-b border-slate-200">
                            <h3 className="font-bold text-slate-800">Semáforo de Cumplimiento por Corte Evaluado</h3>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="min-w-full divide-y divide-slate-200 text-sm">
                                <thead className="bg-slate-800 text-slate-200 text-xs uppercase">
                                    <tr>
                                        <th className="px-6 py-3 text-left">Indicador</th>
                                        <th className="px-6 py-3 text-left">Instrumento</th>
                                        <th className="px-6 py-3 text-left">Período</th>
                                        <th className="px-6 py-3 text-right">Logro (%)</th>
                                        <th className="px-6 py-3 text-right">Meta Exigida</th>
                                        <th className="px-6 py-3 text-right">Faltantes</th>
                                        <th className="px-6 py-3 text-center">Estado</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-200">
                                    {cortesFiltrados.map((c) => (
                                        <tr key={c.id_cont} className="hover:bg-slate-50">
                                            <td className="px-6 py-3 font-mono font-bold text-brand-800">
                                                {c.codigo_indicador || 'GENERAL'}
                                            </td>
                                            <td className="px-6 py-3 text-xs font-semibold text-slate-600">
                                                {c.instrumento || 'IAAPS'}
                                            </td>
                                            <td className="px-6 py-3">{c.mes} {c.anio}</td>
                                            <td className="px-6 py-3 text-right font-extrabold text-slate-800">
                                                {c.porcentaje_obtenido}%
                                            </td>
                                            <td className="px-6 py-3 text-right text-slate-600">
                                                {c.meta_exigida ?? '-'}%
                                            </td>
                                            <td className="px-6 py-3 text-right font-semibold text-slate-700">
                                                {c.brecha_prestaciones ?? 0}
                                            </td>
                                            <td className="px-6 py-3 text-center">
                                                <span
                                                    className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                                                        ESTILOS_ESTADO[c.estado_cumplimiento] ||
                                                        'bg-slate-100 text-slate-700'
                                                    }`}
                                                >
                                                    {(c.estado_cumplimiento || 'EVALUADO').replaceAll('_', ' ')}
                                                </span>
                                            </td>
                                        </tr>
                                    ))}
                                    {cortesFiltrados.length === 0 && (
                                        <tr>
                                            <td colSpan="7" className="px-6 py-6 text-center text-slate-400">
                                                No existen cortes evaluados para los filtros seleccionados.
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </>
            )}
        </div>
    );
}