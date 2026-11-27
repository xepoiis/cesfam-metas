from sqlalchemy import Column, Integer, String, Boolean, DateTime, Numeric, ForeignKey
from sqlalchemy.dialects.postgresql import JSONB
from datetime import datetime, timezone
from database import Base


class SysRole(Base):
    __tablename__ = "sys_roles"

    id_rol = Column(Integer, primary_key=True, index=True)
    nombre_rol = Column(String(50), unique=True, nullable=False)


class Usuario(Base):
    __tablename__ = "trn_usuario"

    id_usuario = Column(Integer, primary_key=True, index=True)
    rut = Column(String(12), unique=True, index=True, nullable=False)
    nombre = Column(String(100), nullable=False)
    email = Column(String(100), nullable=True)
    password_hash = Column(String(255), nullable=False)
    codigo_recuperacion = Column(String(6), nullable=True)
    activo = Column(Boolean, default=True)
    fecha_creacion = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    ultimo_acceso = Column(DateTime, nullable=True)
    id_rol = Column(Integer, ForeignKey("sys_roles.id_rol"))
    programa_asignado = Column(String(100), nullable=True)


class ConfigIndicadorMeta(Base):
    __tablename__ = "cfg_indicador_meta"

    id = Column(Integer, primary_key=True, index=True)
    codigo = Column(String(30), unique=True, nullable=False, index=True)
    nombre = Column(String(200), nullable=False)
    instrumento = Column(String(20), nullable=False, default="IAAPS")          # "IAAPS" | "META_19813"
    tipo_cumplimiento = Column(String(20), nullable=False, default="PROGRESIVO")  # "PROGRESIVO" | "TOTAL"
    area_programa = Column(String(100), nullable=False, default="Transversal")
    es_transversal = Column(Boolean, default=False)
    anio = Column(Integer, nullable=False, index=True, default=2026)
    serie_rem = Column(String(20), nullable=False, index=True, default="SERIE_A")
    hoja_excel = Column(String(100), nullable=False)
    celda_numerador = Column(String(15), nullable=True)
    formula_numerador = Column(String(255), nullable=True)
    origen_denominador = Column(String(20), default="CELDA_REM")               # "CELDA_REM" | "PIV_MENSUAL" | "FORMULA"
    celda_denominador = Column(String(15), nullable=True)
    formula_denominador = Column(String(255), nullable=True)
    factor_multiplicador = Column(Numeric(10, 2), nullable=False, default=100.00)
    filtro_piv = Column(JSONB, nullable=True)
    incluye_extrasistema = Column(Boolean, default=False)
    meta_anual = Column(Numeric(6, 2), nullable=False)
    meses_corte = Column(JSONB, nullable=False, default=lambda: [4, 7, 10, 12])
    metas_corte = Column(JSONB, nullable=False, default=dict)
    activo = Column(Boolean, default=True)


class LogAuditoria(Base):
    __tablename__ = "log_auditoria"

    id_log = Column(Integer, primary_key=True, index=True)
    fecha_hora = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    id_usuario = Column(Integer, ForeignKey("trn_usuario.id_usuario"))
    accion = Column(String(50), nullable=False)
    payload_json = Column(JSONB, nullable=False)


class TablaRemMensual(Base):
    __tablename__ = "trn_rem_mensual"

    id_rem = Column(Integer, primary_key=True, index=True)
    codigo_indicador = Column(String(30), nullable=True, index=True)
    serie_rem = Column(String(20), nullable=True)
    mes = Column(String(20), nullable=False, index=True)
    mes_numero = Column(Integer, nullable=True, index=True)
    anio = Column(Integer, nullable=False, index=True)
    version = Column(Integer, nullable=False, default=1)
    nombre_archivo = Column(String(255), nullable=True)
    sha256_archivo = Column(String(64), nullable=True)
    hoja_excel = Column(String(100))
    celda_referencia = Column(String(100))
    valor_obtenido = Column(Numeric(14, 4))
    estado = Column(String(20), nullable=False, default="VIGENTE")             # "VIGENTE" | "REEMPLAZADA"
    motivo_reemplazo = Column(String(500), nullable=True)
    fecha_carga = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    id_usuario_carga = Column(Integer, ForeignKey("trn_usuario.id_usuario"))


class TablaPIV(Base):
    __tablename__ = "trn_piv_mensual"

    id_piv = Column(Integer, primary_key=True, index=True)
    mes = Column(String(20), nullable=False)
    anio = Column(Integer, nullable=False)
    parametro = Column(String(100), nullable=False)
    valor_obtenido = Column(Numeric(14, 4), nullable=False)


class TablaExtrasistema(Base):
    __tablename__ = "trn_extrasistema"

    id_extra = Column(Integer, primary_key=True, index=True)
    mes = Column(String(20), nullable=False)
    anio = Column(Integer, nullable=False)
    meta_asociada = Column(String(100), nullable=False)
    cantidad_atenciones = Column(Integer, nullable=False)


class TablaContinuidadIAAPS(Base):
    __tablename__ = "trn_continuidad_iaaps"

    id_cont = Column(Integer, primary_key=True, index=True)
    codigo_indicador = Column(String(30), nullable=True, index=True)
    instrumento = Column(String(20), nullable=True, default="IAAPS")
    area_programa = Column(String(100), nullable=True, default="Transversal")
    mes = Column(String(20), nullable=False)
    mes_numero = Column(Integer, nullable=True, index=True)
    anio = Column(Integer, nullable=False)
    numerador_final = Column(Numeric(14, 4), nullable=True)
    denominador_final = Column(Numeric(14, 4), nullable=True)
    porcentaje_obtenido = Column(Numeric(8, 2), nullable=False)
    meta_exigida = Column(Numeric(6, 2), nullable=True)
    brecha_prestaciones = Column(Integer, nullable=True, default=0)
    estado_cumplimiento = Column(String(30), nullable=True)