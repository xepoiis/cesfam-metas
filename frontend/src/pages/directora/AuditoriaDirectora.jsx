import { useState, useEffect } from 'react';
import api from '../../services/api';
import Swal from 'sweetalert2';

export default function AuditoriaDirectora() {
    const [logs, setLogs] = useState([]);

    useEffect(() => {
        api.get('/api/rem/resumen')
            .then((res) => setLogs(res.data.auditoria_reciente || []))
            .catch((err) => console.error('Error cargando auditoría:', err));
    }, []);

    const verDetalleJson = (log) => {
        Swal.fire({
            title: `Evento #${log.id_log} — ${log.accion}`,
            html: `<pre style="text-align:left; background:#0f172a; color:#e2e8f0; padding:12px; border-radius:8px; font-size:12px; max-height:320px; overflow:auto;">${JSON.stringify(log.payload_json, null, 2)}</pre>`,
            width: 650,
            confirmButtonText: 'Cerrar',
            confirmButtonColor: '#1e40af',
        });
    };

    return (
        <div className="max-w-7xl mx-auto space-y-6">
            <div className="border-b border-slate-200 pb-3">
                <h2 className="text-2xl font-bold text-slate-800">Bitácora de Auditoría del Sistema</h2>
                <p className="text-sm text-slate-500">Trazabilidad inmutable de operaciones y respaldos JSONB en PostgreSQL</p>
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                <table className="min-w-full divide-y divide-slate-200 text-sm">
                    <thead className="bg-slate-800 text-slate-200 text-xs uppercase">
                        <tr>
                            <th className="px-6 py-3 text-left">ID</th>
                            <th className="px-6 py-3 text-left">Fecha / Hora</th>
                            <th className="px-6 py-3 text-left">Acción</th>
                            <th className="px-6 py-3 text-left">Funcionario (RUT)</th>
                            <th className="px-6 py-3 text-left">Detalle Operación</th>
                            <th className="px-6 py-3 text-center">Respaldo JSONB</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                        {logs.map((log) => (
                            <tr key={log.id_log} className="hover:bg-slate-50">
                                <td className="px-6 py-3 font-mono text-xs text-slate-400">#{log.id_log}</td>
                                <td className="px-6 py-3 text-xs text-slate-600">{log.fecha_hora}</td>
                                <td className="px-6 py-3 font-bold text-slate-800">{log.accion}</td>
                                <td className="px-6 py-3">{log.payload_json?.usuario_rut || `ID ${log.id_usuario}`}</td>
                                <td className="px-6 py-3 text-xs text-slate-600">
                                    {log.payload_json?.archivo || log.payload_json?.parametro || log.payload_json?.meta_asociada || '-'}
                                </td>
                                <td className="px-6 py-3 text-center">
                                    <button
                                        onClick={() => verDetalleJson(log)}
                                        className="bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold px-3 py-1 rounded"
                                    >
                                        Ver JSON
                                    </button>
                                </td>
                            </tr>
                        ))}
                        {logs.length === 0 && (
                            <tr>
                                <td colSpan="6" className="px-6 py-6 text-center text-slate-400">
                                    No existen eventos de auditoría registrados.
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
}