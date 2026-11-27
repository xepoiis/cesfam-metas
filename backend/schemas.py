from enum import Enum
from typing import Optional, Dict, Any, List, Literal
from pydantic import BaseModel, Field


class RolUsuario(str, Enum):
    directora = "Directora"
    subdireccion = "Subdireccion"
    gestor = "GDI"
    jefe = "Jefe de Programa"


class UsuarioCreate(BaseModel):
    rut: str
    nombre: str
    email: Optional[str] = None
    password: str
    rol: RolUsuario
    programa_asignado: Optional[str] = None


class UsuarioLogin(BaseModel):
    rut: str
    password: str


class PIVCreate(BaseModel):
    mes: str
    anio: int
    parametro: str
    valor_obtenido: float = Field(..., ge=0)


class ExtrasistemaCreate(BaseModel):
    mes: str
    anio: int
    meta_asociada: str
    cantidad_atenciones: int = Field(..., ge=0)


class ContinuidadCreate(BaseModel):
    mes: str
    anio: int
    porcentaje_obtenido: float


class IndicadorConfigCreate(BaseModel):
    codigo: str = Field(..., min_length=2, max_length=30)
    nombre: str = Field(..., min_length=3, max_length=200)
    instrumento: Literal["IAAPS", "META_19813"] = "IAAPS"
    tipo_cumplimiento: Literal["PROGRESIVO", "TOTAL"] = "PROGRESIVO"
    area_programa: str = "Transversal"
    es_transversal: bool = False
    anio: int = Field(2026, ge=2024, le=2035)
    serie_rem: str = Field("SERIE_A", min_length=2, max_length=20)
    hoja_excel: str = Field(..., min_length=1, max_length=100)
    celda_numerador: Optional[str] = None
    formula_numerador: Optional[str] = None
    origen_denominador: Literal["CELDA_REM", "PIV_MENSUAL", "FORMULA"] = "CELDA_REM"
    celda_denominador: Optional[str] = None
    formula_denominador: Optional[str] = None
    factor_multiplicador: float = Field(100.0, gt=0)
    filtro_piv: Optional[Dict[str, Any]] = None
    incluye_extrasistema: bool = True
    meta_anual: float = Field(80.0, gt=0)
    meses_corte: List[int] = Field(default_factory=lambda: [4, 7, 10, 12])
    metas_corte: Dict[str, float] = Field(
        default_factory=lambda: {"4": 25.0, "7": 50.0, "10": 75.0, "12": 80.0}
    )


class IndicadorReplaceRequest(BaseModel):
    instrumento: Literal["IAAPS", "META_19813"] = "IAAPS"
    tipo_cumplimiento: Literal["PROGRESIVO", "TOTAL"] = "PROGRESIVO"
    area_programa: Optional[str] = None
    es_transversal: Optional[bool] = None
    serie_rem: Optional[str] = None
    hoja_excel: str = Field(..., min_length=1, max_length=100)
    celda_numerador: Optional[str] = Field(None, max_length=15)
    formula_numerador: Optional[str] = Field(None, max_length=255)
    origen_denominador: Literal["CELDA_REM", "PIV_MENSUAL", "FORMULA"] = "CELDA_REM"
    celda_denominador: Optional[str] = Field(None, max_length=15)
    formula_denominador: Optional[str] = Field(None, max_length=255)
    factor_multiplicador: float = Field(100.0, gt=0)
    filtro_piv: Optional[Dict[str, Any]] = None
    incluye_extrasistema: bool = True
    meta_anual: float = Field(..., gt=0)
    meses_corte: List[int] = Field(default_factory=lambda: [4, 7, 10, 12])
    metas_corte: Dict[str, float] = Field(
        default_factory=lambda: {"4": 25.0, "7": 50.0, "10": 75.0, "12": 80.0}
    )
    motivo_cambio: str = Field(..., min_length=5, max_length=500)