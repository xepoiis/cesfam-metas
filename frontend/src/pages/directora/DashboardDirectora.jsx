import { useState, useEffect, useRef } from 'react';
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

export default function DashboardDirectora() {
    const [resumen, setResumen] = useState({
        registros_rem: [],
        parametros_piv: [],
        continuidad_iaaps: [],
    });
    const [indicadores, setIndicadores] = useState([]);
    const [anioSeleccionado, setAnioSeleccionado] = useState('');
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
                api.get('/api/rem/indicadores'),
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

    const exportarGraficoPNG = (chartRef, nombreArchivo) => {
        const chart = chartRef.current;
        if (!chart) return;
        const urlImagen = chart.toBase64Image('image/png', 1);
        const enlace = document.createElement('a');
        enlace.href = urlImagen;
        enlace.download = `${nombreArchivo}_${anioSeleccionado || 'Historico'}.png`;
        enlace.click();
    };

    const ultimoIAAPS = resumen.continuidad_iaaps.at(-1);
    const porcentajeActual = ultimoIAAPS ? Number(ultimoIAAPS.porcentaje_obtenido) : 0;
    const brechaActual = Math.max(0, Number((100 - porcentajeActual).toFixed(2)));
    const metaReferencia = indicadores.length > 0
        ? Number((indicadores.reduce((acc, i) => acc + i.meta_esperada_pct, 0) / indicadores.length).toFixed(1))
        : 80.0;

    const etiquetasMeses = resumen.continuidad_iaaps.map((c) => `${c.mes} ${c.anio}`);
    const dataLineas = {
        labels: etiquetasMeses.length > 0 ? etiquetasMeses : ['Sin cortes'],
        datasets: [
            {
                label: 'Cumplimiento IAAPS (%)',
                data: resumen.continuidad_iaaps.map((c) => c.porcentaje_obtenido),
                borderColor: '#1e40af',
                backgroundColor: 'rgba(30, 64, 175, 0.12)',
                borderWidth: 3,
                pointBackgroundColor: '#1e40af',
                pointRadius: 5,
                tension: 0.3,
                fill: true,
            },
            {
                label: `Meta Normativa (${metaReferencia}%)`,
                data: etiquetasMeses.map(() => metaReferencia),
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
                backgroundColor: ['#0f766e', '#e2e8f0'],
                borderColor: ['#ffffff', '#ffffff'],
                borderWidth: 2,
            },
        ],
    };

    const registrosOrdenados = [...resumen.registros_rem].reverse();
    const dataBarras = {
        labels: registrosOrdenados.map((r) => `${r.mes} ${r.anio} (${r.hoja_excel})`),
        datasets: [
            {
                label: 'Pacientes Compensados Consolidados',
                data: registrosOrdenados.map((r) => r.valor_obtenido),
                backgroundColor: '#2563eb',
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
                        Análisis visual de cumplimiento sanitario, brechas de cobertura y evolución histórica
                    </p>
                </div>

                <div className="flex items-center space-x-3">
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

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
                    <p className="text-xs font-bold text-slate-500 uppercase">Último Cumplimiento IAAPS</p>
                    <div className="flex items-baseline justify-between mt-2">
                        <p className="text-3xl font-extrabold text-brand-800">
                            {ultimoIAAPS ? `${porcentajeActual}%` : 'Sin datos'}
                        </p>
                        {ultimoIAAPS && (
                            <span
                                className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                                    porcentajeActual >= metaReferencia
                                        ? 'bg-emerald-100 text-emerald-800'
                                        : 'bg-amber-100 text-amber-800'
                                }`}
                            >
                                {porcentajeActual >= metaReferencia ? 'En Meta' : 'Bajo Meta'}
                            </span>
                        )}
                    </div>
                    <p className="text-xs text-slate-400 mt-1">
                        {ultimoIAAPS ? `Corte: ${ultimoIAAPS.mes} ${ultimoIAAPS.anio}` : 'Sin cortes cargados'}
                    </p>
                </div>

                <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
                    <p className="text-xs font-bold text-slate-500 uppercase">Meta Institucional Promedio</p>
                    <p className="text-3xl font-extrabold text-teal-700 mt-2">{metaReferencia}%</p>
                    <p className="text-xs text-slate-400 mt-1">
                        {indicadores.length} indicador(es) parametrizado(s)
                    </p>
                </div>

                <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
                    <p className="text-xs font-bold text-slate-500 uppercase">Cortes REM Evaluados</p>
                    <p className="text-3xl font-extrabold text-slate-800 mt-2">{resumen.registros_rem.length}</p>
                    <p className="text-xs text-slate-400 mt-1">Consolidados con aportes extrasistema</p>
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
                                    <p className="text-xs text-slate-500">Tendencia histórica frente a la meta normativa</p>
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
                                        {ultimoIAAPS ? `${ultimoIAAPS.mes} ${ultimoIAAPS.anio}` : 'Último corte disponible'}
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
                                <h3 className="font-bold text-slate-800">Pacientes Compensados por Corte y Hoja REM</h3>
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
                </>
            )}
        </div>
    );
}