import { useState, useEffect } from 'react';
import api from '../services/api';
import Swal from 'sweetalert2';

const PLANTILLAS_RAPIDAS = [
    {
        etiqueta: 'Diabetes Mellitus 2',
        codigo: 'IAAPS_DM2',
        nombre: 'Compensación Diabetes Mellitus Tipo 2',
        area_programa: 'Cardiovascular',
        meta_esperada_pct: 80,
        hoja_excel: 'REM_General',
        celda_denominador: 'J25',
        celda_numerador: 'M40',
    },
    {
        etiqueta: 'Hipertensión Arterial',
        codigo: 'IAAPS_HTA',
        nombre: 'Compensación Hipertensión Arterial',
        area_programa: 'Cardiovascular',
        meta_esperada_pct: 82,
        hoja_excel: 'REM_Cardio',
        celda_denominador: 'C14',
        celda_numerador: 'G28',
    },
    {
        etiqueta: 'Salud Infantil',
        codigo: 'IAAPS_INF',
        nombre: 'Control de Salud Infantil al Día',
        area_programa: 'Infantil',
        meta_esperada_pct: 90,
        hoja_excel: 'REM_Infantil',
        celda_denominador: 'D18',
        celda_numerador: 'H30',
    },
    {
        etiqueta: 'Cobertura PAP',
        codigo: 'IAAPS_PAP',
        nombre: 'Cobertura Examen PAP Vigente',
        area_programa: 'Mujer',
        meta_esperada_pct: 80,
        hoja_excel: 'REM_Mujer',
        celda_denominador: 'F12',
        celda_numerador: 'K24',
    },
];

export default function ModuloParametrizacion() {
    const [tabActiva, setTabActiva] = useState('metas');
    const [indicadores, setIndicadores] = useState([]);
    const [listaPiv, setListaPiv] = useState([]);
    const [modoEdicion, setModoEdicion] = useState(false);

    // Campos de regla de indicador
    const [codigo, setCodigo] = useState('');
    const [nombre, setNombre] = useState('');
    const [areaPrograma, setAreaPrograma] = useState('Cardiovascular');
    const [esTransversal, setEsTransversal] = useState(false);
    const [formulaTipo, setFormulaTipo] = useState('PORCENTAJE_CON_EXTRASISTEMA');
    const [metaPct, setMetaPct] = useState(80);
    const [hojaExcel, setHojaExcel] = useState('REM_General');
    const [celdaDen, setCeldaDen] = useState('J25');
    const [celdaNum, setCeldaNum] = useState('M40');
    const [usarPiv, setUsarPiv] = useState(false);

    // Campos de Población PIV
    const [pivParametro, setPivParametro] = useState('IAAPS_DM2');
    const [pivMes, setPivMes] = useState('Octubre');
    const [pivAnio, setPivAnio] = useState(2026);
    const [pivValor, setPivValor] = useState('');

    const cargarTodo = async () => {
        try {
            const [resInd, resRes] = await Promise.all([
                api.get('/api/rem/indicadores'),
                api.get('/api/rem/resumen'),
            ]);
            const listaInd = resInd.data || [];
            setIndicadores(listaInd);
            if (listaInd.length > 0 && !pivParametro) {
                setPivParametro(listaInd[0].codigo);
            }
            setListaPiv(resRes.data.parametros_piv || []);
        } catch (err) {
            console.error('Error cargando parametrización:', err);
        }
    };

    useEffect(() => {
        cargarTodo();
    }, []);

    const aplicarPlantilla = (p) => {
        setModoEdicion(false);
        setCodigo(p.codigo);
        setNombre(p.nombre);
        setAreaPrograma(p.area_programa);
        setMetaPct(p.meta_esperada_pct);
        setHojaExcel(p.hoja_excel);
        setCeldaDen(p.celda_denominador);
        setCeldaNum(p.celda_numerador);
    };

    const limpiarFormulario = () => {
        setModoEdicion(false);
        setCodigo('');
        setNombre('');
        setAreaPrograma('Cardiovascular');
        setEsTransversal(false);
        setFormulaTipo('PORCENTAJE_CON_EXTRASISTEMA');
        setMetaPct(80);
        setHojaExcel('REM_General');
        setCeldaDen('J25');
        setCeldaNum('M40');
        setUsarPiv(false);
    };

    const cargarEnFormulario = (ind) => {
        setModoEdicion(true);
        setCodigo(ind.codigo);
        setNombre(ind.nombre);
        setAreaPrograma(ind.area_programa);
        setEsTransversal(ind.es_transversal);
        setFormulaTipo(ind.formula_tipo);
        setMetaPct(ind.meta_esperada_pct);
        setHojaExcel(ind.hoja_excel);
        setCeldaDen(ind.celda_denominador);
        setCeldaNum(ind.celda_numerador);
        setUsarPiv(ind.usar_piv_oficial);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const guardarIndicador = async (e) => {
        e.preventDefault();
        try {
            const res = await api.post('/api/rem/indicadores', {
                codigo,
                nombre,
                area_programa: areaPrograma,
                es_transversal: esTransversal,
                formula_tipo: formulaTipo,
                meta_esperada_pct: Number(metaPct),
                hoja_excel: hojaExcel,
                celda_denominador: celdaDen,
                celda_numerador: celdaNum,
                usar_piv_oficial: usarPiv,
            });
            Swal.fire('Configuración Guardada', res.data.mensaje, 'success');
            limpiarFormulario();
            cargarTodo();
        } catch (err) {
            Swal.fire('Error', err.response?.data?.detail || 'No se pudo guardar el indicador', 'error');
        }
    };

    const guardarPiv = async (e) => {
        e.preventDefault();
        try {
            const res = await api.post('/api/rem/piv', {
                mes: pivMes,
                anio: Number(pivAnio),
                parametro: pivParametro,
                valor_obtenido: Number(pivValor),
            });
            Swal.fire('Población PIV Guardada', res.data.mensaje, 'success');
            setPivValor('');
            cargarTodo();
        } catch (err) {
            Swal.fire('Error', err.response?.data?.detail || 'No se pudo guardar el PIV', 'error');
        }
    };

    return (
        <div className="space-y-6">
            {/* Selector de Sub-módulo */}
            <div className="flex flex-wrap gap-3 bg-white p-2 rounded-2xl border border-slate-200 shadow-sm w-fit">
                <button
                    type="button"
                    onClick={() => setTabActiva('metas')}
                    className={`px-5 py-2.5 rounded-xl text-sm font-bold transition-all flex items-center space-x-2 ${
                        tabActiva === 'metas'
                            ? 'bg-brand-800 text-white shadow'
                            : 'text-slate-600 hover:bg-slate-100'
                    }`}
                >
                    <i className="fa-solid fa-bullseye"></i>
                    <span>1. Reglas de Metas y Celdas Excel</span>
                </button>
                <button
                    type="button"
                    onClick={() => setTabActiva('piv')}
                    className={`px-5 py-2.5 rounded-xl text-sm font-bold transition-all flex items-center space-x-2 ${
                        tabActiva === 'piv'
                            ? 'bg-brand-800 text-white shadow'
                            : 'text-slate-600 hover:bg-slate-100'
                    }`}
                >
                    <i className="fa-solid fa-users-rectangle"></i>
                    <span>2. Población Bajo Control (PIV)</span>
                </button>
            </div>

            {tabActiva === 'metas' ? (
                <div className="space-y-8">
                    <div
                        className={`rounded-2xl shadow-sm border p-6 md:p-8 transition-colors ${
                            modoEdicion
                                ? 'bg-amber-50/40 border-amber-300'
                                : 'bg-white border-slate-200'
                        }`}
                    >
                        {/* Encabezado y Plantillas en 1 Clic */}
                        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5 mb-6">
                            <div>
                                <span className="text-xs font-bold uppercase tracking-wider text-brand-600">
                                    {modoEdicion ? 'Modo Edición Activo' : 'Nueva Regla Sanitaria'}
                                </span>
                                <h3 className="text-xl font-extrabold text-slate-800 mt-0.5">
                                    {modoEdicion
                                        ? `Editando indicador: ${codigo}`
                                        : 'Configurar Indicador y Ubicación en Planilla REM'}
                                </h3>
                            </div>

                            {modoEdicion ? (
                                <button
                                    type="button"
                                    onClick={limpiarFormulario}
                                    className="bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 font-bold px-4 py-2 rounded-xl text-xs"
                                >
                                    <i className="fa-solid fa-xmark mr-1.5"></i>Cancelar Edición
                                </button>
                            ) : (
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="text-xs font-semibold text-slate-500 mr-1">
                                        Plantillas rápidas:
                                    </span>
                                    {PLANTILLAS_RAPIDAS.map((p) => (
                                        <button
                                            key={p.codigo}
                                            type="button"
                                            onClick={() => aplicarPlantilla(p)}
                                            className="bg-brand-50 hover:bg-brand-100 text-brand-800 border border-brand-200 text-xs font-bold px-3 py-1.5 rounded-lg transition-colors"
                                        >
                                            + {p.etiqueta}
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>

                        <form onSubmit={guardarIndicador} className="space-y-6">
                            {/* Bloque A: Identificación */}
                            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                                <div className="md:col-span-3">
                                    <label className="block text-xs font-bold text-slate-700 mb-1">
                                        Código Corto
                                    </label>
                                    <input
                                        type="text"
                                        value={codigo}
                                        onChange={(e) => setCodigo(e.target.value)}
                                        placeholder="Ej: IAAPS_DM2"
                                        className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm uppercase font-mono bg-white focus:ring-2 focus:ring-brand-500 focus:outline-none"
                                        required
                                    />
                                </div>

                                <div className="md:col-span-6">
                                    <label className="block text-xs font-bold text-slate-700 mb-1">
                                        Nombre Descriptivo de la Meta
                                    </label>
                                    <input
                                        type="text"
                                        value={nombre}
                                        onChange={(e) => setNombre(e.target.value)}
                                        placeholder="Ej: Compensación Diabetes Mellitus Tipo 2"
                                        className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm bg-white focus:ring-2 focus:ring-brand-500 focus:outline-none"
                                        required
                                    />
                                </div>

                                <div className="md:col-span-3">
                                    <label className="block text-xs font-bold text-slate-700 mb-1">
                                        Programa Clínico
                                    </label>
                                    <select
                                        value={areaPrograma}
                                        onChange={(e) => setAreaPrograma(e.target.value)}
                                        className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm bg-white focus:ring-2 focus:ring-brand-500 focus:outline-none"
                                    >
                                        <option value="Cardiovascular">Cardiovascular</option>
                                        <option value="Infantil">Infantil</option>
                                        <option value="Mujer">Mujer</option>
                                        <option value="Adulto Mayor">Adulto Mayor</option>
                                        <option value="Odontológico">Odontológico</option>
                                        <option value="Transversal">Transversal</option>
                                    </select>
                                </div>
                            </div>

                            {/* Bloque B: Esquema Visual de Planilla Excel */}
                            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 space-y-4">
                                <div className="flex items-center justify-between">
                                    <h4 className="text-sm font-bold text-slate-800 flex items-center space-x-2">
                                        <i className="fa-solid fa-table-cells text-brand-600"></i>
                                        <span>¿De qué celdas del Excel se extraen los datos?</span>
                                    </h4>
                                    <span className="text-xs text-slate-500">
                                        Coordenadas exactas de la planilla REM
                                    </span>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                                    <div>
                                        <label className="block text-xs font-bold text-slate-700 mb-1">
                                            1. Nombre de la Pestaña
                                        </label>
                                        <input
                                            type="text"
                                            value={hojaExcel}
                                            onChange={(e) => setHojaExcel(e.target.value)}
                                            placeholder="Ej: REM_General"
                                            className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm bg-white"
                                            required
                                        />
                                        <span className="text-[11px] text-slate-400">Hoja inferior del libro</span>
                                    </div>

                                    <div>
                                        <label className="block text-xs font-bold text-slate-700 mb-1">
                                            2. Celda Total Pacientes
                                        </label>
                                        <input
                                            type="text"
                                            value={celdaDen}
                                            onChange={(e) => setCeldaDen(e.target.value)}
                                            placeholder="Ej: J25"
                                            className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm uppercase font-mono bg-white"
                                            required
                                        />
                                        <span className="text-[11px] text-slate-400">Población base (Denominador)</span>
                                    </div>

                                    <div>
                                        <label className="block text-xs font-bold text-slate-700 mb-1">
                                            3. Celda Logrados / Compensados
                                        </label>
                                        <input
                                            type="text"
                                            value={celdaNum}
                                            onChange={(e) => setCeldaNum(e.target.value)}
                                            placeholder="Ej: M40"
                                            className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm uppercase font-mono bg-white"
                                            required
                                        />
                                        <span className="text-[11px] text-slate-400">Pacientes en meta (Numerador)</span>
                                    </div>

                                    <div>
                                        <label className="block text-xs font-bold text-slate-700 mb-1">
                                            4. Porcentaje Exigido (%)
                                        </label>
                                        <input
                                            type="number"
                                            step="0.1"
                                            value={metaPct}
                                            onChange={(e) => setMetaPct(e.target.value)}
                                            className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm font-bold text-brand-800 bg-white"
                                            required
                                        />
                                        <span className="text-[11px] text-slate-400">Umbral para cumplir meta</span>
                                    </div>
                                </div>
                            </div>

                            {/* Bloque C: Fórmula y Opciones */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">
                                        Regla de Cálculo
                                    </label>
                                    <select
                                        value={formulaTipo}
                                        onChange={(e) => setFormulaTipo(e.target.value)}
                                        className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm bg-white"
                                    >
                                        <option value="PORCENTAJE_CON_EXTRASISTEMA">
                                            Sumar REM + Atenciones Extrasistema (Recomendado)
                                        </option>
                                        <option value="PORCENTAJE_SIMPLE">
                                            Calcular solo con datos del Excel REM
                                        </option>
                                    </select>
                                    <p className="text-xs text-brand-700 mt-1.5 font-medium">
                                        <i className="fa-solid fa-calculator mr-1.5"></i>
                                        {formulaTipo === 'PORCENTAJE_CON_EXTRASISTEMA'
                                            ? `Fórmula: (Celda ${celdaNum || 'M40'} + Extrasistema) ÷ ${usarPiv ? 'Población PIV' : `Celda ${celdaDen || 'J25'}`} × 100`
                                            : `Fórmula: Celda ${celdaNum || 'M40'} ÷ ${usarPiv ? 'Población PIV' : `Celda ${celdaDen || 'J25'}`} × 100`}
                                    </p>
                                </div>

                                <div className="space-y-2.5 bg-brand-50/60 border border-brand-100 p-4 rounded-xl">
                                    <label className="flex items-center space-x-2.5 text-xs font-semibold text-slate-700 cursor-pointer">
                                        <input
                                            type="checkbox"
                                            checked={esTransversal}
                                            onChange={(e) => setEsTransversal(e.target.checked)}
                                            className="rounded text-brand-700 focus:ring-brand-500"
                                        />
                                        <span>Visible para todos los Jefes de Programa (Indicador Transversal)</span>
                                    </label>
                                    <label className="flex items-center space-x-2.5 text-xs font-semibold text-slate-700 cursor-pointer">
                                        <input
                                            type="checkbox"
                                            checked={usarPiv}
                                            onChange={(e) => setUsarPiv(e.target.checked)}
                                            className="rounded text-brand-700 focus:ring-brand-500"
                                        />
                                        <span>Usar población oficial PIV como total por defecto</span>
                                    </label>
                                </div>
                            </div>

                            <div className="flex justify-end pt-2">
                                <button
                                    type="submit"
                                    className="bg-brand-800 hover:bg-brand-900 text-white font-bold px-6 py-3 rounded-xl text-sm shadow-md transition-all flex items-center space-x-2"
                                >
                                    <i className="fa-solid fa-floppy-disk"></i>
                                    <span>{modoEdicion ? 'Guardar Cambios' : 'Guardar Regla de Indicador'}</span>
                                </button>
                            </div>
                        </form>
                    </div>

                    {/* Listado de Indicadores Activos */}
                    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
                        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
                            <h3 className="font-bold text-slate-800 text-base">
                                Indicadores Configurados en el Establecimiento ({indicadores.length})
                            </h3>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="min-w-full divide-y divide-slate-200 text-sm">
                                <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
                                    <tr>
                                        <th className="px-6 py-3.5 text-left font-bold">Indicador</th>
                                        <th className="px-6 py-3.5 text-left font-bold">Programa</th>
                                        <th className="px-6 py-3.5 text-left font-bold">Origen Excel</th>
                                        <th className="px-6 py-3.5 text-right font-bold">Meta</th>
                                        <th className="px-6 py-3.5 text-center font-bold">Acción</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-200">
                                    {indicadores.map((ind) => (
                                        <tr key={ind.id_indicador} className="hover:bg-brand-50/30 transition-colors">
                                            <td className="px-6 py-4">
                                                <span className="font-mono text-xs font-bold text-brand-800 bg-brand-50 border border-brand-200 px-2 py-0.5 rounded">
                                                    {ind.codigo}
                                                </span>
                                                <p className="font-semibold text-slate-800 mt-1">{ind.nombre}</p>
                                            </td>
                                            <td className="px-6 py-4 text-slate-600 font-medium">
                                                {ind.area_programa}
                                                {ind.es_transversal && (
                                                    <span className="ml-2 text-[10px] font-bold uppercase bg-teal-100 text-teal-800 px-2 py-0.5 rounded-full">
                                                        Transversal
                                                    </span>
                                                )}
                                            </td>
                                            <td className="px-6 py-4 text-xs font-mono text-slate-600">
                                                Hoja: <strong>{ind.hoja_excel}</strong>
                                                <br />
                                                Logro: <strong>{ind.celda_numerador}</strong> / Total:{' '}
                                                <strong>{ind.celda_denominador}</strong>
                                            </td>
                                            <td className="px-6 py-4 text-right font-extrabold text-brand-800">
                                                {ind.meta_esperada_pct}%
                                            </td>
                                            <td className="px-6 py-4 text-center">
                                                <button
                                                    type="button"
                                                    onClick={() => cargarEnFormulario(ind)}
                                                    className="bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 font-bold text-xs px-3.5 py-1.5 rounded-lg transition-colors"
                                                >
                                                    <i className="fa-solid fa-pen mr-1.5"></i>Editar
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                    {indicadores.length === 0 && (
                                        <tr>
                                            <td colSpan="5" className="px-6 py-8 text-center text-slate-400">
                                                Aún no hay indicadores creados. Usa una plantilla rápida arriba para comenzar.
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            ) : (
                /* Sub-módulo 2: Población Bajo Control PIV */
                <div className="space-y-6">
                    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 md:p-8">
                        <div className="border-b border-slate-200 pb-4 mb-6">
                            <h3 className="text-xl font-extrabold text-slate-800">
                                Registrar Población Bajo Control Oficial (PIV)
                            </h3>
                            <p className="text-sm text-slate-500 mt-1">
                                El PIV es el padrón oficial validado por FONASA/MINSAL que actúa como denominador oficial del indicador.
                            </p>
                        </div>

                        <form onSubmit={guardarPiv} className="grid grid-cols-1 md:grid-cols-5 gap-4 items-end">
                            <div className="md:col-span-2">
                                <label className="block text-xs font-bold text-slate-700 mb-1">
                                    Indicador Asociado
                                </label>
                                {indicadores.length > 0 ? (
                                    <select
                                        value={pivParametro}
                                        onChange={(e) => setPivParametro(e.target.value)}
                                        className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm bg-white"
                                    >
                                        {indicadores.map((i) => (
                                            <option key={i.codigo} value={i.codigo}>
                                                {i.codigo} — {i.nombre}
                                            </option>
                                        ))}
                                    </select>
                                ) : (
                                    <input
                                        type="text"
                                        value={pivParametro}
                                        onChange={(e) => setPivParametro(e.target.value)}
                                        placeholder="Ej: IAAPS_DM2"
                                        className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm uppercase"
                                        required
                                    />
                                )}
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-slate-700 mb-1">Mes</label>
                                <input
                                    type="text"
                                    value={pivMes}
                                    onChange={(e) => setPivMes(e.target.value)}
                                    className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm"
                                    required
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-slate-700 mb-1">Año</label>
                                <input
                                    type="number"
                                    value={pivAnio}
                                    onChange={(e) => setPivAnio(e.target.value)}
                                    className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm"
                                    required
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-slate-700 mb-1">
                                    Total Inscritos PIV
                                </label>
                                <input
                                    type="number"
                                    min={0}
                                    value={pivValor}
                                    onChange={(e) => setPivValor(e.target.value)}
                                    placeholder="Ej: 500"
                                    className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm font-bold"
                                    required
                                />
                            </div>

                            <div className="md:col-span-5 flex justify-end pt-2">
                                <button
                                    type="submit"
                                    className="bg-brand-800 hover:bg-brand-900 text-white font-bold py-2.5 px-6 rounded-xl text-sm shadow"
                                >
                                    <i className="fa-solid fa-check mr-2"></i>Guardar Población PIV
                                </button>
                            </div>
                        </form>
                    </div>

                    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
                        <table className="min-w-full divide-y divide-slate-200 text-sm">
                            <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
                                <tr>
                                    <th className="px-6 py-3.5 text-left font-bold">Indicador</th>
                                    <th className="px-6 py-3.5 text-left font-bold">Período</th>
                                    <th className="px-6 py-3.5 text-right font-bold">Población PIV Oficial</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200">
                                {listaPiv.map((p) => (
                                    <tr key={p.id_piv} className="hover:bg-slate-50">
                                        <td className="px-6 py-3.5 font-mono font-bold text-brand-800">{p.parametro}</td>
                                        <td className="px-6 py-3.5">{p.mes} {p.anio}</td>
                                        <td className="px-6 py-3.5 text-right font-extrabold text-slate-800">
                                            {p.valor_obtenido} pacientes
                                        </td>
                                    </tr>
                                ))}
                                {listaPiv.length === 0 && (
                                    <tr>
                                        <td colSpan="3" className="px-6 py-6 text-center text-slate-400">
                                            No hay poblaciones PIV registradas aún.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}
        </div>
    );
}