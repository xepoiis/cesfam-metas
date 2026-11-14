from datetime import datetime, timezone
from typing import Optional
from fastapi import APIRouter, UploadFile, File, Form, Depends, HTTPException, status
from pydantic import BaseModel, Field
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
from routers.auth import obtener_usuario_actual, requerir_roles
from services.motor_calculo import procesar_planilla_rem, validar_coordenada_celda

router = APIRouter(prefix="/api/rem", tags=["Carga REM, Parametrización y Reportes"])


class IndicadorConfigCreate(BaseModel):
    codigo: str
    nombre: str
    area_programa: str
    es_transversal: bool = False
    formula_tipo: str = "PORCENTAJE_CON_EXTRASISTEMA"
    meta_esperada_pct: float = Field(80.0, ge=0, le=100)
    hoja_excel: str = "REM_General"
    celda_denominador: str = "J25"
    celda_numerador: str = "M40"
    usar_piv_oficial: bool = False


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


@router.get("/indicadores")
def listar_indicadores_parametrizados(
    db: Session = Depends(get_db),
    usuario_actual: Usuario = Depends(obtener_usuario_actual),
):
    """
    Lista las reglas de indicadores parametrizadas (RF-04 / RF-09).
    Si el usuario es Jefe de Programa (Rol 2), filtra solo su programa y los transversales.
    """
    query = db.query(ConfigIndicadorMeta).filter(ConfigIndicadorMeta.activo == True)

    if usuario_actual.id_rol == 2 and usuario_actual.programa_asignado:
        query = query.filter(
            or_(
                func.lower(ConfigIndicadorMeta.area_programa) == usuario_actual.programa_asignado.strip().lower(),
                ConfigIndicadorMeta.es_transversal == True,
            )
        )

    indicadores = query.order_by(ConfigIndicadorMeta.id_indicador.asc()).all()
    return [
        {
            "id_indicador": i.id_indicador,
            "codigo": i.codigo,
            "nombre": i.nombre,
            "area_programa": i.area_programa,
            "es_transversal": i.es_transversal,
            "formula_tipo": i.formula_tipo,
            "meta_esperada_pct": float(i.meta_esperada_pct),
            "hoja_excel": i.hoja_excel,
            "celda_denominador": i.celda_denominador,
            "celda_numerador": i.celda_numerador,
            "usar_piv_oficial": i.usar_piv_oficial,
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
    Crea o actualiza la parametrización de un indicador sanitario (RF-04 y RF-09):
    fórmula, meta porcentual, pestaña REM y celdas dinámicas.
    """
    celda_den = validar_coordenada_celda(datos.celda_denominador, "denominador")
    celda_num = validar_coordenada_celda(datos.celda_numerador, "numerador")
    codigo_norm = datos.codigo.strip().upper()

    existente = (
        db.query(ConfigIndicadorMeta)
        .filter(func.upper(ConfigIndicadorMeta.codigo) == codigo_norm)
        .first()
    )

    if existente:
        existente.nombre = datos.nombre.strip()
        existente.area_programa = datos.area_programa.strip()
        existente.es_transversal = datos.es_transversal
        existente.formula_tipo = datos.formula_tipo.strip()
        existente.meta_esperada_pct = datos.meta_esperada_pct
        existente.hoja_excel = datos.hoja_excel.strip()
        existente.celda_denominador = celda_den
        existente.celda_numerador = celda_num
        existente.usar_piv_oficial = datos.usar_piv_oficial
        accion = "ACTUALIZACION_PARAMETRO_META"
    else:
        nuevo = ConfigIndicadorMeta(
            codigo=codigo_norm,
            nombre=datos.nombre.strip(),
            area_programa=datos.area_programa.strip(),
            es_transversal=datos.es_transversal,
            formula_tipo=datos.formula_tipo.strip(),
            meta_esperada_pct=datos.meta_esperada_pct,
            hoja_excel=datos.hoja_excel.strip(),
            celda_denominador=celda_den,
            celda_numerador=celda_num,
            usar_piv_oficial=datos.usar_piv_oficial,
        )
        db.add(nuevo)
        accion = "CREACION_PARAMETRO_META"

    log = LogAuditoria(
        id_usuario=usuario_actual.id_usuario,
        accion=accion,
        payload_json={
            "usuario_rut": usuario_actual.rut,
            "codigo": codigo_norm,
            "nombre": datos.nombre.strip(),
            "area_programa": datos.area_programa.strip(),
            "meta_esperada_pct": datos.meta_esperada_pct,
            "hoja_excel": datos.hoja_excel.strip(),
            "celdas": {"denominador": celda_den, "numerador": celda_num},
            "timestamp": datetime.now(timezone.utc).isoformat(),
        },
    )
    db.add(log)
    db.commit()

    return {"mensaje": f"Indicador {codigo_norm} parametrizado correctamente", "accion": accion}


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


@router.post("/carga", status_code=status.HTTP_201_CREATED)
async def cargar_archivo(
    celda_pob: str = Form(...),
    celda_comp: str = Form(...),
    archivo: UploadFile = File(...),
    nombre_hoja: str = Form("REM_General"),
    mes: str = Form("Octubre"),
    anio: int = Form(2026),
    codigo_indicador: str = Form("IAAPS_DM2"),
    meta_esperada_pct: float = Form(80.0),
    usar_piv_oficial: bool = Form(False),
    db: Session = Depends(get_db),
    usuario_actual: Usuario = Depends(requerir_roles([3, 4])),
):
    datos = await procesar_planilla_rem(
        archivo=archivo,
        celda_pob=celda_pob,
        celda_comp=celda_comp,
        nombre_hoja=nombre_hoja,
        mes=mes,
        anio=anio,
        codigo_indicador=codigo_indicador,
        meta_esperada_pct=meta_esperada_pct,
        usar_piv_oficial=usar_piv_oficial,
        db=db,
    )

    try:
        db.add(
            TablaRemMensual(
                mes=mes.strip(),
                anio=anio,
                hoja_excel=nombre_hoja.strip(),
                celda_referencia=datos["celdas_utilizadas"]["celda_comp"],
                valor_obtenido=datos["pacientes_compensados"],
                id_usuario_carga=usuario_actual.id_usuario,
            )
        )

        iaaps_existente = (
            db.query(TablaContinuidadIAAPS)
            .filter(
                func.lower(TablaContinuidadIAAPS.mes) == mes.strip().lower(),
                TablaContinuidadIAAPS.anio == anio,
            )
            .first()
        )
        if iaaps_existente:
            iaaps_existente.porcentaje_obtenido = datos["cumplimiento_porcentual"]
        else:
            db.add(
                TablaContinuidadIAAPS(
                    mes=mes.strip(),
                    anio=anio,
                    porcentaje_obtenido=datos["cumplimiento_porcentual"],
                )
            )

        db.add(
            LogAuditoria(
                id_usuario=usuario_actual.id_usuario,
                accion="CARGA_REM_IAAPS",
                payload_json={
                    "usuario_rut": usuario_actual.rut,
                    "archivo": archivo.filename,
                    "hoja_excel": nombre_hoja.strip(),
                    "periodo": {"mes": mes.strip(), "anio": anio},
                    "codigo_indicador": codigo_indicador.strip(),
                    "celdas_parametrizadas": {
                        "poblacion": datos["celdas_utilizadas"]["celda_pob"],
                        "compensados": datos["celdas_utilizadas"]["celda_comp"],
                    },
                    "resultados": datos,
                    "timestamp": datetime.now(timezone.utc).isoformat(),
                },
            )
        )
        db.commit()

        return {"mensaje": "Carga y cálculo exitoso", "data": datos}
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Error de BD: {str(e)}")


@router.get("/resumen")
def obtener_resumen_metas(
    mes: Optional[str] = None,
    anio: Optional[int] = None,
    db: Session = Depends(get_db),
    usuario_actual: Usuario = Depends(obtener_usuario_actual),
):
    q_rem = db.query(TablaRemMensual)
    q_iaaps = db.query(TablaContinuidadIAAPS)
    q_piv = db.query(TablaPIV)
    q_extra = db.query(TablaExtrasistema)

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
                "mes": r.mes,
                "anio": r.anio,
                "hoja_excel": r.hoja_excel,
                "celda_referencia": r.celda_referencia,
                "valor_obtenido": r.valor_obtenido,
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
                "mes": c.mes,
                "anio": c.anio,
                "porcentaje_obtenido": float(c.porcentaje_obtenido),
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