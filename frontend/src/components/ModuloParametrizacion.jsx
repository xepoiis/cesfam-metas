import { useState, useEffect } from 'react';
import api from '../services/api';
import Swal from 'sweetalert2';

const PLANTILLAS_RAPIDAS = [
    {
        etiqueta: 'Meta 4a: DM2 HbA1c <7%',
        codigo: 'META_4A_DM2',
        nombre: 'Compensación Diabetes Mellitus Tipo 2 (HbA1c <7%)',
        instrumento: 'META_19813',
        area_programa: 'Cardiovascular',
        serie_rem: 'REM_P',
        hoja_excel: 'P4',
        celda_numerador: 'C31',
        origen_denominador: 'CELDA_REM',
        celda_denominador: 'C17',
        formula_denominador: '',
        incluye_extrasistema: true,
        meta_anual: 25.0,
        metas_corte: { '4': 10.0, '7': 16.0, '10': 21.0, '12': 25.0 },
    },
    {
        etiqueta: 'Meta 5: HTA PA <140/90',
        codigo: 'META_5_HTA',
        nombre: 'Compensación Hipertensión Arterial (PA <140/90)',
        instrumento: 'META_19813',
        area_programa: 'Cardiovascular',
        serie_rem: 'REM_P',
        hoja_excel: 'P4',
        celda_numerador: 'C29',
        origen_denominador: 'CELDA_REM',
        celda_denominador: 'C16',
        formula_denominador: '',
        incluye_extrasistema: true,
        meta_anual: 54.0,
        metas_corte: { '4': 20.0, '7': 35.0, '10': 46.0, '12': 54.0 },
    },
    {
        etiqueta: 'Meta 2: Tamizaje PAP',
        codigo: 'META_2_PAP',
        nombre: 'Cobertura Examen PAP Vigente (25-64 años)',
        instrumento: 'META_19813',
        area_programa: 'Mujer',
        serie_rem: 'REM_P',
        hoja_excel: 'P12',
        celda_numerador: 'B12',
        origen_denominador: 'PIV_MENSUAL',
        celda_denominador: 'B24',
        formula_denominador: '',
        incluye_extrasistema: true,
        meta_anual: 80.0,
        metas_corte: { '4': 65.0, '7': 70.0, '10': 76.0, '12': 80.0 },
    },
    {
        etiqueta: 'IAAPS 12: Ingreso Precoz Emb.',
        codigo: 'IAAPS_12_EMB',
        nombre: 'Ingreso Precoz a Control de Embarazo (<14 Semanas)',
        instrumento: 'IAAPS',
        area_programa: 'Mujer',
        serie_rem: 'REM_A',
        hoja_excel: 'A05',
        celda_numerador: 'C13',
        origen_denominador: 'CELDA_REM',
        celda_denominador: 'C11',
        formula_denominador: '',
        incluye_extrasistema: false,
        meta_anual: 92.5,
        metas_corte: { '4': 85.0, '7': 88.0, '10': 90.0, '12': 92.5 },
    },
];

export default function ModuloParametrizacion() {
    const [tabActiva, setTabActiva] = useState('metas');
    const [indicadores, setIndicadores] = useState([]);
    const [listaPiv, setListaPiv] = useState([]);
    const [modoEdicion, setModoEdicion] = useState(false);
    const [indicadorEditandoId, setIndicadorEditandoId] = useState(null);

    const [codigo, setCodigo] = useState('');
    const [nombre, setNombre] = useState('');
    const [instrumento, setInstrumento] = useState('IAAPS');
    const [areaPrograma, setAreaPrograma] = useState('Cardiovascular');
    const [esTransversal, setEsTransversal] = useState(false);
    const [anio, setAnio] = useState(2026);
    const [serieRem, setSerieRem] = useState('REM_P');
    const [hojaExcel, setHojaExcel] = useState('P4');
    const [celdaNum, setCeldaNum] = useState('C31');
    const [origenDenominador, setOrigenDenominador] = useState('CELDA_REM');
    const [celdaDen, setCeldaDen] = useState('C17');
    const [formulaDen, setFormulaDen] = useState('');
    const [parametroPivCustom, setParametroPivCustom] = useState('');
    const [incluyeExtrasistema, setIncluyeExtrasistema] = useState(true);
    const [metaAnual, setMetaAnual] = useState(80);
    const [corte4, setCorte4] = useState(25);
    const [corte7, setCorte7] = useState(50);
    const [corte10, setCorte10] = useState(75);
    const [corte12, setCorte12] = useState(80);
    const [motivoCambio, setMotivoCambio] = useState('');

    const [pivParametro, setPivParametro] = useState('META_4A_DM2');
    const [pivMes, setPivMes] = useState('Junio');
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
        setIndicadorEditandoId(null);
        setCodigo(p.codigo);
        setNombre(p.nombre);
        setInstrumento(p.instrumento);
        setAreaPrograma(p.area_programa);
        setSerieRem(p.serie_rem);
        setHojaExcel(p.hoja_excel);
        setCeldaNum(p.celda_numerador);
        setOrigenDenominador(p.origen_denominador);
        setCeldaDen(p.celda_denominador || '');
        setFormulaDen(p.formula_denominador || '');
        setIncluyeExtrasistema(p.incluye_extrasistema);
        setMetaAnual(p.meta_anual);
        setCorte4(p.metas_corte['4'] ?? 25);
        setCorte7(p.metas_corte['7'] ?? 50);
        setCorte10(p.metas_corte['10'] ?? 75);
        setCorte12(p.metas_corte['12'] ?? p.meta_anual);
        setMotivoCambio('');
    };

    const limpiarFormulario = () => {
        setModoEdicion(false);
        setIndicadorEditandoId(null);
        setCodigo('');
        setNombre('');
        setInstrumento('IAAPS');
        setAreaPrograma('Cardiovascular');
        setEsTransversal(false);
        setAnio(2026);
        setSerieRem('REM_P');
        setHojaExcel('P4');
        setCeldaNum('C31');
        setOrigenDenominador('CELDA_REM');
        setCeldaDen('C17');
        setFormulaDen('');
        setParametroPivCustom('');
        setIncluyeExtrasistema(true);
        setMetaAnual(80);
        setCorte4(25);
        setCorte7(50);
        setCorte10(75);
        setCorte12(80);
        setMotivoCambio('');
    };

    const cargarEnFormulario = (ind) => {
        setModoEdicion(true);
        setIndicadorEditandoId(ind.id || ind.id_indicador);
        setCodigo(ind.codigo);
        setNombre(ind.nombre);
        setInstrumento(ind.instrumento || 'IAAPS');
        setAreaPrograma(ind.area_programa);
        setEsTransversal(Boolean(ind.es_transversal));
        setAnio(ind.anio || 2026);
        setSerieRem(ind.serie_rem || 'REM_A');
        setHojaExcel(ind.hoja_excel);
        setCeldaNum(ind.celda_numerador || '');
        setOrigenDenominador(ind.origen_denominador || 'CELDA_REM');
        setCeldaDen(ind.celda_denominador || '');
        setFormulaDen(ind.formula_denominador || '');
        setParametroPivCustom(ind.filtro_piv?.parametro || '');
        setIncluyeExtrasistema(Boolean(ind.incluye_extrasistema));
        setMetaAnual(Number(ind.meta_anual ?? ind.meta_esperada_pct ?? 80));
        const cortes = ind.metas_corte || {};
        setCorte4(cortes['4'] ?? 25);
        setCorte7(cortes['7'] ?? 50);
        setCorte10(cortes['10'] ?? 75);
        setCorte12(cortes['12'] ?? Number(ind.meta_anual ?? 80));
        setMotivoCambio('');
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const guardarIndicador = async (e) => {
        e.preventDefault();
        const metasCortePayload = {
            '4': Number(corte4),
            '7': Number(corte7),
            '10': Number(corte10),
            '12': Number(corte12),
        };
        const filtroPivPayload =
            origenDenominador === 'PIV_MENSUAL' && parametroPivCustom.trim()
                ? { parametro: parametroPivCustom.trim().toUpperCase() }
                : null;

        const celdaDenominadorPayload =
            origenDenominador === 'CELDA_REM' ? celdaDen.trim().toUpperCase() : null;
        const formulaDenominadorPayload =
            origenDenominador === 'FORMULA' ? formulaDen.trim().toUpperCase() : null;

        try {
            if (modoEdicion && indicadorEditandoId) {
                if (motivoCambio.trim().length < 5) {
                    Swal.fire(
                        'Motivo Requerido',
                        'Para reemplazar las reglas de un indicador existente debes indicar el motivo normativo (mínimo 5 caracteres).',
                        'warning'
                    );
                    return;
                }
                const res = await api.put(`/api/rem/indicadores/${indicadorEditandoId}`, {
                    instrumento,
                    area_programa: areaPrograma,
                    es_transversal: esTransversal,
                    serie_rem: serieRem,
                    hoja_excel: hojaExcel.trim(),
                    celda_numerador: celdaNum.trim().toUpperCase(),
                    origen_denominador: origenDenominador,
                    celda_denominador: celdaDenominadorPayload,
                    formula_denominador: formulaDenominadorPayload,
                    filtro_piv: filtroPivPayload,
                    incluye_extrasistema: incluyeExtrasistema,
                    meta_anual: Number(metaAnual),
                    metas_corte: metasCortePayload,
                    motivo_cambio: motivoCambio.trim(),
                });
                Swal.fire('Parametrización Reemplazada', res.data.mensaje, 'success');
            } else {
                const res = await api.post('/api/rem/indicadores', {
                    codigo: codigo.trim().toUpperCase(),
                    nombre: nombre.trim(),
                    instrumento,
                    area_programa: areaPrograma,
                    es_transversal: esTransversal,
                    anio: Number(anio),
                    serie_rem: serieRem,
                    hoja_excel: hojaExcel.trim(),
                    celda_numerador: celdaNum.trim().toUpperCase(),
                    origen_denominador: origenDenominador,
                    celda_denominador: celdaDenominadorPayload,
                    formula_denominador: formulaDenominadorPayload,
                    filtro_piv: filtroPivPayload,
                    incluye_extrasistema: incluyeExtrasistema,
                    meta_anual: Number(metaAnual),
                    metas_corte: metasCortePayload,
                });
                Swal.fire('Configuración Guardada', res.data.mensaje, 'success');
            }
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
                    <span>1. Reglas de Metas, Cortes y Celdas REM</span>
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
                        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5 mb-6">
                            <div>
                                <span className="text-xs font-bold uppercase tracking-wider text-brand-600">
                                    {modoEdicion
                                        ? 'Modo Reemplazo Auditable (PUT /api/rem/indicadores)'
                                        : 'Nueva Regla Sanitaria (cfg_indicador_meta)'}
                                </span>
                                <h3 className="text-xl font-extrabold text-slate-800 mt-0.5">
                                    {modoEdicion
                                        ? `Reemplazando configuración: ${codigo}`
                                        : 'Configurar Indicador IAAPS o Meta Ley 19.813'}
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
                                        Plantillas MINSAL:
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
                            {/* Bloque A: Identificación e Instrumento */}
                            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                                <div className="md:col-span-3">
                                    <label className="block text-xs font-bold text-slate-700 mb-1">
                                        Código Único
                                    </label>
                                    <input
                                        type="text"
                                        value={codigo}
                                        onChange={(e) => setCodigo(e.target.value)}
                                        disabled={modoEdicion}
                                        placeholder="Ej: META_4A_DM2"
                                        className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm uppercase font-mono bg-white disabled:bg-slate-100"
                                        required
                                    />
                                </div>

                                <div className="md:col-span-5">
                                    <label className="block text-xs font-bold text-slate-700 mb-1">
                                        Nombre Oficial del Indicador
                                    </label>
                                    <input
                                        type="text"
                                        value={nombre}
                                        onChange={(e) => setNombre(e.target.value)}
                                        disabled={modoEdicion}
                                        placeholder="Ej: Compensación Diabetes Mellitus Tipo 2"
                                        className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm bg-white disabled:bg-slate-100"
                                        required
                                    />
                                </div>

                                <div className="md:col-span-2">
                                    <label className="block text-xs font-bold text-slate-700 mb-1">
                                        Instrumento
                                    </label>
                                    <select
                                        value={instrumento}
                                        onChange={(e) => setInstrumento(e.target.value)}
                                        className="w-full border border-slate-300 rounded-xl px-3 py-2.5 text-sm bg-white font-semibold"
                                    >
                                        <option value="IAAPS">IAAPS</option>
                                        <option value="META_19813">Meta Ley 19.813</option>
                                    </select>
                                </div>

                                <div className="md:col-span-2">
                                    <label className="block text-xs font-bold text-slate-700 mb-1">
                                        Programa
                                    </label>
                                    <select
                                        value={areaPrograma}
                                        onChange={(e) => setAreaPrograma(e.target.value)}
                                        className="w-full border border-slate-300 rounded-xl px-3 py-2.5 text-sm bg-white"
                                    >
                                        <option value="Cardiovascular">Cardiovascular</option>
                                        <option value="Infantil">Infantil</option>
                                        <option value="Mujer">Mujer</option>
                                        <option value="Adulto Mayor">Adulto Mayor</option>
                                        <option value="Odontológico">Odontológico</option>
                                        <option value="Respiratorio">Respiratorio</option>
                                        <option value="Salud Mental">Salud Mental</option>
                                        <option value="Transversal">Transversal</option>
                                    </select>
                                </div>
                            </div>

                            {/* Bloque B: Coordenadas Excel y Denominador */}
                            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 space-y-4">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <h4 className="text-sm font-bold text-slate-800 flex items-center space-x-2">
                                        <i className="fa-solid fa-table-cells text-brand-600"></i>
                                        <span>Extracción en Planilla REM y Origen de Denominador</span>
                                    </h4>
                                    <div className="flex items-center gap-2 text-xs">
                                        <span className="font-bold text-slate-600">Año Vigencia:</span>
                                        <input
                                            type="number"
                                            value={anio}
                                            onChange={(e) => setAnio(e.target.value)}
                                            disabled={modoEdicion}
                                            className="w-20 border border-slate-300 rounded-lg px-2 py-1 font-mono bg-white"
                                        />
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
                                    <div>
                                        <label className="block text-xs font-bold text-slate-700 mb-1">
                                            Serie REM
                                        </label>
                                        <select
                                            value={serieRem}
                                            onChange={(e) => setSerieRem(e.target.value)}
                                            className="w-full border border-slate-300 rounded-xl px-3 py-2.5 text-sm bg-white font-mono"
                                        >
                                            <option value="REM_P">REM_P (Población)</option>
                                            <option value="REM_A">REM_A (Atenciones)</option>
                                        </select>
                                    </div>

                                    <div>
                                        <label className="block text-xs font-bold text-slate-700 mb-1">
                                            Pestaña Excel
                                        </label>
                                        <input
                                            type="text"
                                            value={hojaExcel}
                                            onChange={(e) => setHojaExcel(e.target.value)}
                                            placeholder="Ej: P4, A03"
                                            className="w-full border border-slate-300 rounded-xl px-3 py-2.5 text-sm font-mono bg-white"
                                            required
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-xs font-bold text-slate-700 mb-1">
                                            Celda Numerador
                                        </label>
                                        <input
                                            type="text"
                                            value={celdaNum}
                                            onChange={(e) => setCeldaNum(e.target.value)}
                                            placeholder="Ej: C31"
                                            className="w-full border border-slate-300 rounded-xl px-3 py-2.5 text-sm uppercase font-mono bg-white"
                                            required
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-xs font-bold text-slate-700 mb-1">
                                            Origen Denominador
                                        </label>
                                        <select
                                            value={origenDenominador}
                                            onChange={(e) => setOrigenDenominador(e.target.value)}
                                            className="w-full border border-slate-300 rounded-xl px-3 py-2.5 text-sm bg-white font-semibold"
                                        >
                                            <option value="CELDA_REM">CELDA_REM (Planilla)</option>
                                            <option value="PIV_MENSUAL">PIV_MENSUAL (BD)</option>
                                            <option value="FORMULA">FORMULA (Suma celdas)</option>
                                        </select>
                                    </div>

                                    <div>
                                        <label className="block text-xs font-bold text-slate-700 mb-1">
                                            {origenDenominador === 'PIV_MENSUAL'
                                                ? 'Parámetro PIV (Opcional)'
                                                : origenDenominador === 'FORMULA'
                                                ? 'Fórmula Denominador'
                                                : 'Celda Denominador'}
                                        </label>
                                        {origenDenominador === 'PIV_MENSUAL' ? (
                                            <input
                                                type="text"
                                                value={parametroPivCustom}
                                                onChange={(e) => setParametroPivCustom(e.target.value)}
                                                placeholder={codigo || 'Usa código indicador'}
                                                className="w-full border border-slate-300 rounded-xl px-3 py-2.5 text-sm uppercase font-mono bg-white"
                                            />
                                        ) : origenDenominador === 'FORMULA' ? (
                                            <input
                                                type="text"
                                                value={formulaDen}
                                                onChange={(e) => setFormulaDen(e.target.value)}
                                                placeholder="Ej: C15+C16+C17"
                                                className="w-full border border-slate-300 rounded-xl px-3 py-2.5 text-sm uppercase font-mono bg-white"
                                                required
                                            />
                                        ) : (
                                            <input
                                                type="text"
                                                value={celdaDen}
                                                onChange={(e) => setCeldaDen(e.target.value)}
                                                placeholder="Ej: C17"
                                                className="w-full border border-slate-300 rounded-xl px-3 py-2.5 text-sm uppercase font-mono bg-white"
                                                required
                                            />
                                        )}
                                    </div>
                                </div>
                            </div>

                            {/* Bloque C: Meta Anual y Cortes Trimestrales IAAPS */}
                            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                                <div className="md:col-span-3">
                                    <label className="block text-xs font-bold text-slate-700 mb-1">
                                        Meta Anual Exigida (%)
                                    </label>
                                    <input
                                        type="number"
                                        step="0.1"
                                        min="0.1"
                                        max="100"
                                        value={metaAnual}
                                        onChange={(e) => setMetaAnual(e.target.value)}
                                        className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm font-extrabold text-brand-800 bg-white"
                                        required
                                    />
                                </div>

                                <div className="md:col-span-9 bg-brand-50/50 border border-brand-100 rounded-2xl p-4">
                                    <span className="block text-xs font-bold text-brand-900 mb-2">
                                        Metas de Corte IAAPS (%) — Evaluación Trimestral
                                    </span>
                                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                                        {[
                                            { label: 'Corte Abril (M4)', val: corte4, set: setCorte4 },
                                            { label: 'Corte Julio (M7)', val: corte7, set: setCorte7 },
                                            { label: 'Corte Octubre (M10)', val: corte10, set: setCorte10 },
                                            { label: 'Corte Diciembre (M12)', val: corte12, set: setCorte12 },
                                        ].map((c) => (
                                            <div key={c.label}>
                                                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                                    {c.label}
                                                </label>
                                                <input
                                                    type="number"
                                                    step="0.1"
                                                    min="0"
                                                    max="100"
                                                    value={c.val}
                                                    onChange={(e) => c.set(e.target.value)}
                                                    className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm font-mono bg-white"
                                                />
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>

                            {/* Opciones booleanas y Motivo de cambio si es edición */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
                                <div className="space-y-2.5 bg-slate-50 border border-slate-200 p-4 rounded-xl">
                                    <label className="flex items-center space-x-2.5 text-xs font-semibold text-slate-700 cursor-pointer">
                                        <input
                                            type="checkbox"
                                            checked={incluyeExtrasistema}
                                            onChange={(e) => setIncluyeExtrasistema(e.target.checked)}
                                            className="rounded text-brand-700 focus:ring-brand-500"
                                        />
                                        <span>Sumar atenciones Extrasistema al numerador (trn_extrasistema)</span>
                                    </label>
                                    <label className="flex items-center space-x-2.5 text-xs font-semibold text-slate-700 cursor-pointer">
                                        <input
                                            type="checkbox"
                                            checked={esTransversal}
                                            onChange={(e) => setEsTransversal(e.target.checked)}
                                            className="rounded text-brand-700 focus:ring-brand-500"
                                        />
                                        <span>Indicador Transversal (visible para todos los Jefes de Programa)</span>
                                    </label>
                                </div>

                                {modoEdicion && (
                                    <div>
                                        <label className="block text-xs font-bold text-amber-900 mb-1">
                                            Motivo del Reemplazo Normativo (Obligatorio para Auditoría):
                                        </label>
                                        <input
                                            type="text"
                                            value={motivoCambio}
                                            onChange={(e) => setMotivoCambio(e.target.value)}
                                            placeholder="Ej: Actualización orientación técnica MINSAL 2026"
                                            className="w-full border border-amber-300 rounded-xl px-3.5 py-2.5 text-sm bg-white"
                                            required
                                        />
                                    </div>
                                )}
                            </div>

                            <div className="flex justify-end pt-2">
                                <button
                                    type="submit"
                                    className="bg-brand-800 hover:bg-brand-900 text-white font-bold px-6 py-3 rounded-xl text-sm shadow-md transition-all flex items-center space-x-2"
                                >
                                    <i className="fa-solid fa-floppy-disk"></i>
                                    <span>
                                        {modoEdicion
                                            ? 'Reemplazar y Auditar Parametrización'
                                            : 'Guardar Regla de Indicador'}
                                    </span>
                                </button>
                            </div>
                        </form>
                    </div>

                    {/* Listado de Indicadores Activos */}
                    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
                        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
                            <h3 className="font-bold text-slate-800 text-base">
                                Indicadores Configurados ({indicadores.length})
                            </h3>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="min-w-full divide-y divide-slate-200 text-sm">
                                <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
                                    <tr>
                                        <th className="px-6 py-3.5 text-left font-bold">Indicador / Instrumento</th>
                                        <th className="px-6 py-3.5 text-left font-bold">Programa</th>
                                        <th className="px-6 py-3.5 text-left font-bold">Origen Datos</th>
                                        <th className="px-6 py-3.5 text-right font-bold">Meta Anual</th>
                                        <th className="px-6 py-3.5 text-center font-bold">Acción</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-200">
                                    {indicadores.map((ind) => (
                                        <tr key={ind.id || ind.id_indicador} className="hover:bg-brand-50/30 transition-colors">
                                            <td className="px-6 py-4">
                                                <div className="flex items-center gap-2">
                                                    <span className="font-mono text-xs font-bold text-brand-800 bg-brand-50 border border-brand-200 px-2 py-0.5 rounded">
                                                        {ind.codigo}
                                                    </span>
                                                    <span className="text-[11px] font-bold bg-slate-100 text-slate-700 px-2 py-0.5 rounded">
                                                        {ind.instrumento}
                                                    </span>
                                                </div>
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
                                                {ind.serie_rem} • Hoja: <strong>{ind.hoja_excel}</strong>
                                                <br />
                                                Num: <strong>{ind.formula_numerador || ind.celda_numerador}</strong> | Den:{' '}
                                                <strong>
                                                    {ind.origen_denominador === 'PIV_MENSUAL'
                                                        ? 'PIV Oficial'
                                                        : ind.origen_denominador === 'FORMULA'
                                                        ? ind.formula_denominador
                                                        : ind.celda_denominador}
                                                </strong>
                                            </td>
                                            <td className="px-6 py-4 text-right font-extrabold text-brand-800">
                                                {ind.meta_anual ?? ind.meta_esperada_pct}%
                                            </td>
                                            <td className="px-6 py-4 text-center">
                                                <button
                                                    type="button"
                                                    onClick={() => cargarEnFormulario(ind)}
                                                    className="bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 font-bold text-xs px-3.5 py-1.5 rounded-lg transition-colors"
                                                >
                                                    <i className="fa-solid fa-pen mr-1.5"></i>Reemplazar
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
                                El PIV es el padrón oficial validado por FONASA/MINSAL que actúa como denominador oficial cuando el indicador usa PIV_MENSUAL.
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
                                        placeholder="Ej: META_2_PAP"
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
                                    placeholder="Ej: 6212"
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