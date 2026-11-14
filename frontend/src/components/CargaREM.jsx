import { useState, useEffect } from 'react';
import api from '../services/api';

const MESES = [
    'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
    'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
];

const INDICADORES_BASE = [
    { codigo: 'IAAPS_DM2', nombre: 'IAAPS - Compensación Diabetes Mellitus Tipo 2', meta_esperada_pct: 80.0, hoja_excel: 'REM_General', celda_denominador: 'J25', celda_numerador: 'M40', usar_piv_oficial: false },
];

export default function CargaREM() {
    const [indicadores, setIndicadores] = useState(INDICADORES_BASE);
    const [archivo, setArchivo] = useState(null);
    const [nombreHoja, setNombreHoja] = useState('REM_General');
    const [mes, setMes] = useState('Octubre');
    const [anio, setAnio] = useState(2026);
    const [codigoIndicador, setCodigoIndicador] = useState('IAAPS_DM2');
    const [metaEsperada, setMetaEsperada] = useState(80.0);
    const [celdaPob, setCeldaPob] = useState('J25');
    const [celdaComp, setCeldaComp] = useState('M40');
    const [usarPivOficial, setUsarPivOficial] = useState(false);

    const [resultado, setResultado] = useState(null);
    const [cargando, setCargando] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        api.get('/api/rem/indicadores')
            .then((res) => {
                if (res.data && res.data.length > 0) {
                    setIndicadores(res.data);
                    const primero = res.data[0];
                    setCodigoIndicador(primero.codigo);
                    setMetaEsperada(primero.meta_esperada_pct);
                    setNombreHoja(primero.hoja_excel);
                    setCeldaPob(primero.celda_denominador);
                    setCeldaComp(primero.celda_numerador);
                    setUsarPivOficial(primero.usar_piv_oficial);
                }
            })
            .catch(() => {});
    }, []);

    const manejarCambioIndicador = (nuevoCodigo) => {
        setCodigoIndicador(nuevoCodigo);
        const encontrado = indicadores.find((i) => i.codigo === nuevoCodigo);
        if (encontrado) {
            setMetaEsperada(encontrado.meta_esperada_pct ?? encontrado.meta ?? 80.0);
            if (encontrado.hoja_excel) setNombreHoja(encontrado.hoja_excel);
            if (encontrado.celda_denominador) setCeldaPob(encontrado.celda_denominador);
            if (encontrado.celda_numerador) setCeldaComp(encontrado.celda_numerador);
            if (typeof encontrado.usar_piv_oficial === 'boolean') setUsarPivOficial(encontrado.usar_piv_oficial);
        }
    };

    const manejarSubida = async (e) => {
        e.preventDefault();
        if (!archivo) {
            setError('Debes seleccionar una planilla Excel (.xlsx o .xlsm).');
            return;
        }

        const formData = new FormData();
        formData.append('archivo', archivo);
        formData.append('nombre_hoja', nombreHoja.trim());
        formData.append('mes', mes);
        formData.append('anio', Number(anio));
        formData.append('codigo_indicador', codigoIndicador);
        formData.append('meta_esperada_pct', Number(metaEsperada));
        formData.append('celda_pob', celdaPob.trim().toUpperCase());
        formData.append('celda_comp', celdaComp.trim().toUpperCase());
        formData.append('usar_piv_oficial', usarPivOficial ? 'true' : 'false');

        setCargando(true);
        setError('');
        setResultado(null);

        try {
            const response = await api.post('/api/rem/carga', formData, {
                headers: { 'Content-Type': 'multipart/form-data' },
            });
            setResultado(response.data);
        } catch (err) {
            setError(err.response?.data?.detail || 'Error al procesar la planilla REM.');
        } finally {
            setCargando(false);
        }
    };

    const estilosEstado = {
        CUMPLIDA: 'bg-emerald-100 text-emerald-800 border-emerald-300',
        EN_RIESGO: 'bg-amber-100 text-amber-800 border-amber-300',
        NO_CUMPLIDA: 'bg-rose-100 text-rose-800 border-rose-300',
    };

    return (
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
            <div className="border-b border-slate-200 pb-4 mb-6">
                <h3 className="text-lg font-bold text-slate-800">
                    <i className="fa-solid fa-file-excel text-emerald-600 mr-2"></i>
                    Parametrización Dinámica y Carga REM
                </h3>
                <p className="text-sm text-slate-500 mt-1">
                    Extrae indicadores desde planillas MINSAL, cruza con PIV y Extrasistema y registra auditoría JSONB.
                </p>
            </div>

            <form onSubmit={manejarSubida} className="space-y-5">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                        <label className="block text-xs font-bold text-slate-600 uppercase mb-1">Indicador / Meta</label>
                        <select
                            value={codigoIndicador}
                            onChange={(e) => manejarCambioIndicador(e.target.value)}
                            className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-brand-500"
                        >
                            {INDICADORES.map((ind) => (
                                <option key={ind.codigo} value={ind.codigo}>{ind.nombre}</option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label className="block text-xs font-bold text-slate-600 uppercase mb-1">Mes de Corte</label>
                        <select
                            value={mes}
                            onChange={(e) => setMes(e.target.value)}
                            className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-brand-500"
                        >
                            {MESES.map((m) => (
                                <option key={m} value={m}>{m}</option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label className="block text-xs font-bold text-slate-600 uppercase mb-1">Año</label>
                        <input
                            type="number"
                            value={anio}
                            onChange={(e) => setAnio(e.target.value)}
                            min={2024}
                            max={2035}
                            className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-brand-500"
                            required
                        />
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    <div>
                        <label className="block text-xs font-bold text-slate-600 uppercase mb-1">Pestaña Excel (Hoja)</label>
                        <input
                            type="text"
                            value={nombreHoja}
                            onChange={(e) => setNombreHoja(e.target.value)}
                            placeholder="Ej: REM_General o REM_A01"
                            className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-brand-500"
                            required
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-bold text-slate-600 uppercase mb-1">Celda Denominador (Pob.)</label>
                        <input
                            type="text"
                            value={celdaPob}
                            onChange={(e) => setCeldaPob(e.target.value)}
                            maxLength={6}
                            placeholder="Ej: J25"
                            className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm uppercase focus:outline-none focus:border-brand-500"
                            required
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-bold text-slate-600 uppercase mb-1">Celda Numerador (Logro)</label>
                        <input
                            type="text"
                            value={celdaComp}
                            onChange={(e) => setCeldaComp(e.target.value)}
                            maxLength={6}
                            placeholder="Ej: M40"
                            className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm uppercase focus:outline-none focus:border-brand-500"
                            required
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-bold text-slate-600 uppercase mb-1">Meta Exigida (%)</label>
                        <input
                            type="number"
                            step="0.1"
                            value={metaEsperada}
                            onChange={(e) => setMetaEsperada(e.target.value)}
                            className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-brand-500"
                            required
                        />
                    </div>
                </div>

                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 bg-slate-50 p-4 rounded-lg border border-slate-200">
                    <div>
                        <label className="block text-xs font-bold text-slate-600 uppercase mb-1">Archivo REM (.xlsx / .xlsm)</label>
                        <input
                            type="file"
                            accept=".xlsx,.xlsm"
                            onChange={(e) => setArchivo(e.target.files[0])}
                            className="text-sm text-slate-600"
                        />
                    </div>

                    <label className="inline-flex items-center space-x-2 text-sm font-medium text-slate-700 cursor-pointer">
                        <input
                            type="checkbox"
                            checked={usarPivOficial}
                            onChange={(e) => setUsarPivOficial(e.target.checked)}
                            className="rounded border-slate-300 text-brand-800 focus:ring-brand-500"
                        />
                        <span>Usar población PIV oficial registrada como denominador</span>
                    </label>
                </div>

                <button
                    type="submit"
                    disabled={cargando}
                    className="w-full md:w-auto bg-brand-800 hover:bg-brand-900 text-white font-bold py-2.5 px-6 rounded-lg shadow transition-colors disabled:opacity-60"
                >
                    {cargando ? (
                        <span><i className="fa-solid fa-spinner fa-spin mr-2"></i>Procesando Motor...</span>
                    ) : (
                        <span><i className="fa-solid fa-calculator mr-2"></i>Procesar Planilla y Calcular Meta</span>
                    )}
                </button>
            </form>

            {error && (
                <div className="mt-5 p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-lg text-sm font-semibold">
                    <i className="fa-solid fa-triangle-exclamation mr-2"></i>{error}
                </div>
            )}

            {resultado && (
                <div className="mt-6 p-5 bg-slate-50 border border-slate-200 rounded-xl space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                        <div>
                            <h4 className="font-bold text-slate-800 text-base">{resultado.mensaje}</h4>
                            <p className="text-xs text-slate-500">
                                Hoja: <strong>{resultado.data.hoja_procesada}</strong> | Denominador: <strong>{resultado.data.fuente_denominador}</strong>
                            </p>
                        </div>
                        <span className={`text-xs font-bold px-3 py-1 rounded-full border ${estilosEstado[resultado.data.estado_meta] || 'bg-slate-100'}`}>
                            {resultado.data.estado_meta}
                        </span>
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
                        <div className="bg-white p-3 rounded-lg border border-slate-200">
                            <p className="text-xs text-slate-500">Población Base</p>
                            <p className="text-xl font-bold text-slate-800">{resultado.data.denominador_final}</p>
                        </div>
                        <div className="bg-white p-3 rounded-lg border border-slate-200">
                            <p className="text-xs text-slate-500">REM + Extrasistema</p>
                            <p className="text-xl font-bold text-slate-800">
                                {resultado.data.pacientes_compensados_rem} + {resultado.data.atenciones_extrasistema}
                            </p>
                        </div>
                        <div className="bg-white p-3 rounded-lg border border-slate-200">
                            <p className="text-xs text-slate-500">Cumplimiento</p>
                            <p className="text-xl font-bold text-brand-800">{resultado.data.cumplimiento_porcentual}%</p>
                        </div>
                        <div className="bg-white p-3 rounded-lg border border-slate-200">
                            <p className="text-xs text-slate-500">Brecha / Faltantes</p>
                            <p className="text-xl font-bold text-slate-800">
                                {resultado.data.brecha_porcentual}% ({resultado.data.pacientes_faltantes} pac.)
                            </p>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}