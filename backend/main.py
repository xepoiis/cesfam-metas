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
                    area_programa="Cardiovascular",
                    es_transversal=False,
                    anio=2026,
                    serie_rem="REM_P04",
                    hoja_excel="REM_General",
                    celda_numerador="M40",
                    origen_denominador="CELDA_REM",
                    celda_denominador="J25",
                    incluye_extrasistema=True,
                    meta_anual=80.00,
                    metas_corte={"4": 25.0, "7": 50.0, "10": 75.0, "12": 80.0},
                    activo=True,
                ),
                models.ConfigIndicadorMeta(
                    codigo="IAAPS_EMPAM",
                    nombre="Cobertura Examen de Medicina Preventiva del Adulto Mayor",
                    instrumento="IAAPS",
                    area_programa="Adulto Mayor",
                    es_transversal=False,
                    anio=2026,
                    serie_rem="REM_A02",
                    hoja_excel="SECCION_A",
                    celda_numerador="G24",
                    origen_denominador="PIV_MENSUAL",
                    celda_denominador=None,
                    filtro_piv={"parametro": "IAAPS_EMPAM"},
                    incluye_extrasistema=False,
                    meta_anual=65.00,
                    metas_corte={"4": 18.0, "7": 36.0, "10": 52.0, "12": 65.0},
                    activo=True,
                ),
                models.ConfigIndicadorMeta(
                    codigo="META_19813_ODONTO",
                    nombre="Alta Odontológica Total en Adolescentes de 12 años",
                    instrumento="META_19813",
                    area_programa="Odontologico",
                    es_transversal=False,
                    anio=2026,
                    serie_rem="REM_A09",
                    hoja_excel="SECCION_C",
                    celda_numerador="K18",
                    origen_denominador="CELDA_REM",
                    celda_denominador="D18",
                    incluye_extrasistema=True,
                    meta_anual=78.00,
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
    return {"mensaje": "API CESFAM Operativa"}