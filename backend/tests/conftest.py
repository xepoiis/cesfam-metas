import os
import jwt
import pytest
import pytest_asyncio
from datetime import datetime, timedelta, timezone
from httpx import AsyncClient, ASGITransport
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from main import app
from database import Base, get_db
from routers.auth import SECRET_KEY, ALGORITHM, pwd_context
import models

TEST_DATABASE_URL = os.getenv(
    "TEST_DATABASE_URL",
    "postgresql+psycopg2://postgres:cesfam2026@localhost:5432/cesfam_santa_rosa_test"
)

engine_test = create_engine(TEST_DATABASE_URL)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine_test)


@pytest.fixture(scope="function")
def db_session():
    """
    Crea todas las tablas (incluyendo columnas JSONB y Foreign Keys)
    en cesfam_santa_rosa_test antes de cada test y las elimina al finalizar.
    """
    Base.metadata.create_all(bind=engine_test)
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()
        Base.metadata.drop_all(bind=engine_test)


@pytest_asyncio.fixture(scope="function")
async def client(db_session):
    """
    Cliente HTTP asíncrono conectado directamente a la instancia FastAPI,
    reemplazando get_db por la sesión aislada de pruebas.
    """
    def override_get_db():
        try:
            yield db_session
        finally:
            pass

    app.dependency_overrides[get_db] = override_get_db

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://testserver") as ac:
        yield ac

    app.dependency_overrides.clear()


@pytest.fixture(scope="function")
def usuarios_rbac_y_tokens(db_session):
    """
    Inserta los roles en sys_roles y los usuarios base en trn_usuario dejando
    que PostgreSQL avance sus secuencias SERIAL de forma natural (IDs 1 y 2),
    generando sus tokens JWT firmados con PyJWT igual que routers/auth.py.
    """
    rol_admin = models.SysRole(nombre_rol="ADMIN")
    rol_digitador = models.SysRole(nombre_rol="DIGITADOR")
    db_session.add_all([rol_admin, rol_digitador])
    db_session.commit()
    db_session.refresh(rol_admin)
    db_session.refresh(rol_digitador)

    admin_user = models.Usuario(
        rut="11111111-1",
        nombre="Referente Tecnico CESFAM",
        email="admin.cesfam@santarosa.cl",
        password_hash=pwd_context.hash("Admin2026!"),
        activo=True,
        id_rol=rol_admin.id_rol,
    )
    digitador_user = models.Usuario(
        rut="22222222-2",
        nombre="Digitador Estadistica",
        email="digitador.cesfam@santarosa.cl",
        password_hash=pwd_context.hash("Digitador2026!"),
        activo=True,
        id_rol=rol_digitador.id_rol,
    )
    db_session.add_all([admin_user, digitador_user])
    db_session.commit()
    db_session.refresh(admin_user)
    db_session.refresh(digitador_user)

    token_admin = jwt.encode(
        {
            "sub": admin_user.rut,
            "nombre": admin_user.nombre,
            "id_rol": admin_user.id_rol,
            "exp": datetime.now(timezone.utc) + timedelta(hours=2),
        },
        SECRET_KEY,
        algorithm=ALGORITHM,
    )
    token_digitador = jwt.encode(
        {
            "sub": digitador_user.rut,
            "nombre": digitador_user.nombre,
            "id_rol": digitador_user.id_rol,
            "exp": datetime.now(timezone.utc) + timedelta(hours=2),
        },
        SECRET_KEY,
        algorithm=ALGORITHM,
    )

    return {
        "admin": {
            "usuario": admin_user,
            "password_plano": "Admin2026!",
            "headers": {"Authorization": f"Bearer {token_admin}"},
        },
        "digitador": {
            "usuario": digitador_user,
            "password_plano": "Digitador2026!",
            "headers": {"Authorization": f"Bearer {token_digitador}"},
        },
    }