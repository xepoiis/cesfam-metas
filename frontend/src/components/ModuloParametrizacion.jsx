import { useState, useEffect } from 'react';
import api from '../services/api';
import Swal from 'sweetalert2';

export default function ModuloParametrizacion() {
    const [indicadores, setIndicadores] = useState([]);
    const [listaPiv, setListaPiv] = useState([]);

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

    // Estados para PIV mensual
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
            setIndicadores(resInd.data || []);
            setListaPiv(resRes.data.parametros_piv || []);
        } catch (err) {
            console.error('Error cargando parametrización:', err);
        }
    };

    useEffect(() => {
        cargarTodo();
    }, []);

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
            Swal.fire('Parametrización Guardada', res.data.mensaje, 'success');
            setCodigo('');
            setNombre('');
            cargarTodo();
        } catch (err) {
            Swal.fire('Error', err.response?.data?.detail || 'No se pudo guardar el indicador', 'error');
        }
    };

    const cargarEnFormulario = (ind) => {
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
            Swal.fire('PIV Registrado', res.data.mensaje, 'success');
            setPivValor('');
            cargarTodo();
        } catch (err) {
            Swal.fire('Error', err.response?.data?.detail || 'No se pudo guardar el PIV', 'error');
        }
    };

    return (
        <div className="space-y-8">
            {/* Bloque 1: Definición de Indicadores, Fórmulas, Metas y Celdas REM (RF-04 / RF-09) */}
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
                <h3 className="text-lg font-bold text-slate-800 border-b border-slate-200 pb-3 mb-4">
                    1. Configuración de Indicadores, Fórmulas y Celdas REM
                </h3>
                <form onSubmit={guardarIndicador} className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                        <div>
                            <label className="block text-xs font-bold text-slate-600 uppercase mb-1">Código Indicador</label>
                            <input
                                type="text"
                                value={codigo}
                                onChange={(e) => setCodigo(e.target.value)}
                                placeholder="Ej: IAAPS_DM2"
                                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm uppercase"
                                required
                            />
                        </div>
                        <div className="md:col-span-2">
                            <label className="block text-xs font-bold text-slate-600 uppercase mb-1">Nombre de la Meta / Indicador</label>
                            <input
                                type="text"
                                value={nombre}
                                onChange={(e) => setNombre(e.target.value)}
                                placeholder="Ej: Compensación Diabetes Mellitus Tipo 2"
                                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                                required
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-slate-600 uppercase mb-1">Área / Programa</label>
                            <select
                                value={areaPrograma}
                                onChange={(e) => setAreaPrograma(e.target.value)}
                                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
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

                    <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
                        <div>
                            <label className="block text-xs font-bold text-slate-600 uppercase mb-1">Fórmula de Cálculo</label>
                            <select
                                value={formulaTipo}
                                onChange={(e) => setFormulaTipo(e.target.value)}
                                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                            >
                                <option value="PORCENTAJE_CON_EXTRASISTEMA">(REM + Extra) / Pob.</option>
                                <option value="PORCENTAJE_SIMPLE">Solo REM / Pob.</option>
                            </select>
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-slate-600 uppercase mb-1">Meta Exigida (%)</label>
                            <input
                                type="number"
                                step="0.1"
                                value={metaPct}
                                onChange={(e) => setMetaPct(e.target.value)}
                                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                                required
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-slate-600 uppercase mb-1">Pestaña Excel</label>
                            <input
                                type="text"
                                value={hojaExcel}
                                onChange={(e) => setHojaExcel(e.target.value)}
                                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                                required
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-slate-600 uppercase mb-1">Celda Denominador</label>
                            <input
                                type="text"
                                value={celdaDen}
                                onChange={(e) => setCeldaDen(e.target.value)}
                                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm uppercase"
                                required
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-slate-600 uppercase mb-1">Celda Numerador</label>
                            <input
                                type="text"
                                value={celdaNum}
                                onChange={(e) => setCeldaNum(e.target.value)}
                                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm uppercase"
                                required
                            />
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                        <div className="flex items-center space-x-6 text-sm text-slate-700">
                            <label className="inline-flex items-center space-x-2">
                                <input type="checkbox" checked={esTransversal} onChange={(e) => setEsTransversal(e.target.checked)} />
                                <span>Indicador Transversal (visible para todos los Jefes de Programa)</span>
                            </label>
                            <label className="inline-flex items-center space-x-2">
                                <input type="checkbox" checked={usarPiv} onChange={(e) => setUsarPiv(e.target.checked)} />
                                <span>Usar población PIV oficial por defecto</span>
                            </label>
                        </div>
                        <button type="submit" className="bg-brand-800 hover:bg-brand-900 text-white font-bold px-5 py-2 rounded-lg text-sm shadow">
                            Guardar / Actualizar Regla
                        </button>
                    </div>
                </form>

                {/* Tabla de reglas configuradas */}
                <div className="mt-6 overflow-x-auto">
                    <table className="min-w-full divide-y divide-slate-200 text-sm">
                        <thead className="bg-slate-800 text-slate-200 text-xs uppercase">
                            <tr>
                                <th className="px-4 py-2.5 text-left">Código</th>
                                <th className="px-4 py-2.5 text-left">Indicador</th>
                                <th className="px-4 py-2.5 text-left">Área</th>
                                <th className="px-4 py-2.5 text-left">Hoja / Celdas</th>
                                <th className="px-4 py-2.5 text-right">Meta</th>
                                <th className="px-4 py-2.5 text-center">Editar</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                            {indicadores.map((ind) => (
                                <tr key={ind.id_indicador} className="hover:bg-slate-50">
                                    <td className="px-4 py-2.5 font-mono font-bold text-brand-800">{ind.codigo}</td>
                                    <td className="px-4 py-2.5">{ind.nombre}</td>
                                    <td className="px-4 py-2.5">{ind.area_programa}</td>
                                    <td className="px-4 py-2.5 font-mono text-xs">
                                        {ind.hoja_excel} ({ind.celda_numerador} / {ind.celda_denominador})
                                    </td>
                                    <td className="px-4 py-2.5 text-right font-bold">{ind.meta_esperada_pct}%</td>
                                    <td className="px-4 py-2.5 text-center">
                                        <button
                                            type="button"
                                            onClick={() => cargarEnFormulario(ind)}
                                            className="text-xs bg-amber-50 text-amber-700 hover:bg-amber-100 font-bold px-2.5 py-1 rounded"
                                        >
                                            Cargar
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Bloque 2: Población Bajo Control PIV */}
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
                <h3 className="text-lg font-bold text-slate-800 border-b border-slate-200 pb-3 mb-4">
                    2. Población Bajo Control Oficial (PIV)
                </h3>
                <form onSubmit={guardarPiv} className="grid grid-cols-1 md:grid-cols-5 gap-4 items-end">
                    <div>
                        <label className="block text-xs font-bold text-slate-600 uppercase mb-1">Código Indicador</label>
                        <input
                            type="text"
                            value={pivParametro}
                            onChange={(e) => setPivParametro(e.target.value)}
                            className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm uppercase"
                            required
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-slate-600 uppercase mb-1">Mes</label>
                        <input
                            type="text"
                            value={pivMes}
                            onChange={(e) => setPivMes(e.target.value)}
                            className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                            required
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-slate-600 uppercase mb-1">Año</label>
                        <input
                            type="number"
                            value={pivAnio}
                            onChange={(e) => setPivAnio(e.target.value)}
                            className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                            required
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-slate-600 uppercase mb-1">Población PIV</label>
                        <input
                            type="number"
                            min={0}
                            value={pivValor}
                            onChange={(e) => setPivValor(e.target.value)}
                            placeholder="Ej: 500"
                            className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                            required
                        />
                    </div>
                    <button type="submit" className="bg-teal-700 hover:bg-teal-800 text-white font-bold py-2 px-4 rounded-lg text-sm shadow">
                        Guardar PIV
                    </button>
                </form>

                <div className="mt-4 overflow-x-auto">
                    <table className="min-w-full divide-y divide-slate-200 text-sm">
                        <thead className="bg-slate-800 text-slate-200 text-xs uppercase">
                            <tr>
                                <th className="px-4 py-2 text-left">Indicador</th>
                                <th className="px-4 py-2 text-left">Período</th>
                                <th className="px-4 py-2 text-right">Población PIV</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                            {listaPiv.map((p) => (
                                <tr key={p.id_piv}>
                                    <td className="px-4 py-2 font-bold">{p.parametro}</td>
                                    <td className="px-4 py-2">{p.mes} {p.anio}</td>
                                    <td className="px-4 py-2 text-right font-bold text-teal-700">{p.valor_obtenido}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}