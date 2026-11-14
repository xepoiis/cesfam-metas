import { useState, useEffect } from 'react';
import api from '../../services/api';
import Swal from 'sweetalert2';

export default function ParametrizacionPIV() {
    const [parametro, setParametro] = useState('IAAPS_DM2');
    const [mes, setMes] = useState('Octubre');
    const [anio, setAnio] = useState(2026);
    const [valorObtenido, setValorObtenido] = useState('');
    const [listaPiv, setListaPiv] = useState([]);

    const cargarPiv = async () => {
        try {
            const res = await api.get('/api/rem/resumen');
            setListaPiv(res.data.parametros_piv || []);
        } catch (err) {
            console.error('Error cargando parámetros PIV:', err);
        }
    };

    useEffect(() => {
        cargarPiv();
    }, []);

    const guardarPiv = async (e) => {
        e.preventDefault();
        try {
            const res = await api.post('/api/rem/piv', {
                mes,
                anio: Number(anio),
                parametro,
                valor_obtenido: Number(valorObtenido),
            });
            Swal.fire('PIV Guardado', res.data.mensaje, 'success');
            setValorObtenido('');
            cargarPiv();
        } catch (err) {
            Swal.fire('Error', err.response?.data?.detail || 'No se pudo registrar el parámetro PIV', 'error');
        }
    };

    return (
        <div className="max-w-6xl mx-auto space-y-6">
            <div className="border-b border-slate-200 pb-3">
                <h2 className="text-2xl font-bold text-slate-800">Parametrización Población Bajo Control (PIV)</h2>
                <p className="text-sm text-slate-500">Definición de denominadores oficiales por indicador y corte mensual</p>
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
                <form onSubmit={guardarPiv} className="grid grid-cols-1 md:grid-cols-5 gap-4 items-end">
                    <div>
                        <label className="block text-xs font-bold text-slate-600 uppercase mb-1">Indicador PIV</label>
                        <select
                            value={parametro}
                            onChange={(e) => setParametro(e.target.value)}
                            className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                        >
                            <option value="IAAPS_DM2">IAAPS_DM2 (Diabetes 2)</option>
                            <option value="IAAPS_HTA">IAAPS_HTA (Hipertensión)</option>
                            <option value="IAAPS_INF">IAAPS_INF (Salud Infantil)</option>
                            <option value="IAAPS_PAP">IAAPS_PAP (Cobertura PAP)</option>
                        </select>
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-slate-600 uppercase mb-1">Mes</label>
                        <input
                            type="text"
                            value={mes}
                            onChange={(e) => setMes(e.target.value)}
                            className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                            required
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-slate-600 uppercase mb-1">Año</label>
                        <input
                            type="number"
                            value={anio}
                            onChange={(e) => setAnio(e.target.value)}
                            className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                            required
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-slate-600 uppercase mb-1">Población Oficial</label>
                        <input
                            type="number"
                            min={0}
                            value={valorObtenido}
                            onChange={(e) => setValorObtenido(e.target.value)}
                            placeholder="Ej: 500"
                            className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                            required
                        />
                    </div>
                    <button
                        type="submit"
                        className="bg-teal-700 hover:bg-teal-800 text-white font-bold py-2 px-4 rounded-lg text-sm shadow"
                    >
                        Guardar PIV
                    </button>
                </form>
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                <table className="min-w-full divide-y divide-slate-200 text-sm">
                    <thead className="bg-slate-800 text-slate-200 text-xs uppercase">
                        <tr>
                            <th className="px-6 py-3 text-left">Indicador</th>
                            <th className="px-6 py-3 text-left">Período</th>
                            <th className="px-6 py-3 text-right">Población PIV Oficial</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                        {listaPiv.map((item) => (
                            <tr key={item.id_piv}>
                                <td className="px-6 py-3 font-bold text-slate-800">{item.parametro}</td>
                                <td className="px-6 py-3">{item.mes} {item.anio}</td>
                                <td className="px-6 py-3 text-right font-bold text-teal-700">{item.valor_obtenido}</td>
                            </tr>
                        ))}
                        {listaPiv.length === 0 && (
                            <tr>
                                <td colSpan="3" className="px-6 py-6 text-center text-slate-400">
                                    No hay parámetros PIV registrados aún.
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
}