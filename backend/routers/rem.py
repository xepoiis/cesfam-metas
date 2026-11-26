from datetime import datetime, timezone
from typing import Optional
from fastapi import APIRouter, UploadFile, File, Form, Depends, HTTPException, status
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
from services.motor_calculo import procesar_planilla_rem, validar_coordenada_celda

router = APIRouter(prefix="/api/rem", tags=["Carga REM, Parametrización y Reportes"])


@router.get("/indicadores")
def listar_indicadores_parametrizados(
    anio: Optional[int] = None,
    db: Session = Depends(get_db),
    usuario_actual: Usuario = Depends(obtener_usuario_actual),
):
    """
    Lista las reglas de indicadores parametrizadas (RF-04 / RF-09).
    Si el usuario es Jefe de Programa (Rol 2), filtra solo su programa y los transversales.
    """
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

    indicadores = query.order_by(ConfigIndicadorMeta.id.asc()).all()
    return [
        {
            "id": i.id,
            "id_indicador": i.id,
            "codigo": i.codigo,
            "nombre": i.nombre,
            "instrumento": i.instrumento,
            "area_programa": i.area_programa,
            "es_transversal": i.es_transversal,
            "anio": i.anio,
            "serie_rem": i.serie_rem,
            "hoja_excel": i.hoja_excel,
            "celda_numerador": i.celda_numerador,
            "origen_denominador": i.origen_denominador,
            "celda_denominador": i.celda_denominador,
            "filtro_piv": i.filtro_piv,
            "incluye_extrasistema": i.incluye_extrasistema,
            "meta_anual": float(i.meta_anual),
            "meta_esperada_pct": float(i.meta_anual),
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
    """
    Crea o actualiza la parametrización de un indicador IAAPS o Meta Ley 19.813 (RF-04 y RF-09).
    """
    if datos.origen_denominador == "CELDA_REM" and not datos.celda_denominador:
        raise HTTPException(
            status_code=422,
            detail="Debe indicar 'celda_denominador' cuando origen_denominador es 'CELDA_REM'.",
        )

    celda_num = validar_coordenada_celda(datos.celda_numerador, "numerador")
    celda_den = (
        validar_coordenada_celda(datos.celda_denominador, "denominador")
        if datos.celda_denominador
        else None
    )
    codigo_norm = datos.codigo.strip().upper()

    existente = (
        db.query(ConfigIndicadorMeta)
        .filter(func.upper(ConfigIndicadorMeta.codigo) == codigo_norm)
        .first()
    )

    if existente:
        existente.nombre = datos.nombre.strip()
        existente.instrumento = datos.instrumento
        existente.area_programa = datos.area_programa.strip()
        existente.es_transversal = datos.es_transversal
        existente.anio = datos.anio
        existente.serie_rem = datos.serie_rem.strip().upper()
        existente.hoja_excel = datos.hoja_excel.strip()
        existente.celda_numerador = celda_num
        existente.origen_denominador = datos.origen_denominador
        existente.celda_denominador = celda_den
        existente.filtro_piv = datos.filtro_piv
        existente.incluye_extrasistema = datos.incluye_extrasistema
        existente.meta_anual = datos.meta_anual
        existente.metas_corte = datos.metas_corte
        accion = "ACTUALIZACION_PARAMETRO_META"
    else:
        db.add(
            ConfigIndicadorMeta(
                codigo=codigo_norm,
                nombre=datos.nombre.strip(),
                instrumento=datos.instrumento,
                area_programa=datos.area_programa.strip(),
                es_transversal=datos.es_transversal,
                anio=datos.anio,
                serie_rem=datos.serie_rem.strip().upper(),
                hoja_excel=datos.hoja_excel.strip(),
                celda_numerador=celda_num,
                origen_denominador=datos.origen_denominador,
                celda_denominador=celda_den,
                filtro_piv=datos.filtro_piv,
                incluye_extrasistema=datos.incluye_extrasistema,
                meta_anual=datos.meta_anual,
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
                "nombre": datos.nombre.strip(),
                "meta_anual": datos.meta_anual,
                "metas_corte": datos.metas_corte,
                "hoja_excel": datos.hoja_excel.strip(),
                "celdas": {"numerador": celda_num, "denominador": celda_den},
                "origen_denominador": datos.origen_denominador,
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
    """
    Reemplaza las coordenadas Excel, origen de denominador o cortes IAAPS de un indicador
    registrado en cfg_indicador_meta dejando trazabilidad en log_auditoria.
    """
    ind = db.query(ConfigIndicadorMeta).filter(ConfigIndicadorMeta.id == indicador_id).first()
    if not ind:
        raise HTTPException(status_code=404, detail="Indicador no encontrado en cfg_indicador_meta.")

    if datos.origen_denominador == "CELDA_REM" and not datos.celda_denominador:
        raise HTTPException(
            status_code=422,
            detail="Debe indicar 'celda_denominador' cuando origen_denominador es 'CELDA_REM'.",
        )

    celda_num = validar_coordenada_celda(datos.celda_numerador, "numerador")
    celda_den = (
        validar_coordenada_celda(datos.celda_denominador, "denominador")
        if datos.celda_denominador
        else None
    )

    snapshot_anterior = {
        "instrumento": ind.instrumento,
        "hoja_excel": ind.hoja_excel,
        "celda_numerador": ind.celda_numerador,
        "origen_denominador": ind.origen_denominador,
        "celda_denominador": ind.celda_denominador,
        "filtro_piv": ind.filtro_piv,
        "incluye_extrasistema": ind.incluye_extrasistema,
        "meta_anual": float(ind.meta_anual),
        "metas_corte": ind.metas_corte,
    }

    ind.instrumento = datos.instrumento
    if datos.area_programa:
        ind.area_programa = datos.area_programa.strip()
    if datos.es_transversal is not None:
        ind.es_transversal = datos.es_transversal
    if datos.serie_rem:
        ind.serie_rem = datos.serie_rem.strip().upper()
    ind.hoja_excel = datos.hoja_excel.strip()
    ind.celda_numerador = celda_num
    ind.origen_denominador = datos.origen_denominador
    ind.celda_denominador = celda_den
    ind.filtro_piv = datos.filtro_piv
    ind.incluye_extrasistema = datos.incluye_extrasistema
    ind.meta_anual = datos.meta_anual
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
                    "hoja_excel": ind.hoja_excel,
                    "celda_numerador": ind.celda_numerador,
                    "origen_denominador": ind.origen_denominador,
                    "celda_denominador": ind.celda_denominador,
                    "filtro_piv": ind.filtro_piv,
                    "incluye_extrasistema": ind.incluye_extrasistema,
                    "meta_anual": float(ind.meta_anual),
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
        "celda_denominador": ind.celda_denominador,
        "meta_anual": float(ind.meta_anual),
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
    usuario_actual: Usuario = Depends(requerir_roles([3, 4])),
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
    anio: int,
    celda_pob: Optional[str],
    celda_comp: Optional[str],
    nombre_hoja: Optional[str],
    meta_esperada_pct: Optional[float],
    usar_piv_oficial: Optional[bool],
) -> dict:
    """
    Si el indicador existe en cfg_indicador_meta, toma sus coordenadas y reglas desde BD
    (evitando hardcodeo). Si se envían valores explícitos en el formulario, permite sobreescribirlos.
    """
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
            "nombre_hoja": nombre_hoja.strip() if nombre_hoja else config_bd.hoja_excel,
            "celda_comp": celda_comp.strip() if celda_comp else config_bd.celda_numerador,
            "celda_pob": celda_pob.strip() if celda_pob else config_bd.celda_denominador,
            "usar_piv_oficial": (
                usar_piv_oficial
                if usar_piv_oficial is not None
                else (config_bd.origen_denominador == "PIV_MENSUAL")
            ),
            "incluye_extrasistema": config_bd.incluye_extrasistema,
            "meta_esperada_pct": meta_esperada_pct if meta_esperada_pct is not None else float(config_bd.meta_anual),
            "instrumento": config_bd.instrumento,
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
        "serie_rem": "REM_A",
        "nombre_hoja": (nombre_hoja or "REM_General").strip(),
        "celda_comp": celda_comp.strip(),
        "celda_pob": celda_pob.strip() if celda_pob else None,
        "usar_piv_oficial": bool(usar_piv_oficial),
        "incluye_extrasistema": True,
        "meta_esperada_pct": meta_esperada_pct if meta_esperada_pct is not None else 80.0,
        "instrumento": "IAAPS",
        "metas_corte": {},
        "parametro_piv_custom": None,
    }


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
        anio=anio,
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
        metas_corte=params["metas_corte"],
        parametro_piv_custom=params["parametro_piv_custom"],
        db=db,
    )

    try:
        db.add(
            TablaRemMensual(
                codigo_indicador=codigo_norm,
                serie_rem=params["serie_rem"],
                mes=mes.strip(),
                anio=anio,
                version=1,
                nombre_archivo=archivo.filename,
                sha256_archivo=datos["sha256_archivo"],
                hoja_excel=params["nombre_hoja"],
                celda_referencia=datos["celdas_utilizadas"]["celda_comp"],
                valor_obtenido=datos["pacientes_compensados"],
                estado="VIGENTE",
                id_usuario_carga=usuario_actual.id_usuario,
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
        if iaaps_existente:
            iaaps_existente.porcentaje_obtenido = datos["cumplimiento_porcentual"]
            iaaps_existente.meta_exigida = datos["meta_esperada_pct"]
            iaaps_existente.brecha_prestaciones = datos["pacientes_faltantes"]
            iaaps_existente.estado_cumplimiento = datos["estado_meta"]
        else:
            db.add(
                TablaContinuidadIAAPS(
                    codigo_indicador=codigo_norm,
                    instrumento=params["instrumento"],
                    mes=mes.strip(),
                    anio=anio,
                    porcentaje_obtenido=datos["cumplimiento_porcentual"],
                    meta_exigida=datos["meta_esperada_pct"],
                    brecha_prestaciones=datos["pacientes_faltantes"],
                    estado_cumplimiento=datos["estado_meta"],
                )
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
                    "hoja_excel": params["nombre_hoja"],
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
    """
    Reemplaza una planilla REM rectificada manteniendo versionado histórico (v1 -> v2...),
    recalcula IAAPS / Meta Ley 19.813 con los parámetros vigentes en cfg_indicador_meta
    y deja registro auditable del impacto antes vs. después.
    """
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
        anio=anio,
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
        metas_corte=params["metas_corte"],
        parametro_piv_custom=params["parametro_piv_custom"],
        db=db,
    )

    if carga_anterior.sha256_archivo and carga_anterior.sha256_archivo == datos["sha256_archivo"]:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="El archivo subido es idéntico (mismo SHA-256) a la carga vigente actual.",
        )

    try:
        nueva_version = (carga_anterior.version or 1) + 1
        valor_anterior = carga_anterior.valor_obtenido
        carga_anterior.estado = "REEMPLAZADA"

        db.add(
            TablaRemMensual(
                codigo_indicador=codigo_norm,
                serie_rem=params["serie_rem"],
                mes=mes.strip(),
                anio=anio,
                version=nueva_version,
                nombre_archivo=archivo.filename,
                sha256_archivo=datos["sha256_archivo"],
                hoja_excel=params["nombre_hoja"],
                celda_referencia=datos["celdas_utilizadas"]["celda_comp"],
                valor_obtenido=datos["pacientes_compensados"],
                estado="VIGENTE",
                motivo_reemplazo=motivo.strip(),
                id_usuario_carga=usuario_actual.id_usuario,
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
            iaaps_existente.porcentaje_obtenido = datos["cumplimiento_porcentual"]
            iaaps_existente.meta_exigida = datos["meta_esperada_pct"]
            iaaps_existente.brecha_prestaciones = datos["pacientes_faltantes"]
            iaaps_existente.estado_cumplimiento = datos["estado_meta"]
        else:
            db.add(
                TablaContinuidadIAAPS(
                    codigo_indicador=codigo_norm,
                    instrumento=params["instrumento"],
                    mes=mes.strip(),
                    anio=anio,
                    porcentaje_obtenido=datos["cumplimiento_porcentual"],
                    meta_exigida=datos["meta_esperada_pct"],
                    brecha_prestaciones=datos["pacientes_faltantes"],
                    estado_cumplimiento=datos["estado_meta"],
                )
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
                    "valor_numerador_nuevo": datos["pacientes_compensados"],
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


@router.get("/resumen")
def obtener_resumen_metas(
    mes: Optional[str] = None,
    anio: Optional[int] = None,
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

    if mes:
        mes_norm = mes.strip().lower()
        q_rem = q_rem.filter(func.lower(TablaRemMensual.mes) == mes_norm)
        q_iaaps = q_iaaps.filter(func.lower(TablaContinuidadIAAPS.mes) == mes_norm)
        q_piv = q_piv.filter(func.lower(TablaPIV.mes) == mes_norm)
        q_extra = q_extra.filter(func.lower(TablaExtrasistema.mes) == mes_norm)
    if anio:
        q_rem = q_rem.filter(TablaRemMensual.anio == anio)
        q_iaaps = q_iaaps.filter(TablaContinuidadIAAPS.anio == anio)
        q_piv = q_piv.filter(TablaPIV.anio == anio)
        q_extra = q_extra.filter(TablaExtrasistema.anio == anio)

    registros_rem = q_rem.order_by(TablaRemMensual.id_rem.desc()).all()
    continuidad_iaaps = q_iaaps.order_by(TablaContinuidadIAAPS.id_cont.asc()).all()
    parametros_piv = q_piv.order_by(TablaPIV.id_piv.desc()).all()
    registros_extrasistema = q_extra.order_by(TablaExtrasistema.id_extra.desc()).all()
    auditoria_reciente = (
        db.query(LogAuditoria).order_by(LogAuditoria.id_log.desc()).limit(50).all()
    )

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
                "valor_obtenido": r.valor_obtenido,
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
                "mes": c.mes,
                "anio": c.anio,
                "porcentaje_obtenido": float(c.porcentaje_obtenido),
                "meta_exigida": float(c.meta_exigida) if c.meta_exigida is not None else None,
                "brecha_prestaciones": c.brecha_prestaciones,
                "estado_cumplimiento": c.estado_cumplimiento,
            }
            for c in continuidad_iaaps
        ],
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