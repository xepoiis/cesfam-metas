import CargaREM from '../../components/CargaREM';

export default function PanelSubdireccion() {
    return (
        <div className="max-w-6xl mx-auto space-y-6">
            <div className="border-b border-slate-200 pb-3">
                <h2 className="text-2xl font-bold text-slate-800">Subdirección Administrativa — Carga REM</h2>
                <p className="text-sm text-slate-500">Parametrización de celdas dinámicas y procesamiento mensual de planillas MINSAL</p>
            </div>
            <CargaREM />
        </div>
    );
}