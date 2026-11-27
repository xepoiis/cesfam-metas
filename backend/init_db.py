from sqlalchemy import insert, text
from passlib.context import CryptContext
from database import SessionLocal, engine
import models

models.Base.metadata.create_all(bind=engine)
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

sys_roles = models.Base.metadata.tables["sys_roles"]
trn_usuario = models.Base.metadata.tables["trn_usuario"]

db = SessionLocal()

try:
    roles_base = [
        {"id_rol": 1, "nombre_rol": "Directora"},
        {"id_rol": 2, "nombre_rol": "Jefe de Programa"},
        {"id_rol": 3, "nombre_rol": "GDI"},
        {"id_rol": 4, "nombre_rol": "Subdireccion"},
    ]
    for rol in roles_base:
        db.execute(insert(sys_roles).values(**rol))
    db.commit()

    db.execute(text(
        "SELECT setval(pg_get_serial_sequence('sys_roles', 'id_rol'), "
        "COALESCE((SELECT MAX(id_rol) FROM sys_roles), 1), true)"
    ))
    db.commit()

    db.execute(
        insert(trn_usuario).values(
            rut="11.111.111-1",
            nombre="Maycol Fuentes",
            email="gdi@cesfamsantarosa.cl",
            password_hash=pwd_context.hash("Cesfam2026*"),
            activo=True,
            id_rol=3,
        )
    )
    db.commit()
    print("cesfam_db inicializada con roles oficiales e id_rol=3 (GDI).")
finally:
    db.close()