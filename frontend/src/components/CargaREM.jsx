import { useState, useEffect } from 'react';
import api from '../services/api';
import Swal from 'sweetalert2';

const MESES = [
    'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
    'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];

const PLANTILLAS_BASE = [
    // ==================== SERIE P (POBLACIÓN EN CONTROL) ====================
    {
        id: 'dm2-comp-7',
        codigo_indicador: 'META_4A_DM2',
        titulo: 'Diabetes Mellitus 2 (HbA1c <7%)',
        codigo: 'Meta 4a / IAAPS 14',
        instrumento: 'META_19813',
        serie: 'Serie P',
        categoria: 'Cardiovascular',
        hoja: 'P4',
        celdaPob: 'C17',
        celdaComp: 'C31',
        metaPct: 25,
        usarPiv: false,
        color: 'blue',
        nota: 'Ref. Junio 2026: Pob. DM2 = 2.253 (C17) | HbA1c <7% = 762 (C31). Para ≥80 años (<8%) usa C32 (201).',
    },
    {
        id: 'dm2-pie',
        codigo_indicador: 'META_4B_PIE',
        titulo: 'Evaluación Pie Diabético Vigente',
        codigo: 'Meta 4b',
        instrumento: 'META_19813',
        serie: 'Serie P',
        categoria: 'Cardiovascular',
        hoja: 'P4',
        celdaPob: 'C17',
        celdaComp: 'C62',
        metaPct: 90,
        usarPiv: false,
        color: 'blue',
        nota: 'Ref. Junio 2026: Pob. DM2 = 2.253 (C17) | Riesgo bajo = 1.660 (C62). Total evaluados C62:C65 = 1.968.',
    },
    {
        id: 'hta-comp-140',
        codigo_indicador: 'META_5_HTA',
        titulo: 'Hipertensión Arterial (PA <140/90)',
        codigo: 'Meta 5 / IAAPS 15',
        instrumento: 'META_19813',
        serie: 'Serie P',
        categoria: 'Cardiovascular',
        hoja: 'P4',
        celdaPob: 'C16',
        celdaComp: 'C29',
        metaPct: 54,
        usarPiv: false,
        color: 'rose',
        nota: 'Ref. Junio 2026: Pob. HTA = 4.177 (C16) | PA <140/90 = 1.900 (C29). Para ≥80 años (<150/90) usa C30 (388).',
    },
    {
        id: 'asma-ctrl',
        codigo_indicador: 'META_7A_ASMA',
        titulo: 'Asma Bronquial Controlado',
        codigo: 'Meta 7',
        instrumento: 'META_19813',
        serie: 'Serie P',
        categoria: 'Respiratorio',
        hoja: 'P3',
        celdaPob: 'C15',
        celdaComp: 'C65',
        metaPct: 50,
        usarPiv: false,
        color: 'cyan',
        nota: 'Ref. Junio 2026: Leve = 874 (C15, total C15:C17 = 1.411) | Controlado = 891 (C65).',
    },
    {
        id: 'epoc-ctrl',
        codigo_indicador: 'META_7B_EPOC',
        titulo: 'EPOC Logra Control Adecuado',
        codigo: 'Meta 7',
        instrumento: 'META_19813',
        serie: 'Serie P',
        categoria: 'Respiratorio',
        hoja: 'P3',
        celdaPob: 'C18',
        celdaComp: 'C69',
        metaPct: 50,
        usarPiv: false,
        color: 'cyan',
        nota: 'Ref. Junio 2026: EPOC Tipo A = 106 (C18, total C18:C19 = 149) | Control adecuado = 131 (C69).',
    },
    {
        id: 'salud-mental',
        codigo_indicador: 'IAAPS_9_SM',
        titulo: 'Salud Mental Bajo Control APS',
        codigo: 'IAAPS 9.1 / 9.2',
        instrumento: 'IAAPS',
        serie: 'Serie P',
        categoria: 'Salud Mental',
        hoja: 'P6',
        celdaPob: 'C13',
        celdaComp: 'C24',
        metaPct: 24.4,
        usarPiv: false,
        color: 'purple',
        nota: 'Ref. Junio 2026: En control APS = 1.575 (C13) | Con diagnóstico trastorno mental = 1.575 (C24).',
    },
    {
        id: 'adolescente-ctrl',
        codigo_indicador: 'IAAPS_8_ADOL',
        titulo: 'Control Integral Adolescentes (10-19a)',
        codigo: 'IAAPS 8',
        instrumento: 'IAAPS',
        serie: 'Serie P',
        categoria: 'Adolescente',
        hoja: 'P9',
        celdaPob: 'C12',
        celdaComp: 'C23',
        metaPct: 22.1,
        usarPiv: false,
        color: 'indigo',
        nota: 'Ref. Junio 2026: Total adolescentes en control = 749 (C12) | Peso normal = 351 (C23).',
    },
    {
        id: 'mac-adolescente',
        codigo_indicador: 'IAAPS_13_MAC',
        titulo: 'Regulación Fertilidad Adolescentes (15-19a)',
        codigo: 'IAAPS 13',
        instrumento: 'IAAPS',
        serie: 'Serie P',
        categoria: 'Mujer / SSR',
        hoja: 'P1',
        celdaPob: 'C25',
        celdaComp: 'E25',
        metaPct: 21.8,
        usarPiv: false,
        color: 'pink',
        nota: 'Ref. Junio 2026: Total MAC = 1.751 (C25) | Grupo 15 a 19 años = 339 (E25).',
    },
    {
        id: 'pap-vigente',
        codigo_indicador: 'META_2_PAP',
        titulo: 'Tamizaje PAP Vigente (25-64 años)',
        codigo: 'Meta 2',
        instrumento: 'META_19813',
        serie: 'Serie P',
        categoria: 'Mujer / SSR',
        hoja: 'P12',
        celdaPob: 'B24',
        celdaComp: 'B12',
        metaPct: 80,
        usarPiv: false,
        color: 'pink',
        nota: 'Ref. Junio 2026: Total PAP vigente = 6.212 (B24) | Tramo 25-64 años = B12:B19 (5.393).',
    },
    {
        id: 'mamografia',
        codigo_indicador: 'PROG_MUJER_MAMO',
        titulo: 'Mamografía Vigente (<2 años)',
        codigo: 'Programa Mujer',
        instrumento: 'IAAPS',
        serie: 'Serie P',
        categoria: 'Mujer / SSR',
        hoja: 'P12',
        celdaPob: 'B49',
        celdaComp: 'B42',
        metaPct: 60,
        usarPiv: false,
        color: 'pink',
        nota: 'Ref. Junio 2026: Total mamografías vigentes = 1.999 (B49) | Tramo 50-69 años = B42:B45 (1.295).',
    },
    {
        id: 'infancia-eutrofia',
        codigo_indicador: 'IAAPS_18_INF',
        titulo: 'Infancia Estado Nutricional Normal (<5a)',
        codigo: 'IAAPS 18 / Infantil',
        instrumento: 'IAAPS',
        serie: 'Serie P',
        categoria: 'Infantil',
        hoja: 'P2',
        celdaPob: 'C12',
        celdaComp: 'C36',
        metaPct: 58.7,
        usarPiv: false,
        color: 'amber',
        nota: 'Ref. Junio 2026: Niños/as <5 años en control = 1.284 (C12) | Normal = 696 (C36).',
    },
    {
        id: 'adulto-mayor-efam',
        codigo_indicador: 'IAAPS_6_2_EFAM',
        titulo: 'Adulto Mayor Evaluación Funcional (EFAM)',
        codigo: 'IAAPS 6.2',
        instrumento: 'IAAPS',
        serie: 'Serie P',
        categoria: 'Adulto Mayor',
        hoja: 'P5',
        celdaPob: 'C21',
        celdaComp: 'C15',
        metaPct: 55,
        usarPiv: false,
        color: 'emerald',
        nota: 'Ref. Junio 2026: Total personas mayores en control = 2.434 (C21) | Subtotal EFAM = 1.915 (C15).',
    },

    // ==================== SERIE A (ATENCIONES Y TAMIZAJES) ====================
    {
        id: 'ingreso-precoz-emb',
        codigo_indicador: 'IAAPS_12_EMB',
        titulo: 'Ingreso Precoz Embarazo (<14 Semanas)',
        codigo: 'IAAPS 12',
        instrumento: 'IAAPS',
        serie: 'Serie A',
        categoria: 'Mujer / SSR',
        hoja: 'A05',
        celdaPob: 'C11',
        celdaComp: 'C13',
        metaPct: 92.5,
        usarPiv: false,
        color: 'pink',
        nota: 'Ref. Junio 2026: Gestantes ingresadas = 23 (C11) | Antes de las 14 semanas = 23 (C13).',
    },
    {
        id: 'lme-6m',
        codigo_indicador: 'META_6_LME',
        titulo: 'Lactancia Materna Exclusiva (LME 6° Mes)',
        codigo: 'Meta 6',
        instrumento: 'META_19813',
        serie: 'Serie A',
        categoria: 'Infantil',
        hoja: 'A03',
        celdaPob: 'H67',
        celdaComp: 'H61',
        metaPct: 64,
        usarPiv: false,
        color: 'amber',
        nota: 'Ref. Junio 2026: Controlados 6° mes = 20 (H67) | Con LME al 6° mes = 13 (H61).',
    },
    {
        id: 'dsm-recuperacion',
        codigo_indicador: 'META_1_DSM',
        titulo: 'Desarrollo Psicomotor (1ª Eval. Normal)',
        codigo: 'Meta 1 / IAAPS 7',
        instrumento: 'META_19813',
        serie: 'Serie A',
        categoria: 'Infantil',
        hoja: 'A03',
        celdaPob: 'C20',
        celdaComp: 'C21',
        metaPct: 90,
        usarPiv: false,
        color: 'amber',
        nota: 'Ref. Junio 2026: Aplicaciones test DSM = 49 (C20) | 1ª Eval. Normal = 42 (C21) | Reeval. Normal = C26 (2).',
    },
    {
        id: 'empa-mujeres',
        codigo_indicador: 'IAAPS_6_1A_EMPA_M',
        titulo: 'EMPA Mujeres (20 a 64 años)',
        codigo: 'IAAPS 6.1A',
        instrumento: 'IAAPS',
        serie: 'Serie A',
        categoria: 'Preventivo',
        hoja: 'A02',
        celdaPob: 'D11',
        celdaComp: 'D22',
        metaPct: 25,
        usarPiv: false,
        color: 'emerald',
        nota: 'Ref. Junio 2026: Total EMP Mujeres = 278 (D11) | Estado nutricional normal = 89 (D22).',
    },
    {
        id: 'empa-hombres',
        codigo_indicador: 'IAAPS_6_1B_EMPA_H',
        titulo: 'EMPA Hombres (20 a 64 años)',
        codigo: 'IAAPS 6.1B',
        instrumento: 'IAAPS',
        serie: 'Serie A',
        categoria: 'Preventivo',
        hoja: 'A02',
        celdaPob: 'C11',
        celdaComp: 'C22',
        metaPct: 22.7,
        usarPiv: false,
        color: 'emerald',
        nota: 'Ref. Junio 2026: Total EMP Hombres = 176 (C11) | Estado nutricional normal = 72 (C22).',
    },
    {
        id: 'cero-odontologico',
        codigo_indicador: 'META_3A_CERO',
        titulo: 'Control Riesgo Odontológico CERO (Bajo Riesgo)',
        codigo: 'Meta 3a',
        instrumento: 'META_19813',
        serie: 'Serie A',
        categoria: 'Odontológico',
        hoja: 'A03',
        celdaPob: 'C208',
        celdaComp: 'C206',
        metaPct: 54,
        usarPiv: false,
        color: 'teal',
        nota: 'Ref. Junio 2026: Total pautas CERO = 232 (C208) | Bajo riesgo = 87 (C206).',
    },
    {
        id: 'libre-caries-6a',
        codigo_indicador: 'META_3B_CEOD6',
        titulo: 'Niños/as 6 Años Libres de Caries (CEOD = 0)',
        codigo: 'Meta 3b',
        instrumento: 'META_19813',
        serie: 'Serie A',
        categoria: 'Odontológico',
        hoja: 'A09',
        celdaPob: 'S57',
        celdaComp: 'S51',
        metaPct: 27,
        usarPiv: false,
        color: 'teal',
        nota: 'Ref. Junio 2026: Evaluados 6 años (Mujeres S57=8, Hombres R57=4) | CEOD 0 = S51 (2) / R51 (3).',
    },
    {
        id: 'consultas-morbilidad',
        codigo_indicador: 'IAAPS_3_MORB',
        titulo: 'Consultas Médicas de Morbilidad',
        codigo: 'IAAPS 3',
        instrumento: 'IAAPS',
        serie: 'Serie A',
        categoria: 'Atención Clínica',
        hoja: 'A04',
        celdaPob: 'B12',
        celdaComp: 'B25',
        metaPct: 98,
        usarPiv: false,
        color: 'slate',
        nota: 'Ref. Junio 2026: Total consultas médicas = 2.022 (B12) | Cardiovascular = 180 (B25).',
    },
    {
        id: 'vdi-integrales',
        codigo_indicador: 'IAAPS_5_VDI',
        titulo: 'Visitas Domiciliarias Integrales (VDI)',
        codigo: 'IAAPS 5',
        instrumento: 'IAAPS',
        serie: 'Serie A',
        categoria: 'Territorial / VDI',
        hoja: 'A26',
        celdaPob: 'C41',
        celdaComp: 'C30',
        metaPct: 23,
        usarPiv: false,
        color: 'slate',
        nota: 'Ref. Junio 2026: VDI Salud Mental = 57 (C30) | Adulto Mayor riesgo = 34 (C22) | Dep. Severa = 7 (C41).',
    },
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

const BADGE_ESTADO = {
    CUMPLIDA: 'bg-emerald-100 text-emerald-800 border-emerald-300',
    EN_RIESGO: 'bg-amber-100 text-amber-800 border-amber-300',
    RIESGO_RELIQUIDACION: 'bg-rose-100 text-rose-800 border-rose-300',
    NO_CUMPLIDA: 'bg-red-100 text-red-800 border-red-300',
};

const STORAGE_KEY = 'cesfam_plantillas_rem_v2';

export default function CargaREM() {
    const [plantillas, setPlantillas] = useState(() => {
        const guardadas = localStorage.getItem(STORAGE_KEY);
        return guardadas ? JSON.parse(guardadas) : PLANTILLAS_BASE;
    });

    const [plantillaActivaId, setPlantillaActivaId] = useState('dm2-comp-7');
    const [filtroSerie, setFiltroSerie] = useState('TODAS');
    const [busqueda, setBusqueda] = useState('');

    // Período y código institucional requerido por backend (/api/rem/carga)
    const [mes, setMes] = useState('Junio');
    const [anio, setAnio] = useState(2026);
    const [codigoIndicador, setCodigoIndicador] = useState('META_4A_DM2');

    // Coordenadas y parámetros editables
    const [nombreIndicador, setNombreIndicador] = useState('Diabetes Mellitus 2 (HbA1c <7%)');
    const [hoja, setHoja] = useState('P4');
    const [celdaPob, setCeldaPob] = useState('C17');
    const [celdaComp, setCeldaComp] = useState('C31');
    const [metaPct, setMetaPct] = useState(25);
    const [usarPivOficial, setUsarPivOficial] = useState(false);
    const [notaActiva, setNotaActiva] = useState(PLANTILLAS_BASE[0].nota);

    const [archivo, setArchivo] = useState(null);
    const [resultado, setResultado] = useState(null);
    const [versionCargada, setVersionCargada] = useState(1);
    const [cumplimientoAnterior, setCumplimientoAnterior] = useState(null);
    const [cargando, setCargando] = useState(false);
    const [error, setError] = useState('');
    const [mensajePlantilla, setMensajePlantilla] = useState('');

    // Sincronizar indicadores guardados en PostgreSQL (cfg_indicador_meta)
    useEffect(() => {
        api.get('/api/rem/indicadores')
            .then((res) => {
                const desdeBd = res.data || [];
                if (desdeBd.length === 0) return;

                setPlantillas((prev) => {
                    const mapa = new Map(prev.map((item) => [item.codigo_indicador, item]));
                    desdeBd.forEach((ind) => {
                        const existente = mapa.get(ind.codigo);
                        mapa.set(ind.codigo, {
                            id: existente?.id || `bd-${ind.id}`,
                            codigo_indicador: ind.codigo,
                            titulo: ind.nombre,
                            codigo: `${ind.instrumento} • ${ind.codigo}`,
                            instrumento: ind.instrumento,
                            serie: ind.serie_rem === 'REM_P' ? 'Serie P' : 'Serie A',
                            categoria: ind.area_programa,
                            hoja: ind.hoja_excel,
                            celdaPob: ind.celda_denominador || '',
                            celdaComp: ind.celda_numerador,
                            metaPct: Number(ind.meta_anual),
                            usarPiv: ind.origen_denominador === 'PIV_MENSUAL',
                            color: ind.instrumento === 'META_19813' ? 'blue' : 'emerald',
                            nota: `Parametrizado en BD (${ind.serie_rem}) | Denominador: ${ind.origen_denominador}`,
                        });
                    });
                    return Array.from(mapa.values());
                });
            })
            .catch(() => {
                // Mantiene plantillas locales si aún no hay conexión o sesión
            });
    }, []);

    useEffect(() => {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(plantillas));
    }, [plantillas]);

    const seleccionarPlantilla = (tpl) => {
        setPlantillaActivaId(tpl.id);
        setCodigoIndicador(tpl.codigo_indicador || 'IAAPS_DM2');
        setNombreIndicador(tpl.titulo);
        setHoja(tpl.hoja);
        setCeldaPob(tpl.celdaPob || '');
        setCeldaComp(tpl.celdaComp);
        setMetaPct(tpl.metaPct ?? 50);
        setUsarPivOficial(Boolean(tpl.usarPiv));
        setNotaActiva(tpl.nota || '');
        setError('');
        setMensajePlantilla('');
    };

    const guardarCambiosPlantilla = () => {
        if (!plantillaActivaId) return;
        setPlantillas((prev) =>
            prev.map((p) =>
                p.id === plantillaActivaId
                    ? {
                          ...p,
                          codigo_indicador: codigoIndicador.trim().toUpperCase(),
                          titulo: nombreIndicador.trim() || p.titulo,
                          hoja: hoja.trim(),
                          celdaPob: celdaPob.trim().toUpperCase(),
                          celdaComp: celdaComp.trim().toUpperCase(),
                          metaPct: Number(metaPct) || 0,
                          usarPiv: usarPivOficial,
                      }
                    : p
            )
        );
        setMensajePlantilla('Cambios guardados en la plantilla rápida.');
        setTimeout(() => setMensajePlantilla(''), 3000);
    };

    const crearNuevaPlantillaRapida = () => {
        const nuevoId = `custom-${Date.now()}`;
        const codNorm = (codigoIndicador.trim() || `CUSTOM_${Date.now()}`).toUpperCase();
        const nueva = {
            id: nuevoId,
            codigo_indicador: codNorm,
            titulo: nombreIndicador.trim() || `Custom (${hoja.trim()})`,
            codigo: codNorm,
            instrumento: 'IAAPS',
            serie: hoja.trim().toUpperCase().startsWith('P') ? 'Serie P' : 'Serie A',
            categoria: 'Personalizada',
            hoja: hoja.trim(),
            celdaPob: celdaPob.trim().toUpperCase(),
            celdaComp: celdaComp.trim().toUpperCase(),
            metaPct: Number(metaPct) || 0,
            usarPiv: usarPivOficial,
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
            (filtroSerie === 'METAS' &&
                (tpl.instrumento === 'META_19813' || tpl.codigo.toLowerCase().includes('meta'))) ||
            (filtroSerie === 'IAAPS' &&
                (tpl.instrumento === 'IAAPS' || tpl.codigo.toLowerCase().includes('iaaps')));

        const q = busqueda.toLowerCase().trim();
        const coincideTexto =
            !q ||
            tpl.titulo.toLowerCase().includes(q) ||
            tpl.hoja.toLowerCase().includes(q) ||
            tpl.codigo.toLowerCase().includes(q) ||
            (tpl.codigo_indicador || '').toLowerCase().includes(q) ||
            tpl.categoria.toLowerCase().includes(q);

        return coincideSerie && coincideTexto;
    });

    const construirFormData = (motivoReemplazo = null) => {
        const formData = new FormData();
        formData.append('archivo', archivo);
        formData.append('mes', mes);
        formData.append('anio', String(Number(anio)));
        formData.append('codigo_indicador', codigoIndicador.trim().toUpperCase());
        formData.append('nombre_hoja', hoja.trim());
        if (!usarPivOficial && celdaPob.trim()) {
            formData.append('celda_pob', celdaPob.trim().toUpperCase());
        } else if (celdaPob.trim()) {
            formData.append('celda_pob', celdaPob.trim().toUpperCase());
        }
        formData.append('celda_comp', celdaComp.trim().toUpperCase());
        formData.append('meta_esperada_pct', String(Number(metaPct)));
        formData.append('usar_piv_oficial', String(usarPivOficial));
        if (motivoReemplazo) {
            formData.append('motivo', motivoReemplazo);
        }
        return formData;
    };

    const ejecutarReemplazoCarga = async (detalleConflicto) => {
        const { value: motivo } = await Swal.fire({
            title: 'Carga Vigente Detectada',
            html: `<p class="text-sm text-slate-600 mb-3">${detalleConflicto}</p>
                   <p class="text-xs text-slate-500">Para rectificar la planilla y generar una nueva versión auditada, ingresa el motivo oficial:</p>`,
            input: 'textarea',
            inputPlaceholder: 'Ej: Rectificación DEIS corte mensual con datos validados...',
            inputAttributes: { minlength: 5, maxlength: 500 },
            showCancelButton: true,
            confirmButtonText: 'Reemplazar Planilla (Nueva Versión)',
            cancelButtonText: 'Cancelar',
            confirmButtonColor: '#0E5459',
            inputValidator: (value) => {
                if (!value || value.trim().length < 5) {
                    return 'Debes ingresar un motivo de al menos 5 caracteres.';
                }
                return null;
            },
        });

        if (!motivo) return;

        setCargando(true);
        setError('');
        try {
            const response = await api.put('/api/rem/cargas/reemplazar', construirFormData(motivo.trim()), {
                headers: { 'Content-Type': 'multipart/form-data' },
            });
            setResultado(response.data);
            setVersionCargada(response.data.version || 2);
            setCumplimientoAnterior(response.data.cumplimiento_anterior ?? null);
            Swal.fire(
                'Planilla Rectificada',
                `${response.data.mensaje}. Cumplimiento anterior: ${response.data.cumplimiento_anterior ?? 'N/D'}% → Nuevo: ${response.data.data.cumplimiento_porcentual}%`,
                'success'
            );
        } catch (errReemplazo) {
            setError(
                errReemplazo.response?.data?.detail ||
                    'No se pudo reemplazar la carga REM existente.'
            );
        } finally {
            setCargando(false);
        }
    };

    const manejarSubida = async (e) => {
        e.preventDefault();
        if (!archivo) {
            setError('Selecciona un archivo Excel REM (.xlsx o .xlsm) antes de procesar.');
            return;
        }
        if (!usarPivOficial && !celdaPob.trim()) {
            setError('Debes indicar la celda de población (denominador) o activar el uso de PIV oficial.');
            return;
        }

        setCargando(true);
        setError('');
        setCumplimientoAnterior(null);

        try {
            const response = await api.post('/api/rem/carga', construirFormData(), {
                headers: { 'Content-Type': 'multipart/form-data' },
            });
            setResultado(response.data);
            setVersionCargada(response.data.version || 1);
        } catch (err) {
            if (err.response?.status === 409) {
                setCargando(false);
                await ejecutarReemplazoCarga(err.response.data?.detail);
                return;
            }
            setError(
                err.response?.data?.detail ||
                    'Error al procesar el archivo. Verifica que el nombre de la hoja y las celdas existan en el libro.'
            );
        } finally {
            setCargando(false);
        }
    };

    const datosMotor = resultado?.data;

    return (
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 max-w-6xl mx-auto">
            {/* Encabezado */}
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-2 pb-4 border-b border-slate-200">
                <div>
                    <h3 className="text-xl font-bold text-slate-800">
                        <i className="fa-solid fa-file-excel text-emerald-600 mr-2"></i>
                        Carga y Procesamiento de Planillas REM (Serie A / Serie P)
                    </h3>
                    <p className="text-sm text-slate-500 mt-1">
                        Selecciona el período de corte y una plantilla rápida para auto-rellenar hoja, código y celdas antes de ejecutar el motor de cálculo.
                    </p>
                </div>

                <button
                    type="button"
                    onClick={restaurarPlantillasOriginales}
                    className="self-start md:self-auto text-xs text-slate-500 hover:text-slate-800 bg-slate-100 hover:bg-slate-200 px-3 py-1.5 rounded-lg font-semibold transition-colors"
                >
                    <i className="fa-solid fa-rotate-left mr-1"></i> Restaurar base MINSAL
                </button>
            </div>

            {/* Filtros y Buscador de Plantillas Rápidas */}
            <div className="mt-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                        Indicadores y Plantillas ({plantillasFiltradas.length} disponibles):
                    </span>

                    <div className="flex flex-wrap items-center gap-1.5">
                        {[
                            { id: 'TODAS', label: 'Todas' },
                            { id: 'SERIE_P', label: 'Serie P (Población)' },
                            { id: 'SERIE_A', label: 'Serie A (Atenciones)' },
                            { id: 'METAS', label: 'Metas Ley 19.813' },
                            { id: 'IAAPS', label: 'IAAPS' },
                        ].map((tab) => (
                            <button
                                key={tab.id}
                                type="button"
                                onClick={() => setFiltroSerie(tab.id)}
                                className={`px-2.5 py-1 rounded-md text-xs font-bold transition-colors ${
                                    filtroSerie === tab.id
                                        ? 'bg-brand-800 text-white'
                                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                }`}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="relative mb-3">
                    <i className="fa-solid fa-magnifying-glass absolute left-3 top-2.5 text-slate-400 text-xs"></i>
                    <input
                        type="text"
                        value={busqueda}
                        onChange={(e) => setBusqueda(e.target.value)}
                        placeholder="Filtrar plantilla por nombre, código (ej: META_4A_DM2), hoja (P4, A03) o programa..."
                        className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-brand-600"
                    />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-60 overflow-y-auto pr-1">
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
                                    <span>{tpl.codigo_indicador}</span>
                                    <span>
                                        {tpl.usarPiv ? 'Den: PIV' : `Pob: ${tpl.celdaPob}`} | Num: {tpl.celdaComp}
                                    </span>
                                </div>
                            </button>
                        );
                    })}
                </div>
            </div>

            {notaActiva && (
                <div className="mt-3 px-3 py-2 bg-brand-50/70 border border-brand-200 rounded-lg text-xs text-brand-900">
                    <i className="fa-solid fa-circle-info text-brand-600 mr-1.5"></i>
                    {notaActiva}
                </div>
            )}

            {/* Formulario de carga y coordenadas */}
            <form onSubmit={manejarSubida} className="mt-5 space-y-4">
                {/* Fila 1: Período y Código de Indicador */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-3 bg-brand-50/40 p-4 rounded-xl border border-brand-100">
                    <div className="md:col-span-3">
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                            Mes de Corte REM:
                        </label>
                        <select
                            value={mes}
                            onChange={(e) => setMes(e.target.value)}
                            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg font-semibold"
                        >
                            {MESES.map((m) => (
                                <option key={m} value={m}>
                                    {m}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="md:col-span-2">
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                            Año:
                        </label>
                        <input
                            type="number"
                            min={2024}
                            max={2035}
                            value={anio}
                            onChange={(e) => setAnio(e.target.value)}
                            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg font-mono font-bold"
                            required
                        />
                    </div>

                    <div className="md:col-span-3">
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                            Código Indicador (BD):
                        </label>
                        <input
                            type="text"
                            value={codigoIndicador}
                            onChange={(e) => setCodigoIndicador(e.target.value)}
                            placeholder="Ej: META_4A_DM2"
                            className="w-full px-3 py-2 text-sm font-mono uppercase bg-white border border-slate-300 rounded-lg"
                            required
                        />
                    </div>

                    <div className="md:col-span-4">
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                            Nombre Descriptivo:
                        </label>
                        <input
                            type="text"
                            value={nombreIndicador}
                            onChange={(e) => setNombreIndicador(e.target.value)}
                            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                            required
                        />
                    </div>
                </div>

                {/* Fila 2: Pestaña Excel, Celdas y Denominador PIV */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200 items-end">
                    <div className="md:col-span-3">
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                            Pestaña Excel (nombre_hoja):
                        </label>
                        <input
                            type="text"
                            value={hoja}
                            onChange={(e) => setHoja(e.target.value)}
                            maxLength={50}
                            className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg"
                            required
                        />
                    </div>

                    <div className="md:col-span-3">
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                            Celda Numerador (Logro):
                        </label>
                        <input
                            type="text"
                            value={celdaComp}
                            onChange={(e) => setCeldaComp(e.target.value)}
                            maxLength={8}
                            className="w-full px-3 py-2 text-sm font-mono uppercase bg-white border border-slate-300 rounded-lg"
                            required
                        />
                    </div>

                    <div className="md:col-span-3">
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                            Celda Denominador (Pob.):
                        </label>
                        <input
                            type="text"
                            value={celdaPob}
                            onChange={(e) => setCeldaPob(e.target.value)}
                            maxLength={8}
                            disabled={usarPivOficial}
                            placeholder={usarPivOficial ? 'Usa PIV Oficial' : 'Ej: C17'}
                            className="w-full px-3 py-2 text-sm font-mono uppercase bg-white border border-slate-300 rounded-lg disabled:bg-slate-200 disabled:text-slate-500"
                        />
                    </div>

                    <div className="md:col-span-3">
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                            Meta Esperada (%):
                        </label>
                        <input
                            type="number"
                            step="0.1"
                            min="0.1"
                            max="100"
                            value={metaPct}
                            onChange={(e) => setMetaPct(e.target.value)}
                            className="w-full px-3 py-2 text-sm font-mono font-bold bg-white border border-slate-300 rounded-lg"
                            required
                        />
                    </div>

                    <div className="md:col-span-12 pt-1 flex flex-wrap items-center justify-between gap-3">
                        <label className="inline-flex items-center space-x-2 text-xs font-semibold text-slate-700 cursor-pointer">
                            <input
                                type="checkbox"
                                checked={usarPivOficial}
                                onChange={(e) => setUsarPivOficial(e.target.checked)}
                                className="rounded text-brand-700 focus:ring-brand-500"
                            />
                            <span>Usar Población Bajo Control Oficial (PIV) de PostgreSQL como denominador</span>
                        </label>

                        <div className="flex flex-wrap items-center gap-2 text-xs">
                            <button
                                type="button"
                                onClick={guardarCambiosPlantilla}
                                className="px-3 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 font-bold transition-colors"
                            >
                                <i className="fa-solid fa-floppy-disk mr-1"></i> Actualizar plantilla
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
                </div>

                {mensajePlantilla && (
                    <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
                        <i className="fa-solid fa-check mr-1.5"></i>
                        {mensajePlantilla}
                    </div>
                )}

                <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                        Archivo Planilla REM (.xlsx / .xlsm):
                    </label>
                    <input
                        type="file"
                        accept=".xlsx,.xlsm"
                        onChange={(e) => setArchivo(e.target.files[0])}
                        className="block w-full text-sm text-slate-600 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-brand-50 file:text-brand-800 hover:file:bg-brand-100 border border-slate-300 rounded-lg p-1.5 bg-white"
                    />
                </div>

                <button
                    type="submit"
                    disabled={cargando}
                    className="w-full py-3 px-4 rounded-xl bg-brand-800 hover:bg-brand-900 text-white font-bold text-sm shadow-sm transition-colors disabled:opacity-60"
                >
                    {cargando ? (
                        <span>
                            <i className="fa-solid fa-spinner fa-spin mr-2"></i> Procesando Motor de Cálculo...
                        </span>
                    ) : (
                        <span>
                            <i className="fa-solid fa-play mr-2"></i> Procesar {codigoIndicador.toUpperCase()} — {mes} {anio} ({hoja}: {celdaComp} / {usarPivOficial ? 'PIV' : celdaPob})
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

            {datosMotor && (
                <div className="mt-6 p-5 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                            <span className="text-xs font-mono font-bold bg-white border border-emerald-200 text-emerald-900 px-2.5 py-0.5 rounded">
                                {datosMotor.codigo_indicador} • {datosMotor.instrumento} • Versión v{versionCargada}
                            </span>
                            <h4 className="text-emerald-950 font-extrabold text-base mt-1">
                                <i className="fa-solid fa-circle-check text-emerald-600 mr-1.5"></i>
                                {resultado.mensaje} — {nombreIndicador} ({mes} {anio})
                            </h4>
                        </div>

                        <span
                            className={`text-xs font-extrabold px-3 py-1 rounded-full border ${
                                BADGE_ESTADO[datosMotor.estado_meta] || 'bg-slate-100 text-slate-800'
                            }`}
                        >
                            {datosMotor.estado_meta.replaceAll('_', ' ')}
                        </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-sm">
                        <div className="bg-white p-3.5 rounded-xl border border-emerald-100">
                            <span className="text-xs text-slate-500 block">
                                Denominador ({datosMotor.fuente_denominador})
                            </span>
                            <strong className="text-xl text-slate-800">
                                {datosMotor.denominador_final}
                            </strong>
                            <span className="text-[11px] text-slate-400 block mt-0.5">
                                REM: {datosMotor.poblacion_rem} | PIV: {datosMotor.poblacion_piv ?? 'N/A'}
                            </span>
                        </div>

                        <div className="bg-white p-3.5 rounded-xl border border-emerald-100">
                            <span className="text-xs text-slate-500 block">
                                Numerador Total ({celdaComp} + Extra)
                            </span>
                            <strong className="text-xl text-slate-800">
                                {datosMotor.pacientes_compensados_total}
                            </strong>
                            <span className="text-[11px] text-slate-400 block mt-0.5">
                                REM: {datosMotor.pacientes_compensados_rem} + Extrasistema: {datosMotor.atenciones_extrasistema}
                            </span>
                        </div>

                        <div className="bg-white p-3.5 rounded-xl border border-emerald-100">
                            <span className="text-xs text-slate-500 block">
                                Cumplimiento vs Meta ({datosMotor.meta_esperada_pct}%)
                            </span>
                            <strong className="text-xl text-brand-800">
                                {datosMotor.cumplimiento_porcentual}%
                            </strong>
                            <span className="text-[11px] text-slate-500 block mt-0.5">
                                Brecha: {datosMotor.brecha_porcentual > 0 ? `+${datosMotor.brecha_porcentual}%` : `${datosMotor.brecha_porcentual}%`}
                                {cumplimientoAnterior !== null && ` (Antes: ${cumplimientoAnterior}%)`}
                            </span>
                        </div>

                        <div className="bg-white p-3.5 rounded-xl border border-emerald-100">
                            <span className="text-xs text-slate-500 block">
                                Prestaciones / Pacientes Faltantes
                            </span>
                            <strong className="text-xl text-slate-800">
                                {datosMotor.pacientes_faltantes}
                            </strong>
                            <span className="text-[11px] text-slate-400 block mt-0.5">
                                {datosMotor.es_corte_iaaps ? 'Corte Oficial IAAPS' : 'Monitoreo Mensual'}
                            </span>
                        </div>
                    </div>

                    <p className="text-[11px] font-mono text-slate-500 break-all">
                        SHA-256 Planilla: {datosMotor.sha256_archivo}
                    </p>
                </div>
            )}
        </div>
    );
}