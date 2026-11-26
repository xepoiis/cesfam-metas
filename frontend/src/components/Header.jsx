export default function Header() {
    const fechaActual = new Intl.DateTimeFormat('es-CL', {
        month: 'long',
        year: 'numeric',
    }).format(new Date());

    return (
        <header className="bg-white border-b border-slate-200/80 px-8 py-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center space-x-3">
                <span className="w-2.5 h-2.5 rounded-full bg-brand-500"></span>
                <div>
                    <h1 className="text-base font-bold text-slate-800 leading-tight">
                        Sistema de Gestión de Metas Sanitarias e IAAPS
                    </h1>
                    <p className="text-xs text-slate-500">
                        Atención Primaria de Salud • Servicio de Salud Araucanía Sur
                    </p>
                </div>
            </div>

            <div className="flex items-center space-x-3">
                <span className="inline-flex items-center space-x-2 bg-brand-50 text-brand-800 border border-brand-200 text-xs font-bold px-3 py-1.5 rounded-full">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                    <span>Intranet Operativa</span>
                </span>
                <span className="text-xs font-semibold text-slate-500 bg-slate-100 px-3 py-1.5 rounded-full capitalize">
                    <i className="fa-regular fa-calendar mr-1.5 text-brand-600"></i>
                    {fechaActual}
                </span>
            </div>
        </header>
    );
}