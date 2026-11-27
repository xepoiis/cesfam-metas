import ast
import hashlib
import io
import math
import operator
import re
from typing import Any, Optional, List
from zipfile import BadZipFile
import openpyxl
from openpyxl.utils.exceptions import InvalidFileException
from fastapi import UploadFile, HTTPException
from sqlalchemy import func
from sqlalchemy.orm import Session

from models import ConfigIndicadorMeta, TablaPIV, TablaExtrasistema

PATRON_CELDA_EXCEL = re.compile(r"^[A-Za-z]{1,3}[1-9][0-9]{0,6}$")
PATRON_TOKEN_FORMULA = re.compile(r"(?:([A-Za-z0-9_.-]+)!)?([A-Za-z]{1,3}[1-9][0-9]{0,6})\b")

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

NOMBRES_MESES = {
    1: "Enero", 2: "Febrero", 3: "Marzo", 4: "Abril",
    5: "Mayo", 6: "Junio", 7: "Julio", 8: "Agosto",
    9: "Septiembre", 10: "Octubre", 11: "Noviembre", 12: "Diciembre",
}

OPERADORES_SEGUROS = {
    ast.Add: operator.add,
    ast.Sub: operator.sub,
    ast.Mult: operator.mul,
    ast.Div: operator.truediv,
    ast.USub: operator.neg,
    ast.UAdd: operator.pos,
}


def normalizar_mes_numero(mes: Optional[str]) -> Optional[int]:
    if not mes:
        return None
    return MAPA_MESES.get(str(mes).strip().lower())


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


def _clave_normalizada_hoja(nombre: str) -> str:
    """
    Normaliza nombres de hojas REM para tolerar variaciones ministeriales:
    - Ignora mayúsculas y espacios ('A 03' -> 'A03')
    - Equivalencia de ceros a la izquierda en prefijo letra+número ('P04' -> 'P4', 'A01' -> 'A1')
    """
    limpio = re.sub(r"\s+", "", nombre.strip().upper())
    match = re.match(r"^([A-Z]+)0*([1-9][0-9]*[A-Z]*)$", limpio)
    if match:
        return f"{match.group(1)}{match.group(2)}"
    return limpio


def resolver_hoja_excel(workbook: openpyxl.Workbook, nombre_hoja: Optional[str]) -> str:
    """
    Busca la hoja real dentro del libro Excel de forma flexible (tolerando 'P04' vs 'P4',
    espacios o diferencias de mayúsculas). Si no se indica hoja y el libro tiene solo 1, la usa.
    """
    hojas = workbook.sheetnames
    if not hojas:
        raise HTTPException(status_code=400, detail="El archivo Excel no contiene hojas.")

    if not nombre_hoja or not nombre_hoja.strip():
        if len(hojas) == 1:
            return hojas[0]
        raise HTTPException(
            status_code=400,
            detail=f"El libro contiene múltiples hojas. Especifique una de: {', '.join(hojas)}",
        )

    buscada = nombre_hoja.strip()
    if buscada in hojas:
        return buscada

    clave_buscada = _clave_normalizada_hoja(buscada)
    for h in hojas:
        if _clave_normalizada_hoja(h) == clave_buscada:
            return h

    raise HTTPException(
        status_code=400,
        detail=(
            f"La hoja '{buscada}' no existe en la planilla REM. "
            f"Hojas disponibles en este archivo: {', '.join(hojas)}"
        ),
    )


def _evaluar_nodo_ast(node: ast.AST, variables: dict[str, float]) -> float:
    if isinstance(node, ast.Expression):
        return _evaluar_nodo_ast(node.body, variables)
    if isinstance(node, ast.Constant) and isinstance(node.value, (int, float)):
        return float(node.value)
    if isinstance(node, ast.Name):
        if node.id in variables:
            return float(variables[node.id])
        raise ValueError(f"Variable desconocida en fórmula: '{node.id}'")
    if isinstance(node, ast.BinOp) and type(node.op) in OPERADORES_SEGUROS:
        izq = _evaluar_nodo_ast(node.left, variables)
        der = _evaluar_nodo_ast(node.right, variables)
        if isinstance(node.op, ast.Div) and der == 0:
            return 0.0
        return float(OPERADORES_SEGUROS[type(node.op)](izq, der))
    if isinstance(node, ast.UnaryOp) and type(node.op) in OPERADORES_SEGUROS:
        return float(OPERADORES_SEGUROS[type(node.op)](_evaluar_nodo_ast(node.operand, variables)))
    raise ValueError("Operación matemática no permitida en fórmula")


def evaluar_expresion_rem(
    expresion: str,
    workbook: openpyxl.Workbook,
    hoja_por_defecto: str,
    piv_valor: Optional[float] = None,
) -> float:
    """
    Evalúa de forma segura expresiones matemáticas OOTT (RF-04 / RF-09):
    - Sumatorias y restas de celdas: 'J26+K26+L26+M26'
    - Cruce entre hojas del mismo libro: 'A03!J26 - A04!B10'
    - Factores epidemiológicos con PIV: 'PIV * 0.451'
    """
    variables: dict[str, float] = {"PIV": float(piv_valor or 0.0)}
    contador = 0

    def reemplazar_celda(match: re.Match) -> str:
        nonlocal contador
        hoja_ref = match.group(1) or hoja_por_defecto
        celda_ref = match.group(2).upper()
        hoja_real = resolver_hoja_excel(workbook, hoja_ref)
        valor = sanitizar_valor_celda(workbook[hoja_real][celda_ref].value)
        nombre_var = f"__celda_{contador}"
        contador += 1
        variables[nombre_var] = valor
        return nombre_var

    expr_normalizada = PATRON_TOKEN_FORMULA.sub(reemplazar_celda, expresion.strip())
    try:
        arbol = ast.parse(expr_normalizada, mode="eval")
        resultado = _evaluar_nodo_ast(arbol, variables)
        return round(resultado, 4)
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            status_code=400,
            detail=f"Error en la fórmula matemática '{expresion}': {str(exc)}",
        )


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
    tipo_cumplimiento: str = "PROGRESIVO",
    meses_corte: Optional[List[int]] = None,
    metas_corte: Optional[dict] = None,
    factor_multiplicador: float = 100.0,
    parametro_piv_custom: Optional[str] = None,
    denominador_formula_valor: Optional[float] = None,
    db: Optional[Session] = None,
) -> dict:
    """
    Cruza los valores extraídos del REM con TablaExtrasistema y TablaPIV, y evalúa
    el cumplimiento según RN-IAAPS-01 (cortes parametrizables) y RN-IAAPS-02 (Total vs Progresivo).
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

    if denominador_formula_valor is not None:
        denominador_final = denominador_formula_valor
        fuente_denominador = "FORMULA_DINAMICA"
    elif usar_piv_oficial:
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
        cumplimiento = round((numerador_total / denominador_final) * float(factor_multiplicador), 2)
    else:
        cumplimiento = 0.0

    mes_num = normalizar_mes_numero(mes)
    cortes_activos = [int(m) for m in (meses_corte if meses_corte is not None else [4, 7, 10, 12])]
    es_corte_iaaps = bool(instrumento == "IAAPS" and mes_num in cortes_activos)
    cortes_norm = {str(k): v for k, v in (metas_corte or {}).items()}

    if instrumento == "IAAPS" and tipo_cumplimiento == "TOTAL" and es_corte_iaaps:
        meta_exigida_periodo = 100.0
    elif instrumento == "IAAPS" and mes_num is not None and str(mes_num) in cortes_norm:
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
    objetivo_pacientes = math.ceil((meta_exigida_periodo / float(factor_multiplicador)) * denominador_final)
    pacientes_faltantes = max(0, int(objetivo_pacientes - numerador_total))

    return {
        "codigo_indicador": codigo_indicador,
        "instrumento": instrumento,
        "tipo_cumplimiento": tipo_cumplimiento,
        "es_corte_iaaps": es_corte_iaaps,
        "periodo": {"mes": mes, "mes_numero": mes_num, "anio": anio},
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


def evaluar_indicador_en_workbook(
    workbook: openpyxl.Workbook,
    sha256_archivo: str,
    *,
    hoja_excel: Optional[str],
    celda_pob: Optional[str],
    celda_comp: Optional[str],
    formula_numerador: Optional[str] = None,
    formula_denominador: Optional[str] = None,
    origen_denominador: str = "CELDA_REM",
    factor_multiplicador: float = 100.0,
    mes: str = "Octubre",
    anio: int = 2026,
    codigo_indicador: str = "IAAPS_DM2",
    meta_esperada_pct: float = 80.0,
    incluye_extrasistema: bool = True,
    instrumento: str = "IAAPS",
    tipo_cumplimiento: str = "PROGRESIVO",
    meses_corte: Optional[List[int]] = None,
    metas_corte: Optional[dict] = None,
    parametro_piv_custom: Optional[str] = None,
    db: Optional[Session] = None,
) -> dict:
    hoja_real = resolver_hoja_excel(workbook, hoja_excel)
    usar_piv = origen_denominador == "PIV_MENSUAL"

    piv_valor = None
    if db is not None:
        param_piv = (parametro_piv_custom or codigo_indicador).strip().lower()
        reg_piv = (
            db.query(TablaPIV)
            .filter(
                func.lower(TablaPIV.mes) == mes.strip().lower(),
                TablaPIV.anio == anio,
                func.lower(TablaPIV.parametro) == param_piv,
            )
            .first()
        )
        if reg_piv is not None:
            piv_valor = float(reg_piv.valor_obtenido)

    if formula_numerador and formula_numerador.strip():
        numerador_rem = evaluar_expresion_rem(formula_numerador, workbook, hoja_real, piv_valor)
        ref_num_usada = formula_numerador.strip()
    else:
        if not celda_comp:
            raise HTTPException(
                status_code=400,
                detail=f"[{codigo_indicador}] Debe definir celda_numerador o formula_numerador.",
            )
        celda_comp_norm = validar_coordenada_celda(celda_comp, "numerador")
        numerador_rem = sanitizar_valor_celda(workbook[hoja_real][celda_comp_norm].value)
        ref_num_usada = celda_comp_norm

    denominador_rem = 0.0
    denominador_formula_valor = None
    ref_den_usada = None

    if origen_denominador == "FORMULA" or (formula_denominador and formula_denominador.strip()):
        if not formula_denominador or not formula_denominador.strip():
            raise HTTPException(
                status_code=400,
                detail=f"[{codigo_indicador}] Debe definir formula_denominador cuando origen_denominador es 'FORMULA'.",
            )
        if "PIV" in formula_denominador.upper() and (piv_valor is None or piv_valor <= 0):
            raise HTTPException(
                status_code=404,
                detail=f"[{codigo_indicador}] La fórmula '{formula_denominador}' requiere población PIV registrada para {mes} {anio}.",
            )
        denominador_formula_valor = evaluar_expresion_rem(formula_denominador, workbook, hoja_real, piv_valor)
        ref_den_usada = formula_denominador.strip()
    elif not usar_piv:
        if not celda_pob:
            raise HTTPException(
                status_code=400,
                detail=f"[{codigo_indicador}] Debe definir celda_denominador cuando origen_denominador es 'CELDA_REM'.",
            )
        celda_pob_norm = validar_coordenada_celda(celda_pob, "denominador")
        denominador_rem = sanitizar_valor_celda(workbook[hoja_real][celda_pob_norm].value)
        ref_den_usada = celda_pob_norm
    else:
        ref_den_usada = "PIV_MENSUAL"

    resultado = calcular_indicador_consolidado(
        numerador_rem=numerador_rem,
        denominador_rem=denominador_rem,
        mes=mes,
        anio=anio,
        codigo_indicador=codigo_indicador,
        meta_esperada_pct=meta_esperada_pct,
        usar_piv_oficial=usar_piv,
        incluye_extrasistema=incluye_extrasistema,
        instrumento=instrumento,
        tipo_cumplimiento=tipo_cumplimiento,
        meses_corte=meses_corte,
        metas_corte=metas_corte,
        factor_multiplicador=factor_multiplicador,
        parametro_piv_custom=parametro_piv_custom,
        denominador_formula_valor=denominador_formula_valor,
        db=db,
    )
    resultado["hoja_procesada"] = hoja_real
    resultado["sha256_archivo"] = sha256_archivo
    resultado["celdas_utilizadas"] = {
        "celda_pob": ref_den_usada,
        "celda_comp": ref_num_usada,
    }
    return resultado


def abrir_workbook_desde_bytes(contenido: bytes, filename: Optional[str]) -> tuple[openpyxl.Workbook, str]:
    if not filename or not filename.lower().endswith((".xlsx", ".xlsm")):
        raise HTTPException(
            status_code=400,
            detail="Debe ser un archivo Excel válido (.xlsx o .xlsm)",
        )
    if not contenido:
        raise HTTPException(status_code=400, detail="El archivo Excel está vacío.")

    sha256_archivo = hashlib.sha256(contenido).hexdigest()
    try:
        workbook = openpyxl.load_workbook(io.BytesIO(contenido), data_only=True)
        return workbook, sha256_archivo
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


async def procesar_planilla_rem(
    archivo: UploadFile,
    celda_pob: Optional[str],
    celda_comp: Optional[str],
    nombre_hoja: Optional[str] = None,
    mes: str = "Octubre",
    anio: int = 2026,
    codigo_indicador: str = "IAAPS_DM2",
    meta_esperada_pct: float = 80.0,
    usar_piv_oficial: bool = False,
    incluye_extrasistema: bool = True,
    instrumento: str = "IAAPS",
    tipo_cumplimiento: str = "PROGRESIVO",
    meses_corte: Optional[List[int]] = None,
    metas_corte: Optional[dict] = None,
    formula_numerador: Optional[str] = None,
    formula_denominador: Optional[str] = None,
    factor_multiplicador: float = 100.0,
    parametro_piv_custom: Optional[str] = None,
    db: Optional[Session] = None,
) -> dict:
    contenido = await archivo.read()
    workbook, sha256_archivo = abrir_workbook_desde_bytes(contenido, archivo.filename)
    try:
        return evaluar_indicador_en_workbook(
            workbook=workbook,
            sha256_archivo=sha256_archivo,
            hoja_excel=nombre_hoja,
            celda_pob=celda_pob,
            celda_comp=celda_comp,
            formula_numerador=formula_numerador,
            formula_denominador=formula_denominador,
            origen_denominador="PIV_MENSUAL" if usar_piv_oficial else ("FORMULA" if formula_denominador else "CELDA_REM"),
            factor_multiplicador=factor_multiplicador,
            mes=mes,
            anio=anio,
            codigo_indicador=codigo_indicador,
            meta_esperada_pct=meta_esperada_pct,
            incluye_extrasistema=incluye_extrasistema,
            instrumento=instrumento,
            tipo_cumplimiento=tipo_cumplimiento,
            meses_corte=meses_corte,
            metas_corte=metas_corte,
            parametro_piv_custom=parametro_piv_custom,
            db=db,
        )
    finally:
        workbook.close()