from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from database import engine, SessionLocal
import models
from routers import auth, rem

models.Base.metadata.create_all(bind=engine)


def inicializar_datos_base():
    db = SessionLocal()
    try:
        if db.query(models.SysRole).count() == 0:
            roles = [
                models.SysRole(id_rol=1, nombre_rol="Directora"),
                models.SysRole(id_rol=2, nombre_rol="Jefe de Programa"),
                models.SysRole(id_rol=3, nombre_rol="GDI"),
                models.SysRole(id_rol=4, nombre_rol="Subdireccion"),
            ]
            db.add_all(roles)
            db.commit()

        if db.query(models.ConfigIndicadorMeta).count() == 0:
            indicadores_base = [
                models.ConfigIndicadorMeta(
                    codigo="IAAPS_DM2",
                    nombre="Cobertura y Compensación Diabetes Mellitus Tipo 2",
                    instrumento="IAAPS",
                    tipo_cumplimiento="PROGRESIVO",
                    area_programa="Cardiovascular",
                    es_transversal=False,
                    anio=2026,
                    serie_rem="SERIE_P",
                    hoja_excel="P4",
                    celda_numerador="M40",
                    origen_denominador="CELDA_REM",
                    celda_denominador="J25",
                    factor_multiplicador=100.00,
                    incluye_extrasistema=True,
                    meta_anual=80.00,
                    meses_corte=[4, 7, 10, 12],
                    metas_corte={"4": 25.0, "7": 50.0, "10": 75.0, "12": 80.0},
                    activo=True,
                ),
                models.ConfigIndicadorMeta(
                    codigo="IAAPS_EMPAM",
                    nombre="Cobertura Examen de Medicina Preventiva del Adulto Mayor",
                    instrumento="IAAPS",
                    tipo_cumplimiento="PROGRESIVO",
                    area_programa="Adulto Mayor",
                    es_transversal=False,
                    anio=2026,
                    serie_rem="SERIE_A",
                    hoja_excel="A02",
                    celda_numerador="G24",
                    origen_denominador="PIV_MENSUAL",
                    celda_denominador=None,
                    factor_multiplicador=100.00,
                    filtro_piv={"parametro": "IAAPS_EMPAM"},
                    incluye_extrasistema=False,
                    meta_anual=65.00,
                    meses_corte=[4, 7, 10, 12],
                    metas_corte={"4": 18.0, "7": 36.0, "10": 52.0, "12": 65.0},
                    activo=True,
                ),
                models.ConfigIndicadorMeta(
                    codigo="META_19813_DSM",
                    nombre="Evaluación Desarrollo Psicomotor (Serie A03 Sección A.2)",
                    instrumento="META_19813",
                    tipo_cumplimiento="PROGRESIVO",
                    area_programa="Infantil",
                    es_transversal=False,
                    anio=2026,
                    serie_rem="SERIE_A",
                    hoja_excel="A03",
                    celda_numerador="J26",
                    formula_numerador="J26+K26+L26+M26",
                    origen_denominador="CELDA_REM",
                    celda_denominador="D26",
                    factor_multiplicador=100.00,
                    incluye_extrasistema=False,
                    meta_anual=85.00,
                    meses_corte=[4, 7, 10, 12],
                    metas_corte={},
                    activo=True,
                ),
                models.ConfigIndicadorMeta(
                    codigo="META_19813_ODONTO",
                    nombre="Alta Odontológica Total en Adolescentes de 12 años",
                    instrumento="META_19813",
                    tipo_cumplimiento="TOTAL",
                    area_programa="Odontologico",
                    es_transversal=False,
                    anio=2026,
                    serie_rem="SERIE_A",
                    hoja_excel="A09",
                    celda_numerador="K18",
                    origen_denominador="CELDA_REM",
                    celda_denominador="D18",
                    factor_multiplicador=100.00,
                    incluye_extrasistema=True,
                    meta_anual=78.00,
                    meses_corte=[4, 7, 10, 12],
                    metas_corte={},
                    activo=True,
                ),
            ]
            db.add_all(indicadores_base)
            db.commit()
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


inicializar_datos_base()

app = FastAPI(title="API CESFAM Santa Rosa")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(rem.router)


@app.get("/")
def root():
    return {"mensaje": "API CESFAM Operativa con Arquitectura Modular 🚀"}