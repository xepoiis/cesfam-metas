import { useState, useEffect } from 'react';
import api from '../services/api';

const PLANTILLAS_BASE = [
    // ==================== SERIE P (POBLACIÓN EN CONTROL) ====================
    {
        id: 'dm2-comp-7',
        titulo: 'Diabetes Mellitus 2 (HbA1c <7%)',
        codigo: 'Meta 4a / IAAPS 14',
        serie: 'Serie P',
        categoria: 'Cardiovascular',
        hoja: 'P4',
        celdaPob: 'C17',
        celdaComp: 'C31',
        metaPct: 25,
        color: 'blue',
        nota: 'Ref. Junio 2026: Pob. DM2 = 2.253 (C17) | HbA1c <7% = 762 (C31). Para ≥80 años (<8%) usa C32 (201).'
    },
    {
        id: 'dm2-pie',
        titulo: 'Evaluación Pie Diabético Vigente',
        codigo: 'Meta 4b',
        serie: 'Serie P',
        categoria: 'Cardiovascular',
        hoja: 'P4',
        celdaPob: 'C17',
        celdaComp: 'C62',
        metaPct: 90,
        color: 'blue',
        nota: 'Ref. Junio 2026: Pob. DM2 = 2.253 (C17) | Riesgo bajo = 1.660 (C62). Total evaluados C62:C65 = 1.968.'
    },
    {
        id: 'hta-comp-140',
        titulo: 'Hipertensión Arterial (PA <140/90)',
        codigo: 'Meta 5 / IAAPS 15',
        serie: 'Serie P',
        categoria: 'Cardiovascular',
        hoja: 'P4',
        celdaPob: 'C16',
        celdaComp: 'C29',
        metaPct: 54,
        color: 'rose',
        nota: 'Ref. Junio 2026: Pob. HTA = 4.177 (C16) | PA <140/90 = 1.900 (C29). Para ≥80 años (<150/90) usa C30 (388).'
    },
    {
        id: 'asma-ctrl',
        titulo: 'Asma Bronquial Controlado',
        codigo: 'Meta 7',
        serie: 'Serie P',
        categoria: 'Respiratorio',
        hoja: 'P3',
        celdaPob: 'C15',
        celdaComp: 'C65',
        metaPct: 50,
        color: 'cyan',
        nota: 'Ref. Junio 2026: Leve = 874 (C15, total C15:C17 = 1.411) | Controlado = 891 (C65).'
    },
    {
        id: 'epoc-ctrl',
        titulo: 'EPOC Logra Control Adecuado',
        codigo: 'Meta 7',
        serie: 'Serie P',
        categoria: 'Respiratorio',
        hoja: 'P3',
        celdaPob: 'C18',
        celdaComp: 'C69',
        metaPct: 50,
        color: 'cyan',
        nota: 'Ref. Junio 2026: EPOC Tipo A = 106 (C18, total C18:C19 = 149) | Control adecuado = 131 (C69).'
    },
    {
        id: 'salud-mental',
        titulo: 'Salud Mental Bajo Control APS',
        codigo: 'IAAPS 9.1 / 9.2',
        serie: 'Serie P',
        categoria: 'Salud Mental',
        hoja: 'P6',
        celdaPob: 'C13',
        celdaComp: 'C24',
        metaPct: 24.4,
        color: 'purple',
        nota: 'Ref. Junio 2026: En control APS = 1.575 (C13) | Con diagnóstico trastorno mental = 1.575 (C24).'
    },
    {
        id: 'adolescente-ctrl',
        titulo: 'Control Integral Adolescentes (10-19a)',
        codigo: 'IAAPS 8',
        serie: 'Serie P',
        categoria: 'Adolescente',
        hoja: 'P9',
        celdaPob: 'C12',
        celdaComp: 'C23',
        metaPct: 22.1,
        color: 'indigo',
        nota: 'Ref. Junio 2026: Total adolescentes en control = 749 (C12) | Peso normal = 351 (C23).'
    },
    {
        id: 'mac-adolescente',
        titulo: 'Regulación Fertilidad Adolescentes (15-19a)',
        codigo: 'IAAPS 13',
        serie: 'Serie P',
        categoria: 'Mujer / SSR',
        hoja: 'P1',
        celdaPob: 'C25',
        celdaComp: 'E25',
        metaPct: 21.8,
        color: 'pink',
        nota: 'Ref. Junio 2026: Total MAC = 1.751 (C25) | Grupo 15 a 19 años = 339 (E25).'
    },
    {
        id: 'pap-vigente',
        titulo: 'Tamizaje PAP Vigente (25-64 años)',
        codigo: 'Meta 2',
        serie: 'Serie P',
        categoria: 'Mujer / SSR',
        hoja: 'P12',
        celdaPob: 'B24',
        celdaComp: 'B12',
        metaPct: 80,
        color: 'pink',
        nota: 'Ref. Junio 2026: Total PAP vigente = 6.212 (B24) | Tramo 25-64 años = B12:B19 (5.393).'
    },
    {
        id: 'mamografia',
        titulo: 'Mamografía Vigente (<2 años)',
        codigo: 'Programa Mujer',
        serie: 'Serie P',
        categoria: 'Mujer / SSR',
        hoja: 'P12',
        celdaPob: 'B49',
        celdaComp: 'B42',
        metaPct: 60,
        color: 'pink',
        nota: 'Ref. Junio 2026: Total mamografías vigentes = 1.999 (B49) | Tramo 50-69 años = B42:B45 (1.295).'
    },
    {
        id: 'infancia-eutrofia',
        titulo: 'Infancia Estado Nutricional Normal (<5a)',
        codigo: 'IAAPS 18 / Infantil',
        serie: 'Serie P',
        categoria: 'Infantil',
        hoja: 'P2',
        celdaPob: 'C12',
        celdaComp: 'C36',
        metaPct: 58.7,
        color: 'amber',
        nota: 'Ref. Junio 2026: Niños/as <5 años en control = 1.284 (C12) | Normal = 696 (C36).'
    },
    {
        id: 'adulto-mayor-efam',
        titulo: 'Adulto Mayor Evaluación Funcional (EFAM)',
        codigo: 'IAAPS 6.2',
        serie: 'Serie P',
        categoria: 'Adulto Mayor',
        hoja: 'P5',
        celdaPob: 'C21',
        celdaComp: 'C15',
        metaPct: 55,
        color: 'emerald',
        nota: 'Ref. Junio 2026: Total personas mayores en control = 2.434 (C21) | Subtotal EFAM = 1.915 (C15).'
    },

    // ==================== SERIE A (ATENCIONES Y TAMIZAJES) ====================
    {
        id: 'ingreso-precoz-emb',
        titulo: 'Ingreso Precoz Embarazo (<14 Semanas)',
        codigo: 'IAAPS 12',
        serie: 'Serie A',
        categoria: 'Mujer / SSR',
        hoja: 'A05',
        celdaPob: 'C11',
        celdaComp: 'C13',
        metaPct: 92.5,
        color: 'pink',
        nota: 'Ref. Junio 2026: Gestantes ingresadas = 23 (C11) | Antes de las 14 semanas = 23 (C13).'
    },
    {
        id: 'lme-6m',
        titulo: 'Lactancia Materna Exclusiva (LME 6° Mes)',
        codigo: 'Meta 6',
        serie: 'Serie A',
        categoria: 'Infantil',
        hoja: 'A03',
        celdaPob: 'H67',
        celdaComp: 'H61',
        metaPct: 64,
        color: 'amber',
        nota: 'Ref. Junio 2026: Controlados 6° mes = 20 (H67) | Con LME al 6° mes = 13 (H61).'
    },
    {
        id: 'dsm-recuperacion',
        titulo: 'Desarrollo Psicomotor (1ª Eval. Normal)',
        codigo: 'Meta 1 / IAAPS 7',
        serie: 'Serie A',
        categoria: 'Infantil',
        hoja: 'A03',
        celdaPob: 'C20',
        celdaComp: 'C21',
        metaPct: 90,
        color: 'amber',
        nota: 'Ref. Junio 2026: Aplicaciones test DSM = 49 (C20) | 1ª Eval. Normal = 42 (C21) | Reeval. Normal = C26 (2).'
    },
    {
        id: 'empa-mujeres',
        titulo: 'EMPA Mujeres (20 a 64 años)',
        codigo: 'IAAPS 6.1A',
        serie: 'Serie A',
        categoria: 'Preventivo',
        hoja: 'A02',
        celdaPob: 'D11',
        celdaComp: 'D22',
        metaPct: 25,
        color: 'emerald',
        nota: 'Ref. Junio 2026: Total EMP Mujeres = 278 (D11) | Estado nutricional normal = 89 (D22).'
    },
    {
        id: 'empa-hombres',
        titulo: 'EMPA Hombres (20 a 64 años)',
        codigo: 'IAAPS 6.1B',
        serie: 'Serie A',
        categoria: 'Preventivo',
        hoja: 'A02',
        celdaPob: 'C11',
        celdaComp: 'C22',
        metaPct: 22.7,
        color: 'emerald',
        nota: 'Ref. Junio 2026: Total EMP Hombres = 176 (C11) | Estado nutricional normal = 72 (C22).'
    },
    {
        id: 'cero-odontologico',
        titulo: 'Control Riesgo Odontológico CERO (Bajo Riesgo)',
        codigo: 'Meta 3a',
        serie: 'Serie A',
        categoria: 'Odontológico',
        hoja: 'A03',
        celdaPob: 'C208',
        celdaComp: 'C206',
        metaPct: 54,
        color: 'teal',
        nota: 'Ref. Junio 2026: Total pautas CERO = 232 (C208) | Bajo riesgo = 87 (C206).'
    },
    {
        id: 'libre-caries-6a',
        titulo: 'Niños/as 6 Años Libres de Caries (CEOD = 0)',
        codigo: 'Meta 3b',
        serie: 'Serie A',
        categoria: 'Odontológico',
        hoja: 'A09',
        celdaPob: 'S57',
        celdaComp: 'S51',
        metaPct: 27,
        color: 'teal',
        nota: 'Ref. Junio 2026: Evaluados 6 años (Mujeres S57=8, Hombres R57=4) | CEOD 0 = S51 (2) / R51 (3).'
    },
    {
        id: 'consultas-morbilidad',
        titulo: 'Consultas Médicas de Morbilidad',
        codigo: 'IAAPS 3',
        serie: 'Serie A',
        categoria: 'Atención Clínica',
        hoja: 'A04',
        celdaPob: 'B12',
        celdaComp: 'B25',
        metaPct: 98,
        color: 'slate',
        nota: 'Ref. Junio 2026: Total consultas médicas = 2.022 (B12) | Cardiovascular = 180 (B25).'
    },
    {
        id: 'vdi-integrales',
        titulo: 'Visitas Domiciliarias Integrales (VDI)',
        codigo: 'IAAPS 5',
        serie: 'Serie A',
        categoria: 'Territorial / VDI',
        hoja: 'A26',
        celdaPob: 'C41',
        celdaComp: 'C30',
        metaPct: 23,
        color: 'slate',
        nota: 'Ref. Junio 2026: VDI Salud Mental = 57 (C30) | Adulto Mayor riesgo = 34 (C22) | Dep. Severa = 7 (C41).'
    }
];

const COLOR_STYLES = {
    blue: 'bg-blue-50 hover:bg-blue-100 text-blue-800 border-blue-200 ring-blue-500',
    rose: 'bg-rose-50 hover:bg-rose-100 text-rose-800 border-rose-200 ring-rose-500',
    cyan: 'bg-cyan-50 hover:bg-cyan-100 text-cyan-800 border-cyan-200 ring-cyan-500',
    purple: 'bg-purple-50 hover:bg-purple-100 text-purple-800 border-purple-200 ring-purple-500',
    indigo: 'bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border-indigo-200 ring-indigo-500',
    pink: 'bg-pink-50 hover:bg-pink-100 text-pink-800 border-pink-200 ring-pink-500',
    amber: 'bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-200 ring-amber-500',
    emerald: 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200 ring-emerald-500',
    teal: 'bg-teal-50 hover:bg-teal-100 text-teal-800 border-teal-200 ring-teal-500',
    slate: 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-300 ring-slate-500',
};

const STORAGE_KEY = 'cesfam_plantillas_rem_v1';

export default function CargaREM() {
    const [plantillas, setPlantillas] = useState(() => {
        const guardadas = localStorage.getItem(STORAGE_KEY);
        return guardadas ? JSON.parse(guardadas) : PLANTILLAS_BASE;
    });

    const [plantillaActivaId, setPlantillaActivaId] = useState('dm2-comp-7');
    const [filtroSerie, setFiltroSerie] = useState('TODAS');
    const [busqueda, setBusqueda] = useState('');

    // Campos editables a gusto en tiempo real
    const [nombreIndicador, setNombreIndicador] = useState('Diabetes Mellitus 2 (HbA1c <7%)');
    const [hoja, setHoja] = useState('P4');
    const [celdaPob, setCeldaPob] = useState('C17');
    const [celdaComp, setCeldaComp] = useState('C31');
    const [metaPct, setMetaPct] = useState(25);
    const [notaActiva, setNotaActiva] = useState(PLANTILLAS_BASE[0].nota);

    const [archivo, setArchivo] = useState(null);
    const [resultado, setResultado] = useState(null);
    const [cargando, setCargando] = useState(false);
    const [error, setError] = useState('');
    const [mensajePlantilla, setMensajePlantilla] = useState('');

    useEffect(() => {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(plantillas));
    }, [plantillas]);

    // Al presionar cualquier plantilla rápida: carga al tiro en los inputs editables
    const seleccionarPlantilla = (tpl) => {
        setPlantillaActivaId(tpl.id);
        setNombreIndicador(tpl.titulo);
        setHoja(tpl.hoja);
        setCeldaPob(tpl.celdaPob);
        setCeldaComp(tpl.celdaComp);
        setMetaPct(tpl.metaPct ?? 50);
        setNotaActiva(tpl.nota || '');
        setError('');
        setMensajePlantilla('');
    };

    // Guardar modificaciones hechas a gusto sobre la plantilla actual
    const guardarCambiosPlantilla = () => {
        if (!plantillaActivaId) return;
        setPlantillas((prev) =>
            prev.map((p) =>
                p.id === plantillaActivaId
                    ? {
                          ...p,
                          titulo: nombreIndicador.trim() || p.titulo,
                          hoja: hoja.trim(),
                          celdaPob: celdaPob.trim().toUpperCase(),
                          celdaComp: celdaComp.trim().toUpperCase(),
                          metaPct: Number(metaPct) || 0,
                      }
                    : p
            )
        );
        setMensajePlantilla('Cambios guardados en la plantilla rápida.');
        setTimeout(() => setMensajePlantilla(''), 3000);
    };

    // Crear un nuevo botón rápido desde los valores editados actualmente
    const crearNuevaPlantillaRapida = () => {
        const nuevoId = `custom-${Date.now()}`;
        const nueva = {
            id: nuevoId,
            titulo: nombreIndicador.trim() || `Custom (${hoja.trim()})`,
            codigo: 'Personalizada',
            serie: hoja.trim().toUpperCase().startsWith('P') ? 'Serie P' : 'Serie A',
            categoria: 'Personalizada',
            hoja: hoja.trim(),
            celdaPob: celdaPob.trim().toUpperCase(),
            celdaComp: celdaComp.trim().toUpperCase(),
            metaPct: Number(metaPct) || 0,
            color: 'indigo',
            nota: `Plantilla personalizada: Hoja ${hoja.trim()} | Pob: ${celdaPob.toUpperCase()} | Logro: ${celdaComp.toUpperCase()}`,
        };
        setPlantillas((prev) => [nueva, ...prev]);
        setPlantillaActivaId(nuevoId);
        setMensajePlantilla('Nueva plantilla rápida agregada al panel.');
        setTimeout(() => setMensajePlantilla(''), 3000);
    };

    const restaurarPlantillasOriginales = () => {
        localStorage.removeItem(STORAGE_KEY);
        setPlantillas(PLANTILLAS_BASE);
        seleccionarPlantilla(PLANTILLAS_BASE[0]);
        setMensajePlantilla('Plantillas restauradas a los valores oficiales MINSAL 2026.');
        setTimeout(() => setMensajePlantilla(''), 3000);
    };

    const plantillasFiltradas = plantillas.filter((tpl) => {
        const coincideSerie =
            filtroSerie === 'TODAS' ||
            (filtroSerie === 'SERIE_P' && tpl.serie === 'Serie P') ||
            (filtroSerie === 'SERIE_A' && tpl.serie === 'Serie A') ||
            (filtroSerie === 'METAS' && tpl.codigo.toLowerCase().includes('meta')) ||
            (filtroSerie === 'IAAPS' && tpl.codigo.toLowerCase().includes('iaaps'));

        const q = busqueda.toLowerCase().trim();
        const coincideTexto =
            !q ||
            tpl.titulo.toLowerCase().includes(q) ||
            tpl.hoja.toLowerCase().includes(q) ||
            tpl.codigo.toLowerCase().includes(q) ||
            tpl.categoria.toLowerCase().includes(q);

        return coincideSerie && coincideTexto;
    });

    const manejarSubida = async (e) => {
        e.preventDefault();
        if (!archivo) {
            setError('Selecciona un archivo Excel REM (.xlsx o .xlsm) antes de procesar.');
            return;
        }

        const formData = new FormData();
        formData.append('archivo', archivo);
        formData.append('hoja', hoja.trim());
        formData.append('celda_pob', celdaPob.trim().toUpperCase());
        formData.append('celda_comp', celdaComp.trim().toUpperCase());
        formData.append('indicador', nombreIndicador.trim());
        formData.append('meta_objetivo', String(metaPct));

        setCargando(true);
        setError('');

        try {
            const response = await api.post('/api/rem/carga', formData, {
                headers: { 'Content-Type': 'multipart/form-data' },
            });
            setResultado(response.data);
        } catch (err) {
            setError(
                err.response?.data?.detail ||
                    'Error al procesar el archivo. Verifica que el nombre de la hoja y las celdas existan en el libro.'
            );
        } finally {
            setCargando(false);
        }
    };

    return (
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 max-w-6xl mx-auto">
            {/* Encabezado */}
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-2 pb-4 border-b border-slate-200">
                <div>
                    <h3 className="text-xl font-bold text-slate-800">
                        <i className="fa-solid fa-file-excel text-emerald-600 mr-2"></i>
                        Parametrización y Carga REM
                    </h3>
                    <p className="text-sm text-slate-500 mt-1">
                        Presiona una plantilla rápida para auto-rellenar hoja y celdas, y modifícalas a gusto antes de ejecutar el cálculo IAAPS.
                    </p>
                </div>

                <button
                    type="button"
                    onClick={restaurarPlantillasOriginales}
                    className="self-start md:self-auto text-xs text-slate-500 hover:text-slate-800 bg-slate-100 hover:bg-slate-200 px-3 py-1.5 rounded-lg font-semibold transition-colors"
                    title="Volver a las celdas originales de Serie A y Serie P"
                >
                    <i className="fa-solid fa-rotate-left mr-1"></i> Restaurar base MINSAL
                </button>
            </div>

            {/* Filtros y Buscador de Plantillas Rápidas */}
            <div className="mt-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                        Plantillas Rápidas ({plantillasFiltradas.length} disponibles — presionar para auto-rellenar):
                    </span>

                    <div className="flex flex-wrap items-center gap-1.5">
                        {[
                            { id: 'TODAS', label: 'Todas' },
                            { id: 'SERIE_P', label: 'Serie P (Población)' },
                            { id: 'SERIE_A', label: 'Serie A (Atenciones)' },
                            { id: 'METAS', label: 'Metas Sanitarias' },
                            { id: 'IAAPS', label: 'IAAPS' },
                        ].map((tab) => (
                            <button
                                key={tab.id}
                                type="button"
                                onClick={() => setFiltroSerie(tab.id)}
                                className={`px-2.5 py-1 rounded-md text-xs font-bold transition-colors ${
                                    filtroSerie === tab.id
                                        ? 'bg-slate-800 text-white'
                                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                }`}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>
                </div>

                {/* Buscador instantáneo */}
                <div className="relative mb-3">
                    <i className="fa-solid fa-magnifying-glass absolute left-3 top-2.5 text-slate-400 text-xs"></i>
                    <input
                        type="text"
                        value={busqueda}
                        onChange={(e) => setBusqueda(e.target.value)}
                        placeholder="Filtrar plantilla por nombre, hoja (ej: P4, A03, P12) o meta..."
                        className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500"
                    />
                </div>

                {/* Grilla de Botones Rápidos (clic directo) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-64 overflow-y-auto pr-1">
                    {plantillasFiltradas.map((tpl) => {
                        const activa = tpl.id === plantillaActivaId;
                        const colorCls = COLOR_STYLES[tpl.color] || COLOR_STYLES.blue;
                        return (
                            <button
                                key={tpl.id}
                                type="button"
                                onClick={() => seleccionarPlantilla(tpl)}
                                className={`text-left px-3 py-2 rounded-lg border text-xs transition-all flex flex-col justify-between ${colorCls} ${
                                    activa ? 'ring-2 shadow-sm font-bold' : 'font-semibold opacity-95'
                                }`}
                            >
                                <div className="flex items-center justify-between gap-1">
                                    <span className="truncate">{tpl.titulo}</span>
                                    <span className="shrink-0 px-1.5 py-0.5 rounded bg-white/80 text-[10px] font-extrabold">
                                        {tpl.hoja}
                                    </span>
                                </div>
                                <div className="flex items-center justify-between mt-1 text-[11px] opacity-80 font-mono">
                                    <span>{tpl.codigo}</span>
                                    <span>
                                        Pob: {tpl.celdaPob} | Logro: {tpl.celdaComp}
                                    </span>
                                </div>
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* Nota de referencia de la plantilla presionada */}
            {notaActiva && (
                <div className="mt-3 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-600 flex items-center justify-between gap-2">
                    <span>
                        <i className="fa-solid fa-circle-info text-blue-600 mr-1.5"></i>
                        {notaActiva}
                    </span>
                </div>
            )}

            {/* Formulario editable a gusto */}
            <form onSubmit={manejarSubida} className="mt-5 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-5 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
                    <div className="md:col-span-2">
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                            Nombre del Indicador / Meta (editable):
                        </label>
                        <input
                            type="text"
                            value={nombreIndicador}
                            onChange={(e) => setNombreIndicador(e.target.value)}
                            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                            required
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                            Hoja Excel (ej: P4, A03):
                        </label>
                        <input
                            type="text"
                            value={hoja}
                            onChange={(e) => setHoja(e.target.value)}
                            maxLength={10}
                            className="w-full px-3 py-2 text-sm font-mono uppercase bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                            required
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                            Celda Población (Total):
                        </label>
                        <input
                            type="text"
                            value={celdaPob}
                            onChange={(e) => setCeldaPob(e.target.value)}
                            maxLength={6}
                            className="w-full px-3 py-2 text-sm font-mono uppercase bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                            required
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                            Celda Logro (Compensados):
                        </label>
                        <input
                            type="text"
                            value={celdaComp}
                            onChange={(e) => setCeldaComp(e.target.value)}
                            maxLength={6}
                            className="w-full px-3 py-2 text-sm font-mono uppercase bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                            required
                        />
                    </div>
                </div>

                {/* Barra de acciones para modificar/guardar la plantilla editada */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2">
                        <label className="font-bold text-slate-600">Meta esperada (%):</label>
                        <input
                            type="number"
                            step="0.1"
                            min="0"
                            max="100"
                            value={metaPct}
                            onChange={(e) => setMetaPct(e.target.value)}
                            className="w-20 px-2 py-1 border border-slate-300 rounded-md font-mono"
                        />
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <button
                            type="button"
                            onClick={guardarCambiosPlantilla}
                            className="px-3 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 font-bold transition-colors"
                        >
                            <i className="fa-solid fa-floppy-disk mr-1"></i> Actualizar esta plantilla
                        </button>
                        <button
                            type="button"
                            onClick={crearNuevaPlantillaRapida}
                            className="px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 font-bold transition-colors"
                        >
                            <i className="fa-solid fa-plus mr-1"></i> Guardar como nueva rápida
                        </button>
                    </div>
                </div>

                {mensajePlantilla && (
                    <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
                        <i className="fa-solid fa-check mr-1.5"></i>
                        {mensajePlantilla}
                    </div>
                )}

                {/* Selector de archivo .xlsm / .xlsx */}
                <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                        Archivo REM (.xlsx / .xlsm):
                    </label>
                    <input
                        type="file"
                        accept=".xlsx, .xlsm"
                        onChange={(e) => setArchivo(e.target.files[0])}
                        className="block w-full text-sm text-slate-600 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 border border-slate-300 rounded-lg p-1.5 bg-white"
                    />
                </div>

                <button
                    type="submit"
                    disabled={cargando}
                    className="w-full py-3 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm shadow-sm transition-colors disabled:opacity-60"
                >
                    {cargando ? (
                        <span>
                            <i className="fa-solid fa-spinner fa-spin mr-2"></i> Procesando Motor IAAPS...
                        </span>
                    ) : (
                        <span>
                            <i className="fa-solid fa-play mr-2"></i> Subir y Procesar Motor IAAPS ({hoja}: {celdaComp} / {celdaPob})
                        </span>
                    )}
                </button>
            </form>

            {error && (
                <div className="mt-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm font-semibold">
                    <i className="fa-solid fa-triangle-exclamation mr-1.5"></i>
                    {error}
                </div>
            )}

            {resultado && (
                <div className="mt-5 p-4 rounded-xl bg-emerald-50 border border-emerald-200">
                    <div className="flex items-center justify-between">
                        <h4 className="text-emerald-900 font-bold text-base">
                            <i className="fa-solid fa-circle-check mr-1.5"></i>
                            {resultado.mensaje} — {nombreIndicador}
                        </h4>
                        <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-white text-emerald-800 border border-emerald-200">
                            Hoja {hoja} ({celdaComp} / {celdaPob})
                        </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-3 text-sm">
                        <div className="bg-white p-3 rounded-lg border border-emerald-100">
                            <span className="text-xs text-slate-500 block">Población Total ({celdaPob})</span>
                            <strong className="text-lg text-slate-800">{resultado.data.poblacion_diabetica}</strong>
                        </div>
                        <div className="bg-white p-3 rounded-lg border border-emerald-100">
                            <span className="text-xs text-slate-500 block">Logro Alcanzado ({celdaComp})</span>
                            <strong className="text-lg text-slate-800">{resultado.data.pacientes_compensados}</strong>
                        </div>
                        <div className="bg-white p-3 rounded-lg border border-emerald-100">
                            <span className="text-xs text-slate-500 block">Cumplimiento vs Meta ({metaPct}%)</span>
                            <strong className="text-lg text-emerald-700">{resultado.data.cumplimiento_porcentual}%</strong>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}