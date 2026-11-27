import { useState, useEffect } from 'react';
import api from '../../services/api';

export default function TransversalesJefe() {
    const [transversales, setTransversales] = useState([]);

    useEffect(() => {
        api.get('/api/rem/indicadores')
            .then((res) => setTransversales((res.data || []).filter((i) => i.es_transversal)))
            .catch((err) => console.error('Error cargando transversales:', err));
    }, []);

    return (
        <div className="max-w-6xl mx-auto space-y-6">
            <div className="border-b border-slate-200 pb-3">
                <h2 className="text-2xl font-bold text-slate-800">Programas Transversales del CESFAM</h2>
                <p className="text-sm text-slate-500">Indicadores institucionales compartidos entre áreas clínicas</p>
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                <table className="min-w-full divide-y divide-slate-200 text-sm">
                    <thead className="bg-slate-800 text-slate-200 text-xs uppercase">
                        <tr>
                            <th className="px-6 py-3 text-left">Código</th>
                            <th className="px-6 py-3 text-left">Instrumento</th>
                            <th className="px-6 py-3 text-left">Indicador Transversal</th>
                            <th className="px-6 py-3 text-left">Hoja / Celdas</th>
                            <th className="px-6 py-3 text-right">Meta Anual</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                        {transversales.map((t) => (
                            <tr key={t.id || t.id_indicador} className="hover:bg-slate-50">
                                <td className="px-6 py-3 font-mono font-bold text-brand-800">{t.codigo}</td>
                                <td className="px-6 py-3 text-xs font-semibold text-slate-600">{t.instrumento}</td>
                                <td className="px-6 py-3">{t.nombre}</td>
                                <td className="px-6 py-3 font-mono text-xs text-slate-600">
                                    {t.hoja_excel} ({t.celda_numerador} / {t.origen_denominador === 'PIV_MENSUAL' ? 'PIV' : t.celda_denominador})
                                </td>
                                <td className="px-6 py-3 text-right font-bold">{t.meta_anual ?? t.meta_esperada_pct}%</td>
                            </tr>
                        ))}
                        {transversales.length === 0 && (
                            <tr>
                                <td colSpan="5" className="px-6 py-6 text-center text-slate-400">
                                    No hay indicadores transversales parametrizados aún.
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
}