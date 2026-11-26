import hashlib
import io
import math
import re
from typing import Any, Optional
from zipfile import BadZipFile
import openpyxl
from openpyxl.utils.exceptions import InvalidFileException
from fastapi import UploadFile, HTTPException
from sqlalchemy import func
from sqlalchemy.orm import Session

from models import TablaPIV, TablaExtrasistema

PATRON_CELDA_EXCEL = re.compile(r"^[A-Za-z]{1,3}[1-9][0-9]{0,6}$")

MAPA_MESES = {
    "enero": 1, "1": 1, "01": 1,
    "febrero": 2, "2": 2, "02": 2,
    "marzo": 3, "3": 3, "03": 3,
    "abril": 4, "4": 4, "04": 4,
    "mayo": 5, "5": 5, "05": 5,
    "junio": 6, "6": 6, "06": 6,
    "julio": 7, "7": 7, "07": 7,
    "agosto": 8, "8": 8, "08": 8,
    "septiembre": 9, "9": 9, "09": 9,
    "octubre": 10, "10": 10,
    "noviembre": 11, "11": 11,
    "diciembre": 12, "12": 12,
}

CORTES_OFICIALES_IAAPS = (4, 7, 10, 12)


def normalizar_mes_numero(mes: str) -> Optional[int]:
    if not mes:
        return None
    return MAPA_MESES.get(mes.strip().lower())


def validar_coordenada_celda(celda: str, etiqueta: str) -> str:
    """Valida y normaliza una referencia de celda Excel (ej. 'j25' -> 'J25')."""
    if not celda or not PATRON_CELDA_EXCEL.match(celda.strip()):
        raise HTTPException(
            status_code=400,
            detail=f"Coordenada de celda inválida para {etiqueta}: '{celda}'. Use formato Excel como 'J25' o 'M40'.",
        )
    return celda.strip().upper()


def sanitizar_valor_celda(valor: Any) -> float:
    """
    Convierte el contenido de una celda Excel en float seguro.
    Si la celda es None, booleana o texto no numérico ('S/I', 'N/A', '-'), retorna 0.0.
    """
    if valor is None or isinstance(valor, bool):
        return 0.0
    if isinstance(valor, (int, float)):
        if math.isnan(valor) or math.isinf(valor):
            return 0.0
        return float(valor)
    if isinstance(valor, str):
        limpio = valor.strip().replace(",", ".")
        try:
            numero = float(limpio)
            return 0.0 if (math.isnan(numero) or math.isinf(numero)) else numero
        except ValueError:
            return 0.0
    return 0.0


def calcular_indicador_consolidado(
    numerador_rem: float,
    denominador_rem: float,
    mes: str,
    anio: int,
    codigo_indicador: str,
    meta_esperada_pct: float = 80.0,
    usar_piv_oficial: bool = False,
    incluye_extrasistema: bool = True,
    instrumento: str = "IAAPS",
    metas_corte: Optional[dict] = None,
    parametro_piv_custom: Optional[str] = None,
    db: Optional[Session] = None,
) -> dict:
    """
    Cruza los valores extraídos de la planilla REM con las tablas de PostgreSQL:
    - TablaExtrasistema: suma atenciones realizadas fuera del sistema si el indicador lo permite.
    - TablaPIV: obtiene la población oficial bajo control/PIV si `usar_piv_oficial=True`.
    - Evalúa umbrales de corte IAAPS (Abril, Julio, Octubre, Diciembre) o Meta Ley 19.813.
    """
    atenciones_extrasistema = 0
    poblacion_piv: Optional[float] = None
    parametro_busqueda_piv = (parametro_piv_custom or codigo_indicador).strip().lower()

    if db is not None:
        if incluye_extrasistema:
            suma_extra = (
                db.query(func.coalesce(func.sum(TablaExtrasistema.cantidad_atenciones), 0))
                .filter(
                    func.lower(TablaExtrasistema.mes) == mes.strip().lower(),
                    TablaExtrasistema.anio == anio,
                    func.lower(TablaExtrasistema.meta_asociada) == codigo_indicador.strip().lower(),
                )
                .scalar()
            )
            atenciones_extrasistema = int(suma_extra or 0)

        registro_piv = (
            db.query(TablaPIV)
            .filter(
                func.lower(TablaPIV.mes) == mes.strip().lower(),
                TablaPIV.anio == anio,
                func.lower(TablaPIV.parametro) == parametro_busqueda_piv,
            )
            .first()
        )
        if registro_piv is not None:
            poblacion_piv = float(registro_piv.valor_obtenido)

    if usar_piv_oficial:
        if poblacion_piv is None or poblacion_piv <= 0:
            raise HTTPException(
                status_code=404,
                detail=f"No existe población PIV validada registrada para '{parametro_busqueda_piv.upper()}' en {mes} {anio}.",
            )
        denominador_final = poblacion_piv
        fuente_denominador = "PIV_MENSUAL"
    else:
        denominador_final = denominador_rem
        fuente_denominador = "CELDA_REM"

    numerador_total = numerador_rem + float(atenciones_extrasistema)

    if denominador_final > 0:
        cumplimiento = round((numerador_total / denominador_final) * 100, 2)
    else:
        cumplimiento = 0.0

    mes_num = normalizar_mes_numero(mes)
    es_corte_iaaps = bool(instrumento == "IAAPS" and mes_num in CORTES_OFICIALES_IAAPS)
    cortes_norm = {str(k): v for k, v in (metas_corte or {}).items()}

    if instrumento == "IAAPS" and mes_num is not None and str(mes_num) in cortes_norm:
        meta_exigida_periodo = float(cortes_norm[str(mes_num)])
    else:
        meta_exigida_periodo = float(meta_esperada_pct)

    umbral_riesgo = round(meta_exigida_periodo * 0.85, 2)
    if cumplimiento >= meta_exigida_periodo:
        estado_meta = "CUMPLIDA"
    elif es_corte_iaaps:
        estado_meta = "RIESGO_RELIQUIDACION"
    elif cumplimiento >= umbral_riesgo:
        estado_meta = "EN_RIESGO"
    else:
        estado_meta = "NO_CUMPLIDA"

    brecha_porcentual = round(cumplimiento - meta_exigida_periodo, 2)
    objetivo_pacientes = math.ceil((meta_exigida_periodo / 100.0) * denominador_final)
    pacientes_faltantes = max(0, int(objetivo_pacientes - numerador_total))

    return {
        "codigo_indicador": codigo_indicador,
        "instrumento": instrumento,
        "es_corte_iaaps": es_corte_iaaps,
        "periodo": {"mes": mes, "anio": anio},
        "poblacion_rem": denominador_rem,
        "poblacion_piv": poblacion_piv,
        "fuente_denominador": fuente_denominador,
        "denominador_final": denominador_final,
        "pacientes_compensados_rem": numerador_rem,
        "atenciones_extrasistema": atenciones_extrasistema,
        "pacientes_compensados_total": numerador_total,
        "poblacion_diabetica": denominador_final,
        "pacientes_compensados": int(round(numerador_total)),
        "cumplimiento_porcentual": cumplimiento,
        "meta_anual_pct": float(meta_esperada_pct),
        "meta_esperada_pct": meta_exigida_periodo,
        "estado_meta": estado_meta,
        "brecha_porcentual": brecha_porcentual,
        "pacientes_faltantes": pacientes_faltantes,
    }


async def procesar_planilla_rem(
    archivo: UploadFile,
    celda_pob: Optional[str],
    celda_comp: str,
    nombre_hoja: str = "REM_General",
    mes: str = "Octubre",
    anio: int = 2026,
    codigo_indicador: str = "IAAPS_DM2",
    meta_esperada_pct: float = 80.0,
    usar_piv_oficial: bool = False,
    incluye_extrasistema: bool = True,
    instrumento: str = "IAAPS",
    metas_corte: Optional[dict] = None,
    parametro_piv_custom: Optional[str] = None,
    db: Optional[Session] = None,
) -> dict:
    """
    Lee una planilla Excel REM en memoria, calcula su SHA-256, valida pestaña y celdas,
    sanitiza valores y ejecuta el cálculo consolidado con PIV y Extrasistema.
    """
    if not archivo.filename or not archivo.filename.lower().endswith((".xlsx", ".xlsm")):
        raise HTTPException(
            status_code=400,
            detail="Debe ser un archivo Excel válido (.xlsx o .xlsm)",
        )

    celda_comp_norm = validar_coordenada_celda(celda_comp, "compensados/numerador")
    celda_pob_norm = (
        validar_coordenada_celda(celda_pob, "población/denominador")
        if (not usar_piv_oficial or celda_pob)
        else None
    )

    try:
        contenido = await archivo.read()
        if not contenido:
            raise HTTPException(status_code=400, detail="El archivo Excel está vacío.")
        sha256_archivo = hashlib.sha256(contenido).hexdigest()
        workbook = openpyxl.load_workbook(io.BytesIO(contenido), data_only=True)
    except HTTPException:
        raise
    except (InvalidFileException, BadZipFile, KeyError, OSError) as e:
        raise HTTPException(
            status_code=400,
            detail=f"El archivo Excel está corrupto o no es legible: {str(e)}",
        )
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Error inesperado al abrir planilla Excel: {str(e)}",
        )

    if nombre_hoja not in workbook.sheetnames:
        workbook.close()
        raise HTTPException(
            status_code=400,
            detail=(
                f"La hoja '{nombre_hoja}' no existe en la planilla REM. "
                f"Hojas disponibles: {', '.join(workbook.sheetnames)}"
            ),
        )

    hoja = workbook[nombre_hoja]
    denominador_rem = sanitizar_valor_celda(hoja[celda_pob_norm].value) if celda_pob_norm else 0.0
    numerador_rem = sanitizar_valor_celda(hoja[celda_comp_norm].value)
    workbook.close()

    resultado = calcular_indicador_consolidado(
        numerador_rem=numerador_rem,
        denominador_rem=denominador_rem,
        mes=mes,
        anio=anio,
        codigo_indicador=codigo_indicador,
        meta_esperada_pct=meta_esperada_pct,
        usar_piv_oficial=usar_piv_oficial,
        incluye_extrasistema=incluye_extrasistema,
        instrumento=instrumento,
        metas_corte=metas_corte,
        parametro_piv_custom=parametro_piv_custom,
        db=db,
    )
    resultado["hoja_procesada"] = nombre_hoja
    resultado["sha256_archivo"] = sha256_archivo
    resultado["celdas_utilizadas"] = {
        "celda_pob": celda_pob_norm,
        "celda_comp": celda_comp_norm,
    }
    return resultado