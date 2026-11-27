import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://127.0.0.1:8000",
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

const descargarArchivoBlob = (blobData, nombreArchivo) => {
  const url = window.URL.createObjectURL(new Blob([blobData]));
  const enlace = document.createElement("a");
  enlace.href = url;
  enlace.setAttribute("download", nombreArchivo);
  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();
  window.URL.revokeObjectURL(url);
};

export const authService = {
  login: (rut, password) => api.post("/api/auth/login", { rut, password }),
  perfilActual: () => api.get("/api/auth/me"),
  listarUsuarios: () => api.get("/api/auth/usuarios"),
  crearUsuario: (payload) => api.post("/api/auth/crear-usuario", payload),
  cambiarEstadoUsuario: (idUsuario, activo) =>
    api.patch(`/api/auth/usuarios/${idUsuario}/estado`, { activo }),
  asignarProgramaUsuario: (idUsuario, programaAsignado) =>
    api.patch(`/api/auth/usuarios/${idUsuario}/programa`, {
      programa_asignado: programaAsignado,
    }),
};

export const remService = {
  inspeccionarExcel: (archivo, hojaPrueba = "", formulaPrueba = "") => {
    const formData = new FormData();
    formData.append("archivo", archivo);
    if (hojaPrueba) formData.append("hoja_prueba", hojaPrueba);
    if (formulaPrueba) formData.append("formula_o_celda_prueba", formulaPrueba);
    return api.post("/api/rem/inspeccionar-excel", formData);
  },

  listarIndicadores: (params = {}) => api.get("/api/rem/indicadores", { params }),
  guardarIndicador: (datos) => api.post("/api/rem/indicadores", datos),
  reemplazarConfigIndicador: (idIndicador, datos) =>
    api.put(`/api/rem/indicadores/${idIndicador}`, datos),

  cargarRemIndividual: ({ archivo, mes, anio, codigoIndicador, ...opcionales }) => {
    const formData = new FormData();
    formData.append("archivo", archivo);
    formData.append("mes", mes);
    formData.append("anio", anio);
    formData.append("codigo_indicador", codigoIndicador);
    Object.entries(opcionales).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== "") formData.append(k, v);
    });
    return api.post("/api/rem/carga", formData);
  },

  cargarSerieCompleta: (archivo, mes, anio) => {
    const formData = new FormData();
    formData.append("archivo", archivo);
    formData.append("mes", mes);
    formData.append("anio", anio);
    return api.post("/api/rem/carga-serie", formData);
  },

  reemplazarCargaIndividual: ({ archivo, mes, anio, codigoIndicador, motivo }) => {
    const formData = new FormData();
    formData.append("archivo", archivo);
    formData.append("mes", mes);
    formData.append("anio", anio);
    formData.append("codigo_indicador", codigoIndicador);
    formData.append("motivo", motivo);
    return api.put("/api/rem/cargas/reemplazar", formData);
  },

  reemplazarSerieCompleta: (archivo, mes, anio, motivo) => {
    const formData = new FormData();
    formData.append("archivo", archivo);
    formData.append("mes", mes);
    formData.append("anio", anio);
    formData.append("motivo", motivo);
    return api.put("/api/rem/cargas/reemplazar-serie", formData);
  },

  registrarPIV: (datos) => api.post("/api/rem/piv", datos),
  registrarExtrasistema: (datos) => api.post("/api/rem/extrasistema", datos),

  obtenerResumen: (params = {}) => api.get("/api/rem/resumen", { params }),
  obtenerComparativo: (anioActual = 2026, anioAnterior = 2025, filtros = {}) =>
    api.get("/api/rem/comparativo", {
      params: { anio_actual: anioActual, anio_anterior: anioAnterior, ...filtros },
    }),

  consultarAuditoria: (params = {}) => api.get("/api/rem/auditoria", { params }),

  exportarExcel: async (filtros = {}) => {
    const res = await api.get("/api/rem/exportar/excel", {
      params: filtros,
      responseType: "blob",
    });
    descargarArchivoBlob(res.data, `Reporte_Metas_CESFAM_${filtros.anio || 2026}.xlsx`);
  },

  exportarPDF: async (filtros = {}) => {
    const res = await api.get("/api/rem/exportar/pdf", {
      params: filtros,
      responseType: "blob",
    });
    descargarArchivoBlob(res.data, `Reporte_Metas_CESFAM_${filtros.anio || 2026}.pdf`);
  },
};

export default api;