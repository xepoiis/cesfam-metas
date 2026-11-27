import io
from datetime import datetime, timezone
from typing import Optional
from fastapi import APIRouter, UploadFile, File, Form, Depends, HTTPException, Query, status
from fastapi.responses import StreamingResponse
import openpyxl
from openpyxl.styles import Font, PatternFill, Alignment
from sqlalchemy import func, or_
from sqlalchemy.orm import Session

from database import get_db
from models import (
    Usuario,
    ConfigIndicadorMeta,
    TablaRemMensual,
    TablaPIV,
    TablaExtrasistema,
    TablaContinuidadIAAPS,
    LogAuditoria,
)
from schemas import (
    IndicadorConfigCreate,
    IndicadorReplaceRequest,
    PIVCreate,
    ExtrasistemaCreate,
)
from routers.auth import obtener_usuario_actual, requerir_roles
from services.motor_calculo import (
    procesar_planilla_rem,
    validar_coordenada_celda,
    abrir_workbook_desde_bytes,
    evaluar_indicador_en_workbook,
    evaluar_expresion_rem,
    resolver_hoja_excel,
    normalizar_mes_numero,
    _clave_normalizada_hoja,
)

router = APIRouter(prefix="/api/rem", tags=["Carga REM, Parametrización y Reportes"])


def _generar_pdf_reporte(titulo: str, subtitulo: str, filas: list[list[str]]) -> bytes:
    """Genera un archivo PDF 1.4 multipágina válido en memoria sin dependencias externas."""
    def escapar_pdf(texto: str) -> str:
        reemplazos = {
            "á": "a", "é": "e", "í": "i", "ó": "o", "ú": "u",
            "Á": "A", "É": "E", "Í": "I", "Ó": "O", "Ú": "U",
            "ñ": "n", "Ñ": "N", "°": "o", "—": "-", "–": "-",
        }
        for k, v in reemplazos.items():
            texto = texto.replace(k, v)
        texto = texto.encode("ascii", "replace").decode("ascii")
        return texto.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")

    lineas_por_pagina = 44
    paginas = [filas[i:i + lineas_por_pagina] for i in range(0, max(1, len(filas)), lineas_por_pagina)]

    objetos: list[bytes] = [
        b"1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj",
        b"",
        b"3 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Courier >> endobj",
        b"4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Courier-Bold >> endobj",
    ]

    page_ids: list[int] = []
    next_id = 5

    for idx_pag, grupo in enumerate(paginas, start=1):
        comandos = [
            "BT",
            "/F2 11 Tf",
            "36 802 Td",
            f"({escapar_pdf(titulo)}) Tj",
            "/F1 8 Tf",
            "0 -15 Td",
            f"({escapar_pdf(subtitulo)} | Pagina {idx_pag}/{len(paginas)}) Tj",
            "0 -13 Td",
            f"({'-' * 102}) Tj",
        ]
        for fila in grupo:
            linea = " | ".join(str(c) for c in fila)[:104]
            comandos.append("0 -13 Td")
            comandos.append(f"({escapar_pdf(linea)}) Tj")
        comandos.append("ET")

        stream_bytes = "\n".join(comandos).encode("ascii")
        content_id = next_id
        page_id = next_id + 1
        next_id += 2
        page_ids.append(page_id)

        objetos.append(
            f"{content_id} 0 obj << /Length {len(stream_bytes)} >> stream\n".encode("ascii")
            + stream_bytes
            + b"\nendstream endobj"
        )
        objetos.append(
            f"{page_id} 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] "
            f"/Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents {content_id} 0 R >> endobj".encode("ascii")
        )

    kids_str = " ".join(f"{pid} 0 R" for pid in page_ids)
    objetos[1] = f"2 0 obj << /Type /Pages /Kids [{kids_str}] /Count {len(page_ids)} >> endobj".encode("ascii")

    buffer = bytearray(b"%PDF-1.4\n")
    offsets = [0]
    for obj in objetos:
        offsets.append(len(buffer))
        buffer.extend(obj + b"\n")

    xref_offset = len(buffer)
    buffer.extend(f"xref\n0 {len(offsets)}\n".encode("ascii"))
    buffer.extend(b"0000000000 65535 f \n")
    for off in offsets[1:]:
        buffer.extend(f"{off:010d} 00000 n \n".encode("ascii"))

    buffer.extend(
        f"trailer << /Size {len(offsets)} /Root 1 0 R >>\nstartxref\n{xref_offset}\n%%EOF".encode("ascii")
    )
    return bytes(buffer)


@router.post("/inspeccionar-excel")
async def inspeccionar_planilla_excel(
    archivo: UploadFile = File(...),
    hoja_prueba: Optional[str] = Form(None),
    formula_o_celda_prueba: Optional[str] = Form(None),
    db: Session = Depends(get_db),
    usuario_actual: Usuario = Depends(obtener_usuario_actual),
):
    contenido = await archivo.read()
    workbook, sha256 = abrir_workbook_desde_bytes(contenido, archivo.filename)
    try:
        hojas = workbook.sheetnames
        claves_hojas = {_clave_normalizada_hoja(h) for h in hojas}

        indicadores_activos = db.query(ConfigIndicadorMeta).filter(ConfigIndicadorMeta.activo == True).all()
        indicadores_compatibles = [
            {
                "id": ind.id,
                "codigo": ind.codigo,
                "nombre": ind.nombre,
                "instrumento": ind.instrumento,
                "hoja_configurada": ind.hoja_excel,
                "numerador": ind.formula_numerador or ind.celda_numerador,
                "denominador": ind.formula_denominador or ind.celda_denominador or ind.origen_denominador,
            }
            for ind in indicadores_activos
            if _clave_normalizada_hoja(ind.hoja_excel) in claves_hojas
        ]

        resultado_prueba = None
        if formula_o_celda_prueba and formula_o_celda_prueba.strip():
            hoja_obj = resolver_hoja_excel(workbook, hoja_prueba or hojas[0])
            valor_eval = evaluar_expresion_rem(formula_o_celda_prueba.strip(), workbook, hoja_obj)
            resultado_prueba = {
                "hoja": hoja_obj,
                "expresion": formula_o_celda_prueba.strip(),
                "valor_calculado": valor_eval,
            }

        return {
            "archivo": archivo.filename,
            "sha256": sha256,
            "total_hojas": len(hojas),
            "hojas_disponibles": hojas,
            "indicadores_compatibles": indicadores_compatibles,
            "prueba_expresion": resultado_prueba,
        }
    finally:
        workbook.close()


@router.get("/indicadores")
def listar_indicadores_parametrizados(
    anio: Optional[int] = None,
    area_programa: Optional[str] = None,
    db: Session = Depends(get_db),
    usuario_actual: Usuario = Depends(obtener_usuario_actual),
):
    query = db.query(ConfigIndicadorMeta).filter(ConfigIndicadorMeta.activo == True)

    if anio:
        query = query.filter(ConfigIndicadorMeta.anio == anio)

    if usuario_actual.id_rol == 2 and usuario_actual.programa_asignado:
        query = query.filter(
            or_(
                func.lower(ConfigIndicadorMeta.area_programa) == usuario_actual.programa_asignado.strip().lower(),
                ConfigIndicadorMeta.es_transversal == True,
            )
        )
    elif area_programa:
        query = query.filter(func.lower(ConfigIndicadorMeta.area_programa) == area_programa.strip().lower())

    indicadores = query.order_by(ConfigIndicadorMeta.id.asc()).all()
    return [
        {
            "id": i.id,
            "id_indicador": i.id,
            "codigo": i.codigo,
            "nombre": i.nombre,
            "instrumento": i.instrumento,
            "tipo_cumplimiento": i.tipo_cumplimiento,
            "area_programa": i.area_programa,
            "es_transversal": i.es_transversal,
            "anio": i.anio,
            "serie_rem": i.serie_rem,
            "hoja_excel": i.hoja_excel,
            "celda_numerador": i.celda_numerador,
            "formula_numerador": i.formula_numerador,
            "origen_denominador": i.origen_denominador,
            "celda_denominador": i.celda_denominador,
            "formula_denominador": i.formula_denominador,
            "factor_multiplicador": float(i.factor_multiplicador or 100.0),
            "filtro_piv": i.filtro_piv,
            "incluye_extrasistema": i.incluye_extrasistema,
            "meta_anual": float(i.meta_anual),
            "meta_esperada_pct": float(i.meta_anual),
            "meses_corte": i.meses_corte or [4, 7, 10, 12],
            "metas_corte": i.metas_corte or {},
            "usar_piv_oficial": i.origen_denominador == "PIV_MENSUAL",
        }
        for i in indicadores
    ]


@router.post("/indicadores", status_code=status.HTTP_201_CREATED)
def guardar_indicador_parametrizado(
    datos: IndicadorConfigCreate,
    db: Session = Depends(get_db),
    usuario_actual: Usuario = Depends(requerir_roles([3, 4])),
):
    if not datos.celda_numerador and not datos.formula_numerador:
        raise HTTPException(
            status_code=422,
            detail="Debe indicar 'celda_numerador' o 'formula_numerador'.",
        )
    if datos.origen_denominador == "CELDA_REM" and not datos.celda_denominador and not datos.formula_denominador:
        raise HTTPException(
            status_code=422,
            detail="Debe indicar 'celda_denominador' cuando origen_denominador es 'CELDA_REM'.",
        )
    if datos.origen_denominador == "FORMULA" and not datos.formula_denominador:
        raise HTTPException(
            status_code=422,
            detail="Debe indicar 'formula_denominador' cuando origen_denominador es 'FORMULA'.",
        )

    celda_num = validar_coordenada_celda(datos.celda_numerador, "numerador") if datos.celda_numerador else None
    celda_den = validar_coordenada_celda(datos.celda_denominador, "denominador") if datos.celda_denominador else None
    codigo_norm = datos.codigo.strip().upper()

    existente = (
        db.query(ConfigIndicadorMeta)
        .filter(func.upper(ConfigIndicadorMeta.codigo) == codigo_norm)
        .first()
    )

    if existente:
        existente.nombre = datos.nombre.strip()
        existente.instrumento = datos.instrumento
        existente.tipo_cumplimiento = datos.tipo_cumplimiento
        existente.area_programa = datos.area_programa.strip()
        existente.es_transversal = datos.es_transversal
        existente.anio = datos.anio
        existente.serie_rem = datos.serie_rem.strip().upper()
        existente.hoja_excel = datos.hoja_excel.strip()
        existente.celda_numerador = celda_num
        existente.formula_numerador = datos.formula_numerador.strip() if datos.formula_numerador else None
        existente.origen_denominador = datos.origen_denominador
        existente.celda_denominador = celda_den
        existente.formula_denominador = datos.formula_denominador.strip() if datos.formula_denominador else None
        existente.factor_multiplicador = datos.factor_multiplicador
        existente.filtro_piv = datos.filtro_piv
        existente.incluye_extrasistema = datos.incluye_extrasistema
        existente.meta_anual = datos.meta_anual
        existente.meses_corte = datos.meses_corte
        existente.metas_corte = datos.metas_corte
        accion = "ACTUALIZACION_PARAMETRO_META"
    else:
        db.add(
            ConfigIndicadorMeta(
                codigo=codigo_norm,
                nombre=datos.nombre.strip(),
                instrumento=datos.instrumento,
                tipo_cumplimiento=datos.tipo_cumplimiento,
                area_programa=datos.area_programa.strip(),
                es_transversal=datos.es_transversal,
                anio=datos.anio,
                serie_rem=datos.serie_rem.strip().upper(),
                hoja_excel=datos.hoja_excel.strip(),
                celda_numerador=celda_num,
                formula_numerador=datos.formula_numerador.strip() if datos.formula_numerador else None,
                origen_denominador=datos.origen_denominador,
                celda_denominador=celda_den,
                formula_denominador=datos.formula_denominador.strip() if datos.formula_denominador else None,
                factor_multiplicador=datos.factor_multiplicador,
                filtro_piv=datos.filtro_piv,
                incluye_extrasistema=datos.incluye_extrasistema,
                meta_anual=datos.meta_anual,
                meses_corte=datos.meses_corte,
                metas_corte=datos.metas_corte,
            )
        )
        accion = "CREACION_PARAMETRO_META"

    db.add(
        LogAuditoria(
            id_usuario=usuario_actual.id_usuario,
            accion=accion,
            payload_json={
                "usuario_rut": usuario_actual.rut,
                "codigo": codigo_norm,
                "instrumento": datos.instrumento,
                "tipo_cumplimiento": datos.tipo_cumplimiento,
                "hoja_excel": datos.hoja_excel.strip(),
                "formula_numerador": datos.formula_numerador,
                "formula_denominador": datos.formula_denominador,
                "celdas": {"numerador": celda_num, "denominador": celda_den},
                "meses_corte": datos.meses_corte,
                "metas_corte": datos.metas_corte,
                "timestamp": datetime.now(timezone.utc).isoformat(),
            },
        )
    )
    db.commit()

    return {"mensaje": f"Indicador {codigo_norm} parametrizado correctamente", "accion": accion}


@router.put("/indicadores/{indicador_id}", status_code=status.HTTP_200_OK)
def reemplazar_configuracion_indicador(
    indicador_id: int,
    datos: IndicadorReplaceRequest,
    db: Session = Depends(get_db),
    usuario_actual: Usuario = Depends(requerir_roles([3, 4])),
):
    ind = db.query(ConfigIndicadorMeta).filter(ConfigIndicadorMeta.id == indicador_id).first()
    if not ind:
        raise HTTPException(status_code=404, detail="Indicador no encontrado en cfg_indicador_meta.")

    if not datos.celda_numerador and not datos.formula_numerador:
        raise HTTPException(status_code=422, detail="Debe indicar 'celda_numerador' o 'formula_numerador'.")

    if datos.origen_denominador == "CELDA_REM" and not datos.celda_denominador and not datos.formula_denominador:
        raise HTTPException(
            status_code=422,
            detail="Debe indicar 'celda_denominador' cuando origen_denominador es 'CELDA_REM'.",
        )
    if datos.origen_denominador == "FORMULA" and not datos.formula_denominador:
        raise HTTPException(
            status_code=422,
            detail="Debe indicar 'formula_denominador' cuando origen_denominador es 'FORMULA'.",
        )

    celda_num = validar_coordenada_celda(datos.celda_numerador, "numerador") if datos.celda_numerador else None
    celda_den = validar_coordenada_celda(datos.celda_denominador, "denominador") if datos.celda_denominador else None

    snapshot_anterior = {
        "instrumento": ind.instrumento,
        "tipo_cumplimiento": ind.tipo_cumplimiento,
        "hoja_excel": ind.hoja_excel,
        "celda_numerador": ind.celda_numerador,
        "formula_numerador": ind.formula_numerador,
        "origen_denominador": ind.origen_denominador,
        "celda_denominador": ind.celda_denominador,
        "formula_denominador": ind.formula_denominador,
        "factor_multiplicador": float(ind.factor_multiplicador or 100.0),
        "filtro_piv": ind.filtro_piv,
        "incluye_extrasistema": ind.incluye_extrasistema,
        "meta_anual": float(ind.meta_anual),
        "meses_corte": ind.meses_corte,
        "metas_corte": ind.metas_corte,
    }

    ind.instrumento = datos.instrumento
    ind.tipo_cumplimiento = datos.tipo_cumplimiento
    if datos.area_programa:
        ind.area_programa = datos.area_programa.strip()
    if datos.es_transversal is not None:
        ind.es_transversal = datos.es_transversal
    if datos.serie_rem:
        ind.serie_rem = datos.serie_rem.strip().upper()
    ind.hoja_excel = datos.hoja_excel.strip()
    ind.celda_numerador = celda_num
    ind.formula_numerador = datos.formula_numerador.strip() if datos.formula_numerador else None
    ind.origen_denominador = datos.origen_denominador
    ind.celda_denominador = celda_den
    ind.formula_denominador = datos.formula_denominador.strip() if datos.formula_denominador else None
    ind.factor_multiplicador = datos.factor_multiplicador
    ind.filtro_piv = datos.filtro_piv
    ind.incluye_extrasistema = datos.incluye_extrasistema
    ind.meta_anual = datos.meta_anual
    ind.meses_corte = datos.meses_corte
    ind.metas_corte = datos.metas_corte

    db.add(
        LogAuditoria(
            id_usuario=usuario_actual.id_usuario,
            accion="REEMPLAZO_PARAMETRO_INDICADOR",
            payload_json={
                "usuario_rut": usuario_actual.rut,
                "id_indicador": ind.id,
                "codigo": ind.codigo,
                "motivo": datos.motivo_cambio.strip(),
                "anterior": snapshot_anterior,
                "nuevo": {
                    "instrumento": ind.instrumento,
                    "tipo_cumplimiento": ind.tipo_cumplimiento,
                    "hoja_excel": ind.hoja_excel,
                    "celda_numerador": ind.celda_numerador,
                    "formula_numerador": ind.formula_numerador,
                    "origen_denominador": ind.origen_denominador,
                    "celda_denominador": ind.celda_denominador,
                    "formula_denominador": ind.formula_denominador,
                    "factor_multiplicador": float(ind.factor_multiplicador),
                    "meta_anual": float(ind.meta_anual),
                    "meses_corte": ind.meses_corte,
                    "metas_corte": ind.metas_corte,
                },
                "timestamp": datetime.now(timezone.utc).isoformat(),
            },
        )
    )
    db.commit()
    db.refresh(ind)

    return {
        "mensaje": f"Parametrización de {ind.codigo} reemplazada correctamente.",
        "codigo": ind.codigo,
        "hoja_excel": ind.hoja_excel,
        "celda_numerador": ind.celda_numerador,
        "formula_numerador": ind.formula_numerador,
        "celda_denominador": ind.celda_denominador,
        "formula_denominador": ind.formula_denominador,
        "meta_anual": float(ind.meta_anual),
        "meses_corte": ind.meses_corte,
        "metas_corte": ind.metas_corte,
    }


@router.post("/piv", status_code=status.HTTP_201_CREATED)
def registrar_parametro_piv(
    datos: PIVCreate,
    db: Session = Depends(get_db),
    usuario_actual: Usuario = Depends(requerir_roles([3, 4])),
):
    existente = (
        db.query(TablaPIV)
        .filter(
            func.lower(TablaPIV.mes) == datos.mes.strip().lower(),
            TablaPIV.anio == datos.anio,
            func.lower(TablaPIV.parametro) == datos.parametro.strip().lower(),
        )
        .first()
    )

    valor_anterior = float(existente.valor_obtenido) if existente else None

    if existente:
        existente.valor_obtenido = datos.valor_obtenido
        accion = "ACTUALIZACION_PIV"
    else:
        db.add(
            TablaPIV(
                mes=datos.mes.strip(),
                anio=datos.anio,
                parametro=datos.parametro.strip().upper(),
                valor_obtenido=datos.valor_obtenido,
            )
        )
        accion = "CARGA_PIV"

    db.add(
        LogAuditoria(
            id_usuario=usuario_actual.id_usuario,
            accion=accion,
            payload_json={
                "usuario_rut": usuario_actual.rut,
                "mes": datos.mes.strip(),
                "anio": datos.anio,
                "parametro": datos.parametro.strip().upper(),
                "valor_anterior": valor_anterior,
                "valor_nuevo": datos.valor_obtenido,
                "timestamp": datetime.now(timezone.utc).isoformat(),
            },
        )
    )
    db.commit()
    return {"mensaje": "Parámetro PIV guardado correctamente", "accion": accion}


@router.post("/extrasistema", status_code=status.HTTP_201_CREATED)
def registrar_atenciones_extrasistema(
    datos: ExtrasistemaCreate,
    db: Session = Depends(get_db),
    usuario_actual: Usuario = Depends(requerir_roles([2, 3, 4])),
):
    db.add(
        TablaExtrasistema(
            mes=datos.mes.strip(),
            anio=datos.anio,
            meta_asociada=datos.meta_asociada.strip().upper(),
            cantidad_atenciones=datos.cantidad_atenciones,
        )
    )
    db.add(
        LogAuditoria(
            id_usuario=usuario_actual.id_usuario,
            accion="CARGA_EXTRASISTEMA",
            payload_json={
                "usuario_rut": usuario_actual.rut,
                "mes": datos.mes.strip(),
                "anio": datos.anio,
                "meta_asociada": datos.meta_asociada.strip().upper(),
                "cantidad_atenciones": datos.cantidad_atenciones,
                "timestamp": datetime.now(timezone.utc).isoformat(),
            },
        )
    )
    db.commit()
    return {"mensaje": "Atenciones extrasistema registradas correctamente"}


def _resolver_config_indicador(
    db: Session,
    codigo_indicador: str,
    celda_pob: Optional[str],
    celda_comp: Optional[str],
    nombre_hoja: Optional[str],
    meta_esperada_pct: Optional[float],
    usar_piv_oficial: Optional[bool],
) -> dict:
    codigo_norm = codigo_indicador.strip().upper()
    config_bd = (
        db.query(ConfigIndicadorMeta)
        .filter(
            func.upper(ConfigIndicadorMeta.codigo) == codigo_norm,
            ConfigIndicadorMeta.activo == True,
        )
        .first()
    )

    if config_bd:
        piv_custom = config_bd.filtro_piv.get("parametro") if isinstance(config_bd.filtro_piv, dict) else None
        return {
            "codigo_indicador": codigo_norm,
            "serie_rem": config_bd.serie_rem,
            "area_programa": config_bd.area_programa,
            "nombre_hoja": nombre_hoja.strip() if nombre_hoja else config_bd.hoja_excel,
            "celda_comp": celda_comp.strip() if celda_comp else config_bd.celda_numerador,
            "celda_pob": celda_pob.strip() if celda_pob else config_bd.celda_denominador,
            "formula_numerador": None if celda_comp else config_bd.formula_numerador,
            "formula_denominador": None if celda_pob else config_bd.formula_denominador,
            "factor_multiplicador": float(config_bd.factor_multiplicador or 100.0),
            "usar_piv_oficial": (
                usar_piv_oficial
                if usar_piv_oficial is not None
                else (config_bd.origen_denominador == "PIV_MENSUAL")
            ),
            "incluye_extrasistema": config_bd.incluye_extrasistema,
            "meta_esperada_pct": meta_esperada_pct if meta_esperada_pct is not None else float(config_bd.meta_anual),
            "instrumento": config_bd.instrumento,
            "tipo_cumplimiento": config_bd.tipo_cumplimiento or "PROGRESIVO",
            "meses_corte": config_bd.meses_corte or [4, 7, 10, 12],
            "metas_corte": config_bd.metas_corte or {},
            "parametro_piv_custom": piv_custom,
        }

    if not celda_comp or (not usar_piv_oficial and not celda_pob):
        raise HTTPException(
            status_code=404,
            detail=f"El indicador '{codigo_norm}' no está parametrizado en cfg_indicador_meta y faltan celdas en la petición.",
        )

    return {
        "codigo_indicador": codigo_norm,
        "serie_rem": "SERIE_A",
        "area_programa": "Transversal",
        "nombre_hoja": nombre_hoja.strip() if nombre_hoja else None,
        "celda_comp": celda_comp.strip(),
        "celda_pob": celda_pob.strip() if celda_pob else None,
        "formula_numerador": None,
        "formula_denominador": None,
        "factor_multiplicador": 100.0,
        "usar_piv_oficial": bool(usar_piv_oficial),
        "incluye_extrasistema": True,
        "meta_esperada_pct": meta_esperada_pct if meta_esperada_pct is not None else 80.0,
        "instrumento": "IAAPS",
        "tipo_cumplimiento": "PROGRESIVO",
        "meses_corte": [4, 7, 10, 12],
        "metas_corte": {},
        "parametro_piv_custom": None,
    }


def _persistir_resultado_indicador(
    db: Session,
    *,
    codigo_norm: str,
    serie_rem: str,
    area_programa: str,
    mes: str,
    anio: int,
    version: int,
    nombre_archivo: Optional[str],
    datos: dict,
    usuario_id: int,
    motivo_reemplazo: Optional[str] = None,
) -> Optional[float]:
    mes_num = normalizar_mes_numero(mes)

    db.add(
        TablaRemMensual(
            codigo_indicador=codigo_norm,
            serie_rem=serie_rem,
            mes=mes.strip(),
            mes_numero=mes_num,
            anio=anio,
            version=version,
            nombre_archivo=nombre_archivo,
            sha256_archivo=datos["sha256_archivo"],
            hoja_excel=datos["hoja_procesada"],
            celda_referencia=datos["celdas_utilizadas"]["celda_comp"],
            valor_obtenido=datos["pacientes_compensados_total"],
            estado="VIGENTE",
            motivo_reemplazo=motivo_reemplazo,
            id_usuario_carga=usuario_id,
        )
    )

    iaaps_existente = (
        db.query(TablaContinuidadIAAPS)
        .filter(
            func.lower(TablaContinuidadIAAPS.mes) == mes.strip().lower(),
            TablaContinuidadIAAPS.anio == anio,
            func.upper(TablaContinuidadIAAPS.codigo_indicador) == codigo_norm,
        )
        .first()
    )
    pct_anterior = float(iaaps_existente.porcentaje_obtenido) if iaaps_existente else None

    if iaaps_existente:
        iaaps_existente.instrumento = datos["instrumento"]
        iaaps_existente.area_programa = area_programa
        iaaps_existente.mes_numero = mes_num
        iaaps_existente.numerador_final = datos["pacientes_compensados_total"]
        iaaps_existente.denominador_final = datos["denominador_final"]
        iaaps_existente.porcentaje_obtenido = datos["cumplimiento_porcentual"]
        iaaps_existente.meta_exigida = datos["meta_esperada_pct"]
        iaaps_existente.brecha_prestaciones = datos["pacientes_faltantes"]
        iaaps_existente.estado_cumplimiento = datos["estado_meta"]
    else:
        db.add(
            TablaContinuidadIAAPS(
                codigo_indicador=codigo_norm,
                instrumento=datos["instrumento"],
                area_programa=area_programa,
                mes=mes.strip(),
                mes_numero=mes_num,
                anio=anio,
                numerador_final=datos["pacientes_compensados_total"],
                denominador_final=datos["denominador_final"],
                porcentaje_obtenido=datos["cumplimiento_porcentual"],
                meta_exigida=datos["meta_esperada_pct"],
                brecha_prestaciones=datos["pacientes_faltantes"],
                estado_cumplimiento=datos["estado_meta"],
            )
        )

    return pct_anterior


@router.post("/carga", status_code=status.HTTP_201_CREATED)
async def cargar_archivo(
    archivo: UploadFile = File(...),
    mes: str = Form("Octubre"),
    anio: int = Form(2026),
    codigo_indicador: str = Form("IAAPS_DM2"),
    celda_pob: Optional[str] = Form(None),
    celda_comp: Optional[str] = Form(None),
    nombre_hoja: Optional[str] = Form(None),
    meta_esperada_pct: Optional[float] = Form(None),
    usar_piv_oficial: Optional[bool] = Form(None),
    db: Session = Depends(get_db),
    usuario_actual: Usuario = Depends(requerir_roles([3, 4])),
):
    codigo_norm = codigo_indicador.strip().upper()
    carga_vigente = (
        db.query(TablaRemMensual)
        .filter(
            func.lower(TablaRemMensual.mes) == mes.strip().lower(),
            TablaRemMensual.anio == anio,
            func.upper(TablaRemMensual.codigo_indicador) == codigo_norm,
            TablaRemMensual.estado == "VIGENTE",
        )
        .first()
    )
    if carga_vigente:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                f"Ya existe una carga VIGENTE (v{carga_vigente.version}) para {codigo_norm} en {mes} {anio}. "
                f"Use PUT /api/rem/cargas/reemplazar para rectificarla."
            ),
        )

    params = _resolver_config_indicador(
        db=db,
        codigo_indicador=codigo_norm,
        celda_pob=celda_pob,
        celda_comp=celda_comp,
        nombre_hoja=nombre_hoja,
        meta_esperada_pct=meta_esperada_pct,
        usar_piv_oficial=usar_piv_oficial,
    )

    datos = await procesar_planilla_rem(
        archivo=archivo,
        celda_pob=params["celda_pob"],
        celda_comp=params["celda_comp"],
        nombre_hoja=params["nombre_hoja"],
        mes=mes,
        anio=anio,
        codigo_indicador=params["codigo_indicador"],
        meta_esperada_pct=params["meta_esperada_pct"],
        usar_piv_oficial=params["usar_piv_oficial"],
        incluye_extrasistema=params["incluye_extrasistema"],
        instrumento=params["instrumento"],
        tipo_cumplimiento=params["tipo_cumplimiento"],
        meses_corte=params["meses_corte"],
        metas_corte=params["metas_corte"],
        formula_numerador=params["formula_numerador"],
        formula_denominador=params["formula_denominador"],
        factor_multiplicador=params["factor_multiplicador"],
        parametro_piv_custom=params["parametro_piv_custom"],
        db=db,
    )

    try:
        _persistir_resultado_indicador(
            db,
            codigo_norm=codigo_norm,
            serie_rem=params["serie_rem"],
            area_programa=params["area_programa"],
            mes=mes,
            anio=anio,
            version=1,
            nombre_archivo=archivo.filename,
            datos=datos,
            usuario_id=usuario_actual.id_usuario,
        )

        db.add(
            LogAuditoria(
                id_usuario=usuario_actual.id_usuario,
                accion="CARGA_REM_IAAPS",
                payload_json={
                    "usuario_rut": usuario_actual.rut,
                    "archivo": archivo.filename,
                    "sha256": datos["sha256_archivo"],
                    "version": 1,
                    "hoja_excel": datos["hoja_procesada"],
                    "periodo": {"mes": mes.strip(), "anio": anio},
                    "codigo_indicador": codigo_norm,
                    "celdas_parametrizadas": datos["celdas_utilizadas"],
                    "resultados": datos,
                    "timestamp": datetime.now(timezone.utc).isoformat(),
                },
            )
        )
        db.commit()

        return {"mensaje": "Carga y cálculo exitoso", "version": 1, "data": datos}
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Error de BD: {str(e)}")


@router.post("/carga-serie", status_code=status.HTTP_201_CREATED)
async def cargar_planilla_serie_completa(
    archivo: UploadFile = File(...),
    mes: str = Form(...),
    anio: int = Form(2026),
    db: Session = Depends(get_db),
    usuario_actual: Usuario = Depends(requerir_roles([3, 4])),
):
    contenido = await archivo.read()
    workbook, sha256_archivo = abrir_workbook_desde_bytes(contenido, archivo.filename)

    try:
        claves_hojas = {_clave_normalizada_hoja(h) for h in workbook.sheetnames}
        indicadores = (
            db.query(ConfigIndicadorMeta)
            .filter(ConfigIndicadorMeta.activo == True, ConfigIndicadorMeta.anio == anio)
            .all()
        )
        compatibles = [i for i in indicadores if _clave_normalizada_hoja(i.hoja_excel) in claves_hojas]

        if not compatibles:
            raise HTTPException(
                status_code=400,
                detail=(
                    f"Ningún indicador activo coincide con las hojas de este archivo "
                    f"({', '.join(workbook.sheetnames)})."
                ),
            )

        resultados_procesados = []
        for ind in compatibles:
            ya_vigente = (
                db.query(TablaRemMensual)
                .filter(
                    func.lower(TablaRemMensual.mes) == mes.strip().lower(),
                    TablaRemMensual.anio == anio,
                    func.upper(TablaRemMensual.codigo_indicador) == ind.codigo.upper(),
                    TablaRemMensual.estado == "VIGENTE",
                )
                .first()
            )
            if ya_vigente:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail=(
                        f"El indicador {ind.codigo} ya tiene carga VIGENTE en {mes} {anio}. "
                        f"Use PUT /api/rem/cargas/reemplazar-serie para rectificar."
                    ),
                )

            piv_custom = ind.filtro_piv.get("parametro") if isinstance(ind.filtro_piv, dict) else None
            datos = evaluar_indicador_en_workbook(
                workbook=workbook,
                sha256_archivo=sha256_archivo,
                hoja_excel=ind.hoja_excel,
                celda_pob=ind.celda_denominador,
                celda_comp=ind.celda_numerador,
                formula_numerador=ind.formula_numerador,
                formula_denominador=ind.formula_denominador,
                origen_denominador=ind.origen_denominador,
                factor_multiplicador=float(ind.factor_multiplicador or 100.0),
                mes=mes,
                anio=anio,
                codigo_indicador=ind.codigo,
                meta_esperada_pct=float(ind.meta_anual),
                incluye_extrasistema=ind.incluye_extrasistema,
                instrumento=ind.instrumento,
                tipo_cumplimiento=ind.tipo_cumplimiento or "PROGRESIVO",
                meses_corte=ind.meses_corte or [4, 7, 10, 12],
                metas_corte=ind.metas_corte or {},
                parametro_piv_custom=piv_custom,
                db=db,
            )
            _persistir_resultado_indicador(
                db,
                codigo_norm=ind.codigo.upper(),
                serie_rem=ind.serie_rem,
                area_programa=ind.area_programa,
                mes=mes,
                anio=anio,
                version=1,
                nombre_archivo=archivo.filename,
                datos=datos,
                usuario_id=usuario_actual.id_usuario,
            )
            resultados_procesados.append(datos)

        db.add(
            LogAuditoria(
                id_usuario=usuario_actual.id_usuario,
                accion="CARGA_SERIE_REM_MASIVA",
                payload_json={
                    "usuario_rut": usuario_actual.rut,
                    "archivo": archivo.filename,
                    "sha256": sha256_archivo,
                    "periodo": {"mes": mes.strip(), "anio": anio},
                    "indicadores_procesados": [r["codigo_indicador"] for r in resultados_procesados],
                    "timestamp": datetime.now(timezone.utc).isoformat(),
                },
            )
        )
        db.commit()

        return {
            "mensaje": f"Se procesaron {len(resultados_procesados)} indicadores desde {archivo.filename}",
            "periodo": {"mes": mes.strip(), "anio": anio},
            "resultados": resultados_procesados,
        }
    except HTTPException:
        db.rollback()
        raise
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Error al procesar serie REM: {str(e)}")
    finally:
        workbook.close()


@router.put("/cargas/reemplazar", status_code=status.HTTP_200_OK)
async def reemplazar_carga_rem(
    archivo: UploadFile = File(...),
    mes: str = Form(...),
    anio: int = Form(...),
    codigo_indicador: str = Form(...),
    motivo: str = Form(..., min_length=5, max_length=500),
    celda_pob: Optional[str] = Form(None),
    celda_comp: Optional[str] = Form(None),
    nombre_hoja: Optional[str] = Form(None),
    meta_esperada_pct: Optional[float] = Form(None),
    usar_piv_oficial: Optional[bool] = Form(None),
    db: Session = Depends(get_db),
    usuario_actual: Usuario = Depends(requerir_roles([3, 4])),
):
    codigo_norm = codigo_indicador.strip().upper()
    carga_anterior = (
        db.query(TablaRemMensual)
        .filter(
            func.lower(TablaRemMensual.mes) == mes.strip().lower(),
            TablaRemMensual.anio == anio,
            func.upper(TablaRemMensual.codigo_indicador) == codigo_norm,
            TablaRemMensual.estado == "VIGENTE",
        )
        .with_for_update()
        .first()
    )

    if not carga_anterior:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"No existe una carga VIGENTE para {codigo_norm} en {mes} {anio} para reemplazar.",
        )

    params = _resolver_config_indicador(
        db=db,
        codigo_indicador=codigo_norm,
        celda_pob=celda_pob,
        celda_comp=celda_comp,
        nombre_hoja=nombre_hoja,
        meta_esperada_pct=meta_esperada_pct,
        usar_piv_oficial=usar_piv_oficial,
    )

    datos = await procesar_planilla_rem(
        archivo=archivo,
        celda_pob=params["celda_pob"],
        celda_comp=params["celda_comp"],
        nombre_hoja=params["nombre_hoja"],
        mes=mes,
        anio=anio,
        codigo_indicador=params["codigo_indicador"],
        meta_esperada_pct=params["meta_esperada_pct"],
        usar_piv_oficial=params["usar_piv_oficial"],
        incluye_extrasistema=params["incluye_extrasistema"],
        instrumento=params["instrumento"],
        tipo_cumplimiento=params["tipo_cumplimiento"],
        meses_corte=params["meses_corte"],
        metas_corte=params["metas_corte"],
        formula_numerador=params["formula_numerador"],
        formula_denominador=params["formula_denominador"],
        factor_multiplicador=params["factor_multiplicador"],
        parametro_piv_custom=params["parametro_piv_custom"],
        db=db,
    )

    try:
        nueva_version = (carga_anterior.version or 1) + 1
        valor_anterior = float(carga_anterior.valor_obtenido or 0)
        carga_anterior.estado = "REEMPLAZADA"

        pct_anterior = _persistir_resultado_indicador(
            db,
            codigo_norm=codigo_norm,
            serie_rem=params["serie_rem"],
            area_programa=params["area_programa"],
            mes=mes,
            anio=anio,
            version=nueva_version,
            nombre_archivo=archivo.filename,
            datos=datos,
            usuario_id=usuario_actual.id_usuario,
            motivo_reemplazo=motivo.strip(),
        )

        db.add(
            LogAuditoria(
                id_usuario=usuario_actual.id_usuario,
                accion="REEMPLAZO_CARGA_REM",
                payload_json={
                    "usuario_rut": usuario_actual.rut,
                    "codigo_indicador": codigo_norm,
                    "periodo": {"mes": mes.strip(), "anio": anio},
                    "motivo": motivo.strip(),
                    "version_anterior": carga_anterior.version,
                    "version_nueva": nueva_version,
                    "archivo_anterior": carga_anterior.nombre_archivo,
                    "archivo_nuevo": archivo.filename,
                    "valor_numerador_anterior": valor_anterior,
                    "valor_numerador_nuevo": datos["pacientes_compensados_total"],
                    "cumplimiento_anterior": pct_anterior,
                    "cumplimiento_nuevo": datos["cumplimiento_porcentual"],
                    "resultados": datos,
                    "timestamp": datetime.now(timezone.utc).isoformat(),
                },
            )
        )
        db.commit()

        return {
            "mensaje": f"Planilla reemplazada exitosamente (v{nueva_version})",
            "version": nueva_version,
            "cumplimiento_anterior": pct_anterior,
            "data": datos,
        }
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Error al reemplazar carga en BD: {str(e)}")


@router.put("/cargas/reemplazar-serie", status_code=status.HTTP_200_OK)
async def reemplazar_planilla_serie_completa(
    archivo: UploadFile = File(...),
    mes: str = Form(...),
    anio: int = Form(2026),
    motivo: str = Form(..., min_length=5, max_length=500),
    db: Session = Depends(get_db),
    usuario_actual: Usuario = Depends(requerir_roles([3, 4])),
):
    contenido = await archivo.read()
    workbook, sha256_archivo = abrir_workbook_desde_bytes(contenido, archivo.filename)

    try:
        claves_hojas = {_clave_normalizada_hoja(h) for h in workbook.sheetnames}
        indicadores = (
            db.query(ConfigIndicadorMeta)
            .filter(ConfigIndicadorMeta.activo == True, ConfigIndicadorMeta.anio == anio)
            .all()
        )
        compatibles = [i for i in indicadores if _clave_normalizada_hoja(i.hoja_excel) in claves_hojas]

        if not compatibles:
            raise HTTPException(
                status_code=400,
                detail=f"Ningún indicador activo coincide con las hojas de {archivo.filename}.",
            )

        reemplazados = []
        for ind in compatibles:
            carga_ant = (
                db.query(TablaRemMensual)
                .filter(
                    func.lower(TablaRemMensual.mes) == mes.strip().lower(),
                    TablaRemMensual.anio == anio,
                    func.upper(TablaRemMensual.codigo_indicador) == ind.codigo.upper(),
                    TablaRemMensual.estado == "VIGENTE",
                )
                .with_for_update()
                .first()
            )
            nueva_ver = (carga_ant.version + 1) if carga_ant else 1
            if carga_ant:
                carga_ant.estado = "REEMPLAZADA"

            piv_custom = ind.filtro_piv.get("parametro") if isinstance(ind.filtro_piv, dict) else None
            datos = evaluar_indicador_en_workbook(
                workbook=workbook,
                sha256_archivo=sha256_archivo,
                hoja_excel=ind.hoja_excel,
                celda_pob=ind.celda_denominador,
                celda_comp=ind.celda_numerador,
                formula_numerador=ind.formula_numerador,
                formula_denominador=ind.formula_denominador,
                origen_denominador=ind.origen_denominador,
                factor_multiplicador=float(ind.factor_multiplicador or 100.0),
                mes=mes,
                anio=anio,
                codigo_indicador=ind.codigo,
                meta_esperada_pct=float(ind.meta_anual),
                incluye_extrasistema=ind.incluye_extrasistema,
                instrumento=ind.instrumento,
                tipo_cumplimiento=ind.tipo_cumplimiento or "PROGRESIVO",
                meses_corte=ind.meses_corte or [4, 7, 10, 12],
                metas_corte=ind.metas_corte or {},
                parametro_piv_custom=piv_custom,
                db=db,
            )
            pct_ant = _persistir_resultado_indicador(
                db,
                codigo_norm=ind.codigo.upper(),
                serie_rem=ind.serie_rem,
                area_programa=ind.area_programa,
                mes=mes,
                anio=anio,
                version=nueva_ver,
                nombre_archivo=archivo.filename,
                datos=datos,
                usuario_id=usuario_actual.id_usuario,
                motivo_reemplazo=motivo.strip(),
            )
            reemplazados.append({
                "codigo_indicador": ind.codigo,
                "version": nueva_ver,
                "cumplimiento_anterior": pct_ant,
                "cumplimiento_nuevo": datos["cumplimiento_porcentual"],
                "estado_meta": datos["estado_meta"],
            })

        db.add(
            LogAuditoria(
                id_usuario=usuario_actual.id_usuario,
                accion="REEMPLAZO_SERIE_REM_MASIVA",
                payload_json={
                    "usuario_rut": usuario_actual.rut,
                    "archivo": archivo.filename,
                    "sha256": sha256_archivo,
                    "periodo": {"mes": mes.strip(), "anio": anio},
                    "motivo": motivo.strip(),
                    "detalle_indicadores": reemplazados,
                    "timestamp": datetime.now(timezone.utc).isoformat(),
                },
            )
        )
        db.commit()

        return {
            "mensaje": f"Serie rectificada procesada ({len(reemplazados)} indicadores actualizados)",
            "periodo": {"mes": mes.strip(), "anio": anio},
            "reemplazados": reemplazados,
        }
    except HTTPException:
        db.rollback()
        raise
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Error al reemplazar serie REM: {str(e)}")
    finally:
        workbook.close()


@router.get("/resumen")
def obtener_resumen_metas(
    mes: Optional[str] = None,
    mes_inicio: Optional[str] = None,
    mes_fin: Optional[str] = None,
    anio: Optional[int] = None,
    area_programa: Optional[str] = None,
    instrumento: Optional[str] = None,
    solo_vigentes: bool = True,
    db: Session = Depends(get_db),
    usuario_actual: Usuario = Depends(obtener_usuario_actual),
):
    q_rem = db.query(TablaRemMensual)
    q_iaaps = db.query(TablaContinuidadIAAPS)
    q_piv = db.query(TablaPIV)
    q_extra = db.query(TablaExtrasistema)

    if solo_vigentes:
        q_rem = q_rem.filter(TablaRemMensual.estado == "VIGENTE")

    if usuario_actual.id_rol == 2 and usuario_actual.programa_asignado:
        prog_usuario = usuario_actual.programa_asignado.strip().lower()
        codigos_permitidos = [
            c[0].upper()
            for c in db.query(ConfigIndicadorMeta.codigo)
            .filter(
                or_(
                    func.lower(ConfigIndicadorMeta.area_programa) == prog_usuario,
                    ConfigIndicadorMeta.es_transversal == True,
                )
            )
            .all()
        ]
        q_iaaps = q_iaaps.filter(
            or_(
                func.lower(TablaContinuidadIAAPS.area_programa) == prog_usuario,
                func.lower(TablaContinuidadIAAPS.area_programa) == "transversal",
                func.upper(TablaContinuidadIAAPS.codigo_indicador).in_(codigos_permitidos),
            )
        )
        q_rem = q_rem.filter(func.upper(TablaRemMensual.codigo_indicador).in_(codigos_permitidos))
        q_extra = q_extra.filter(func.upper(TablaExtrasistema.meta_asociada).in_(codigos_permitidos))
    elif area_programa:
        q_iaaps = q_iaaps.filter(func.lower(TablaContinuidadIAAPS.area_programa) == area_programa.strip().lower())

    if instrumento:
        q_iaaps = q_iaaps.filter(func.upper(TablaContinuidadIAAPS.instrumento) == instrumento.strip().upper())

    if mes:
        mes_norm = mes.strip().lower()
        q_rem = q_rem.filter(func.lower(TablaRemMensual.mes) == mes_norm)
        q_iaaps = q_iaaps.filter(func.lower(TablaContinuidadIAAPS.mes) == mes_norm)
        q_piv = q_piv.filter(func.lower(TablaPIV.mes) == mes_norm)
        q_extra = q_extra.filter(func.lower(TablaExtrasistema.mes) == mes_norm)
    elif mes_inicio or mes_fin:
        m_ini = normalizar_mes_numero(mes_inicio) or 1
        m_fin = normalizar_mes_numero(mes_fin) or 12
        q_rem = q_rem.filter(TablaRemMensual.mes_numero >= m_ini, TablaRemMensual.mes_numero <= m_fin)
        q_iaaps = q_iaaps.filter(TablaContinuidadIAAPS.mes_numero >= m_ini, TablaContinuidadIAAPS.mes_numero <= m_fin)

    if anio:
        q_rem = q_rem.filter(TablaRemMensual.anio == anio)
        q_iaaps = q_iaaps.filter(TablaContinuidadIAAPS.anio == anio)
        q_piv = q_piv.filter(TablaPIV.anio == anio)
        q_extra = q_extra.filter(TablaExtrasistema.anio == anio)

    registros_rem = q_rem.order_by(TablaRemMensual.id_rem.desc()).all()
    continuidad_iaaps = q_iaaps.order_by(TablaContinuidadIAAPS.mes_numero.asc(), TablaContinuidadIAAPS.id_cont.asc()).all()
    parametros_piv = q_piv.order_by(TablaPIV.id_piv.desc()).all()
    registros_extrasistema = q_extra.order_by(TablaExtrasistema.id_extra.desc()).all()
    auditoria_reciente = db.query(LogAuditoria).order_by(LogAuditoria.id_log.desc()).limit(50).all()

    distribucion_estados = {"CUMPLIDA": 0, "EN_RIESGO": 0, "NO_CUMPLIDA": 0, "RIESGO_RELIQUIDACION": 0}
    for c in continuidad_iaaps:
        est = c.estado_cumplimiento or "NO_CUMPLIDA"
        distribucion_estados[est] = distribucion_estados.get(est, 0) + 1

    return {
        "registros_rem": [
            {
                "id_rem": r.id_rem,
                "codigo_indicador": r.codigo_indicador,
                "serie_rem": r.serie_rem,
                "mes": r.mes,
                "anio": r.anio,
                "version": r.version,
                "estado": r.estado,
                "nombre_archivo": r.nombre_archivo,
                "hoja_excel": r.hoja_excel,
                "celda_referencia": r.celda_referencia,
                "valor_obtenido": float(r.valor_obtenido) if r.valor_obtenido is not None else 0,
                "motivo_reemplazo": r.motivo_reemplazo,
                "id_usuario_carga": r.id_usuario_carga,
            }
            for r in registros_rem
        ],
        "parametros_piv": [
            {
                "id_piv": p.id_piv,
                "mes": p.mes,
                "anio": p.anio,
                "parametro": p.parametro,
                "valor_obtenido": float(p.valor_obtenido),
            }
            for p in parametros_piv
        ],
        "registros_extrasistema": [
            {
                "id_extra": e.id_extra,
                "mes": e.mes,
                "anio": e.anio,
                "meta_asociada": e.meta_asociada,
                "cantidad_atenciones": e.cantidad_atenciones,
            }
            for e in registros_extrasistema
        ],
        "continuidad_iaaps": [
            {
                "id_cont": c.id_cont,
                "codigo_indicador": c.codigo_indicador,
                "instrumento": c.instrumento,
                "area_programa": c.area_programa,
                "mes": c.mes,
                "mes_numero": c.mes_numero,
                "anio": c.anio,
                "numerador_final": float(c.numerador_final) if c.numerador_final is not None else None,
                "denominador_final": float(c.denominador_final) if c.denominador_final is not None else None,
                "porcentaje_obtenido": float(c.porcentaje_obtenido),
                "meta_exigida": float(c.meta_exigida) if c.meta_exigida is not None else None,
                "brecha_prestaciones": c.brecha_prestaciones,
                "estado_cumplimiento": c.estado_cumplimiento,
            }
            for c in continuidad_iaaps
        ],
        "graficos": {
            "distribucion_estados": distribucion_estados,
            "serie_temporal": [
                {
                    "periodo": f"{c.mes} {c.anio}",
                    "codigo": c.codigo_indicador,
                    "cumplimiento": float(c.porcentaje_obtenido),
                    "meta": float(c.meta_exigida) if c.meta_exigida is not None else 0.0,
                }
                for c in continuidad_iaaps
            ],
        },
        "auditoria_reciente": [
            {
                "id_log": a.id_log,
                "fecha_hora": a.fecha_hora.isoformat() if a.fecha_hora else None,
                "id_usuario": a.id_usuario,
                "accion": a.accion,
                "payload_json": a.payload_json,
            }
            for a in auditoria_reciente
        ],
    }


@router.get("/comparativo")
def obtener_reporte_comparativo_historico(
    anio_actual: int = Query(2026),
    anio_anterior: int = Query(2025),
    mes: Optional[str] = None,
    area_programa: Optional[str] = None,
    db: Session = Depends(get_db),
    usuario_actual: Usuario = Depends(obtener_usuario_actual),
):
    q = db.query(TablaContinuidadIAAPS).filter(
        TablaContinuidadIAAPS.anio.in_([anio_actual, anio_anterior])
    )

    if usuario_actual.id_rol == 2 and usuario_actual.programa_asignado:
        prog_usuario = usuario_actual.programa_asignado.strip().lower()
        q = q.filter(
            or_(
                func.lower(TablaContinuidadIAAPS.area_programa) == prog_usuario,
                func.lower(TablaContinuidadIAAPS.area_programa) == "transversal",
            )
        )
    elif area_programa:
        q = q.filter(func.lower(TablaContinuidadIAAPS.area_programa) == area_programa.strip().lower())

    if mes:
        q = q.filter(func.lower(TablaContinuidadIAAPS.mes) == mes.strip().lower())

    registros = q.all()
    mapa: dict[tuple[str, str], dict] = {}

    for r in registros:
        cod = (r.codigo_indicador or "GENERAL").upper()
        clave = (cod, r.mes)
        if clave not in mapa:
            mapa[clave] = {
                "codigo_indicador": cod,
                "instrumento": r.instrumento,
                "area_programa": r.area_programa,
                "mes": r.mes,
                "mes_numero": r.mes_numero or normalizar_mes_numero(r.mes) or 0,
                "cumplimiento_actual": None,
                "cumplimiento_anterior": None,
                "meta_actual": None,
            }
        if r.anio == anio_actual:
            mapa[clave]["cumplimiento_actual"] = float(r.porcentaje_obtenido)
            mapa[clave]["meta_actual"] = float(r.meta_exigida) if r.meta_exigida is not None else None
        elif r.anio == anio_anterior:
            mapa[clave]["cumplimiento_anterior"] = float(r.porcentaje_obtenido)

    comparaciones = []
    for item in sorted(mapa.values(), key=lambda x: (x["mes_numero"], x["codigo_indicador"])):
        act = item["cumplimiento_actual"]
        ant = item["cumplimiento_anterior"]
        variacion = round(act - ant, 2) if (act is not None and ant is not None) else None
        comparaciones.append({
            **item,
            "anio_actual": anio_actual,
            "anio_anterior": anio_anterior,
            "variacion_porcentual": variacion,
            "tendencia": (
                "MEJORA" if (variacion is not None and variacion > 0)
                else ("DISMINUCION" if (variacion is not None and variacion < 0) else "ESTABLE_O_SIN_HISTORICO")
            ),
        })

    return {
        "anio_actual": anio_actual,
        "anio_anterior": anio_anterior,
        "total_registros": len(comparaciones),
        "comparaciones": comparaciones,
    }


@router.get("/auditoria")
def consultar_auditoria_cambios(
    accion: Optional[str] = None,
    id_usuario: Optional[int] = None,
    limite: int = Query(100, ge=1, le=500),
    db: Session = Depends(get_db),
    usuario_actual: Usuario = Depends(requerir_roles([1, 3, 4])),
):
    q = db.query(LogAuditoria)
    if accion:
        q = q.filter(func.upper(LogAuditoria.accion) == accion.strip().upper())
    if id_usuario:
        q = q.filter(LogAuditoria.id_usuario == id_usuario)

    logs = q.order_by(LogAuditoria.id_log.desc()).limit(limite).all()
    return [
        {
            "id_log": l.id_log,
            "fecha_hora": l.fecha_hora.isoformat() if l.fecha_hora else None,
            "id_usuario": l.id_usuario,
            "accion": l.accion,
            "payload_json": l.payload_json,
        }
        for l in logs
    ]


def _consultar_filas_exportacion(
    db: Session,
    usuario_actual: Usuario,
    anio: Optional[int],
    mes: Optional[str],
    area_programa: Optional[str],
) -> list[TablaContinuidadIAAPS]:
    q = db.query(TablaContinuidadIAAPS)
    if usuario_actual.id_rol == 2 and usuario_actual.programa_asignado:
        prog_usuario = usuario_actual.programa_asignado.strip().lower()
        q = q.filter(
            or_(
                func.lower(TablaContinuidadIAAPS.area_programa) == prog_usuario,
                func.lower(TablaContinuidadIAAPS.area_programa) == "transversal",
            )
        )
    elif area_programa:
        q = q.filter(func.lower(TablaContinuidadIAAPS.area_programa) == area_programa.strip().lower())

    if anio:
        q = q.filter(TablaContinuidadIAAPS.anio == anio)
    if mes:
        q = q.filter(func.lower(TablaContinuidadIAAPS.mes) == mes.strip().lower())

    return q.order_by(
        TablaContinuidadIAAPS.anio.desc(),
        TablaContinuidadIAAPS.mes_numero.asc(),
        TablaContinuidadIAAPS.codigo_indicador.asc(),
    ).all()


@router.get("/exportar/excel")
def exportar_reporte_excel(
    anio: Optional[int] = 2026,
    mes: Optional[str] = None,
    area_programa: Optional[str] = None,
    db: Session = Depends(get_db),
    usuario_actual: Usuario = Depends(obtener_usuario_actual),
):
    registros = _consultar_filas_exportacion(db, usuario_actual, anio, mes, area_programa)

    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "Reporte_Metas_IAAPS"

    ws["A1"] = "CESFAM SANTA ROSA TEMUCO - REPORTE METAS SANITARIAS E IAAPS"
    ws["A1"].font = Font(bold=True, size=13)
    ws["A2"] = f"Generado por: {usuario_actual.nombre} ({usuario_actual.rut}) | Fecha: {datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M UTC')}"

    encabezados = [
        "Código Indicador",
        "Instrumento",
        "Programa / Área",
        "Año",
        "Mes",
        "Numerador Final",
        "Denominador Final",
        "% Cumplimiento",
        "% Meta Exigida",
        "Brecha Prestaciones",
        "Estado",
    ]
    ws.append([])
    ws.append(encabezados)

    header_fill = PatternFill(start_color="1F4E78", end_color="1F4E78", fill_type="solid")
    header_font = Font(bold=True, color="FFFFFF")
    for col_idx in range(1, len(encabezados) + 1):
        cell = ws.cell(row=4, column=col_idx)
        cell.fill = header_fill
        cell.font = header_font
        cell.alignment = Alignment(horizontal="center")

    for r in registros:
        ws.append([
            r.codigo_indicador or "-",
            r.instrumento or "IAAPS",
            r.area_programa or "Transversal",
            r.anio,
            r.mes,
            float(r.numerador_final) if r.numerador_final is not None else 0,
            float(r.denominador_final) if r.denominador_final is not None else 0,
            float(r.porcentaje_obtenido),
            float(r.meta_exigida) if r.meta_exigida is not None else 0,
            r.brecha_prestaciones or 0,
            r.estado_cumplimiento or "-",
        ])

    for col in ws.columns:
        max_len = max(len(str(c.value or "")) for c in col)
        ws.column_dimensions[col[0].column_letter].width = min(max_len + 4, 32)

    stream = io.BytesIO()
    wb.save(stream)
    stream.seek(0)

    nombre_archivo = f"Reporte_Metas_CESFAM_{anio or 'Historico'}.xlsx"
    return StreamingResponse(
        stream,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{nombre_archivo}"'},
    )


@router.get("/exportar/pdf")
def exportar_reporte_pdf(
    anio: Optional[int] = 2026,
    mes: Optional[str] = None,
    area_programa: Optional[str] = None,
    db: Session = Depends(get_db),
    usuario_actual: Usuario = Depends(obtener_usuario_actual),
):
    registros = _consultar_filas_exportacion(db, usuario_actual, anio, mes, area_programa)

    filas = [
        ["CODIGO", "INSTR.", "PROGRAMA", "PERIODO", "CUMPL.%", "META%", "BRECHA", "ESTADO"]
    ]
    for r in registros:
        filas.append([
            (r.codigo_indicador or "-")[:15],
            (r.instrumento or "IAAPS")[:8],
            (r.area_programa or "Transv.")[:13],
            f"{r.mes[:3]}-{r.anio}",
            f"{float(r.porcentaje_obtenido):.2f}%",
            f"{float(r.meta_exigida or 0):.2f}%",
            str(r.brecha_prestaciones or 0),
            (r.estado_cumplimiento or "-")[:18],
        ])

    if len(filas) == 1:
        filas.append(["Sin registros cargados para los filtros seleccionados"])

    pdf_bytes = _generar_pdf_reporte(
        titulo="CESFAM SANTA ROSA TEMUCO - REPORTE METAS SANITARIAS E IAAPS",
        subtitulo=f"Emitido por: {usuario_actual.nombre} | Anio: {anio or 'Todos'} | Mes: {mes or 'Todos'}",
        filas=filas,
    )

    nombre_archivo = f"Reporte_Metas_CESFAM_{anio or 'Historico'}.pdf"
    return StreamingResponse(
        io.BytesIO(pdf_bytes),
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{nombre_archivo}"'},
    )