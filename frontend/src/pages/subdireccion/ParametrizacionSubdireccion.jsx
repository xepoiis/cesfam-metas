import ModuloParametrizacion from '../../components/ModuloParametrizacion';

export default function ParametrizacionSubdireccion() {
    return (
        <div className="max-w-7xl mx-auto space-y-6">
            <div className="border-b border-slate-200 pb-3">
                <h2 className="text-2xl font-bold text-slate-800">Parametrización de Indicadores — Subdirección</h2>
                <p className="text-sm text-slate-500">Mantenimiento de parámetros, metas y poblaciones PIV</p>
            </div>
            <ModuloParametrizacion/>
        </div>
    );
}