import ModuloReportesComparativos from '../../components/ModuloReportesComparativos';
import AuditoriaDirectora from '../directora/AuditoriaDirectora';

export default function ReportesAuditoriaGestor() {
    return (
        <div className="max-w-7xl mx-auto space-y-10">
            <ModuloReportesComparativos titulo="Reportes Consolidados del Establecimiento"/>
            <AuditoriaDirectora/>
        </div>
    );
}