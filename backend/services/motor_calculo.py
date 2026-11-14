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
    db: Optional[Session] = None,
) -> dict:
    """
    Cruza los valores extraídos de la planilla REM con las tablas de PostgreSQL:
    - TablaExtrasistema: suma atenciones realizadas fuera del sistema al numerador.
    - TablaPIV: obtiene la población oficial bajo control/PIV para comparar o reemplazar
      el denominador si `usar_piv_oficial=True`.
    - Calcula cumplimiento porcentual, estado normativo, brecha y pacientes faltantes.
    """
    atenciones_extrasistema = 0
    poblacion_piv: Optional[float] = None

    if db is not None:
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
                func.lower(TablaPIV.parametro) == codigo_indicador.strip().lower(),
            )
            .first()
        )
        if registro_piv is not None:
            poblacion_piv = float(registro_piv.valor_obtenido)

    if usar_piv_oficial:
        if poblacion_piv is None:
            raise HTTPException(
                status_code=404,
                detail=f"No existe población PIV registrada para '{codigo_indicador}' en {mes} {anio}.",
            )
        denominador_final = poblacion_piv
        fuente_denominador = "PIV_OFICIAL"
    else:
        denominador_final = denominador_rem
        fuente_denominador = "PLANILLA_REM"

    numerador_total = numerador_rem + float(atenciones_extrasistema)

    if denominador_final > 0:
        cumplimiento = round((numerador_total / denominador_final) * 100, 2)
    else:
        cumplimiento = 0.0

    umbral_riesgo = round(meta_esperada_pct * 0.85, 2)
    if cumplimiento >= meta_esperada_pct:
        estado_meta = "CUMPLIDA"
    elif cumplimiento >= umbral_riesgo:
        estado_meta = "EN_RIESGO"
    else:
        estado_meta = "NO_CUMPLIDA"

    brecha_porcentual = round(cumplimiento - meta_esperada_pct, 2)
    objetivo_pacientes = math.ceil((meta_esperada_pct / 100.0) * denominador_final)
    pacientes_faltantes = max(0, int(objetivo_pacientes - numerador_total))

    return {
        "codigo_indicador": codigo_indicador,
        "periodo": {"mes": mes, "anio": anio},
        "poblacion_rem": numerador_rem if False else denominador_rem,
        "poblacion_piv": poblacion_piv,
        "fuente_denominador": fuente_denominador,
        "denominador_final": denominador_final,
        "pacientes_compensados_rem": numerador_rem,
        "atenciones_extrasistema": atenciones_extrasistema,
        "pacientes_compensados_total": numerador_total,
        "poblacion_diabetica": denominador_final,
        "pacientes_compensados": int(round(numerador_total)),
        "cumplimiento_porcentual": cumplimiento,
        "meta_esperada_pct": meta_esperada_pct,
        "estado_meta": estado_meta,
        "brecha_porcentual": brecha_porcentual,
        "pacientes_faltantes": pacientes_faltantes,
    }


async def procesar_planilla_rem(
    archivo: UploadFile,
    celda_pob: str,
    celda_comp: str,
    nombre_hoja: str = "REM_General",
    mes: str = "Octubre",
    anio: int = 2026,
    codigo_indicador: str = "IAAPS_DM2",
    meta_esperada_pct: float = 80.0,
    usar_piv_oficial: bool = False,
    db: Optional[Session] = None,
) -> dict:
    """
    Lee una planilla Excel REM en memoria, valida extensión, pestaña y celdas dinámicas,
    sanitiza los valores numéricos y ejecuta el cálculo consolidado con PIV y Extrasistema.
    """
    if not archivo.filename or not archivo.filename.lower().endswith((".xlsx", ".xlsm")):
        raise HTTPException(
            status_code=400,
            detail="Debe ser un archivo Excel válido (.xlsx o .xlsm)",
        )

    celda_pob_norm = validar_coordenada_celda(celda_pob, "población/denominador")
    celda_comp_norm = validar_coordenada_celda(celda_comp, "compensados/numerador")

    try:
        contenido = await archivo.read()
        workbook = openpyxl.load_workbook(io.BytesIO(contenido), data_only=True)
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
        raise HTTPException(
            status_code=400,
            detail=(
                f"La hoja '{nombre_hoja}' no existe en la planilla REM. "
                f"Hojas disponibles: {', '.join(workbook.sheetnames)}"
            ),
        )

    hoja = workbook[nombre_hoja]
    denominador_rem = sanitizar_valor_celda(hoja[celda_pob_norm].value)
    numerador_rem = sanitizar_valor_celda(hoja[celda_comp_norm].value)

    resultado = calcular_indicador_consolidado(
        numerador_rem=numerador_rem,
        denominador_rem=denominador_rem,
        mes=mes,
        anio=anio,
        codigo_indicador=codigo_indicador,
        meta_esperada_pct=meta_esperada_pct,
        usar_piv_oficial=usar_piv_oficial,
        db=db,
    )
    resultado["hoja_procesada"] = nombre_hoja
    resultado["celdas_utilizadas"] = {
        "celda_pob": celda_pob_norm,
        "celda_comp": celda_comp_norm,
    }
    return resultado