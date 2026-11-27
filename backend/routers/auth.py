import os
from datetime import datetime, timedelta, timezone
from typing import List, Optional
import jwt
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from passlib.context import CryptContext
from pydantic import BaseModel, Field
from sqlalchemy import func
from sqlalchemy.orm import Session

from database import get_db
from models import Usuario, SysRole, LogAuditoria
from schemas import UsuarioCreate, UsuarioLogin, RolUsuario

SECRET_KEY = os.getenv("JWT_SECRET_KEY", "cesfam_santa_rosa_temuco_secret_key_2026")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 480

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/token")

router = APIRouter(prefix="/api/auth", tags=["Autenticación y Gestión de Usuarios"])

MAPA_ROL_NOMBRE_A_ID = {
    RolUsuario.directora: 1,
    RolUsuario.jefe: 2,
    RolUsuario.gestor: 3,
    RolUsuario.subdireccion: 4,
}


def _truncar_password(password: str) -> str:
    return password.encode("utf-8")[:72].decode("utf-8", errors="ignore")


def verificar_password(plain_password: str, hashed_password: str) -> bool:
    return pwd_context.verify(_truncar_password(plain_password), hashed_password)


def hashear_password(password: str) -> str:
    return pwd_context.hash(_truncar_password(password))


def crear_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + (expires_delta or timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES))
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)


def obtener_usuario_actual(
    token: str = Depends(oauth2_scheme),
    db: Session = Depends(get_db),
) -> Usuario:
    credenciales_exc = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="No se pudieron validar las credenciales o el token ha expirado.",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        rut: Optional[str] = payload.get("sub")
        if not rut:
            raise credenciales_exc
    except jwt.PyJWTError:
        raise credenciales_exc

    usuario = db.query(Usuario).filter(func.lower(Usuario.rut) == rut.strip().lower()).first()
    if not usuario or not usuario.activo:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Usuario inactivo o inexistente en el sistema.",
        )
    return usuario


def requerir_roles(roles_permitidos: List[int]):
    def verificador(usuario_actual: Usuario = Depends(obtener_usuario_actual)) -> Usuario:
        if usuario_actual.id_rol not in roles_permitidos:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="No posee permisos institucionales para ejecutar esta operación.",
            )
        return usuario_actual

    return verificador


def _autenticar_usuario(db: Session, rut: str, password: str) -> dict:
    usuario = db.query(Usuario).filter(func.lower(Usuario.rut) == rut.strip().lower()).first()
    if not usuario or not verificar_password(password, usuario.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="RUT o contraseña incorrectos.",
        )
    if not usuario.activo:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="La cuenta se encuentra desactivada. Contacte al Gestor de Información.",
        )

    usuario.ultimo_acceso = datetime.now(timezone.utc)
    rol_obj = db.query(SysRole).filter(SysRole.id_rol == usuario.id_rol).first()
    nombre_rol = rol_obj.nombre_rol if rol_obj else "Desconocido"

    token = crear_access_token(
        data={
            "sub": usuario.rut,
            "id_usuario": usuario.id_usuario,
            "nombre": usuario.nombre,
            "id_rol": usuario.id_rol,
            "rol": nombre_rol,
            "programa_asignado": usuario.programa_asignado,
        }
    )
    db.commit()

    return {
        "access_token": token,
        "token_type": "bearer",
        "usuario": {
            "id_usuario": usuario.id_usuario,
            "rut": usuario.rut,
            "nombre": usuario.nombre,
            "email": usuario.email,
            "id_rol": usuario.id_rol,
            "rol": nombre_rol,
            "programa_asignado": usuario.programa_asignado,
        },
    }


@router.post("/login")
def login_json(datos: UsuarioLogin, db: Session = Depends(get_db)):
    return _autenticar_usuario(db, datos.rut, datos.password)


@router.post("/token")
def login_swagger_oauth2(
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: Session = Depends(get_db),
):
    return _autenticar_usuario(db, form_data.username, form_data.password)


@router.get("/me")
def perfil_actual(
    db: Session = Depends(get_db),
    usuario_actual: Usuario = Depends(obtener_usuario_actual),
):
    rol_obj = db.query(SysRole).filter(SysRole.id_rol == usuario_actual.id_rol).first()
    return {
        "id_usuario": usuario_actual.id_usuario,
        "rut": usuario_actual.rut,
        "nombre": usuario_actual.nombre,
        "email": usuario_actual.email,
        "id_rol": usuario_actual.id_rol,
        "rol": rol_obj.nombre_rol if rol_obj else None,
        "programa_asignado": usuario_actual.programa_asignado,
        "activo": usuario_actual.activo,
    }


@router.post("/crear-usuario", status_code=status.HTTP_201_CREATED)
def crear_usuario(
    datos: UsuarioCreate,
    db: Session = Depends(get_db),
    usuario_actual: Usuario = Depends(requerir_roles([3])),
):
    rut_norm = datos.rut.strip()
    existente = db.query(Usuario).filter(func.lower(Usuario.rut) == rut_norm.lower()).first()
    if existente:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Ya existe un usuario registrado con el RUT {rut_norm}.",
        )

    id_rol = MAPA_ROL_NOMBRE_A_ID[datos.rol]
    nuevo = Usuario(
        rut=rut_norm,
        nombre=datos.nombre.strip(),
        email=datos.email.strip() if datos.email else None,
        password_hash=hashear_password(datos.password),
        id_rol=id_rol,
        programa_asignado=datos.programa_asignado.strip() if datos.programa_asignado else None,
        activo=True,
    )
    db.add(nuevo)
    db.flush()

    db.add(
        LogAuditoria(
            id_usuario=usuario_actual.id_usuario,
            accion="CREACION_USUARIO",
            payload_json={
                "admin_rut": usuario_actual.rut,
                "usuario_creado_id": nuevo.id_usuario,
                "usuario_creado_rut": nuevo.rut,
                "rol_asignado": datos.rol.value,
                "programa_asignado": nuevo.programa_asignado,
                "timestamp": datetime.now(timezone.utc).isoformat(),
            },
        )
    )
    db.commit()
    db.refresh(nuevo)

    return {
        "mensaje": "Usuario creado correctamente",
        "id_usuario": nuevo.id_usuario,
        "rut": nuevo.rut,
        "nombre": nuevo.nombre,
        "rol": datos.rol.value,
        "programa_asignado": nuevo.programa_asignado,
    }


@router.get("/usuarios")
def listar_usuarios(
    db: Session = Depends(get_db),
    usuario_actual: Usuario = Depends(requerir_roles([3])),
):
    usuarios = db.query(Usuario).order_by(Usuario.id_usuario.asc()).all()
    roles_map = {r.id_rol: r.nombre_rol for r in db.query(SysRole).all()}
    return [
        {
            "id_usuario": u.id_usuario,
            "rut": u.rut,
            "nombre": u.nombre,
            "email": u.email,
            "id_rol": u.id_rol,
            "rol": roles_map.get(u.id_rol, "Desconocido"),
            "programa_asignado": u.programa_asignado,
            "activo": u.activo,
            "ultimo_acceso": u.ultimo_acceso.isoformat() if u.ultimo_acceso else None,
        }
        for u in usuarios
    ]


class CambioEstadoUsuario(BaseModel):
    activo: bool


class AsignacionProgramaUsuario(BaseModel):
    programa_asignado: Optional[str] = None


class CambioPasswordUsuario(BaseModel):
    nueva_password: str = Field(..., min_length=6, max_length=128)


@router.patch("/usuarios/{id_usuario}/estado")
def actualizar_estado_usuario(
    id_usuario: int,
    datos: CambioEstadoUsuario,
    db: Session = Depends(get_db),
    usuario_actual: Usuario = Depends(requerir_roles([3])),
):
    objetivo = db.query(Usuario).filter(Usuario.id_usuario == id_usuario).first()
    if not objetivo:
        raise HTTPException(status_code=404, detail="Usuario no encontrado.")

    estado_anterior = objetivo.activo
    objetivo.activo = datos.activo

    db.add(
        LogAuditoria(
            id_usuario=usuario_actual.id_usuario,
            accion="CAMBIO_ESTADO_USUARIO",
            payload_json={
                "admin_rut": usuario_actual.rut,
                "usuario_afectado_rut": objetivo.rut,
                "activo_anterior": estado_anterior,
                "activo_nuevo": datos.activo,
                "timestamp": datetime.now(timezone.utc).isoformat(),
            },
        )
    )
    db.commit()
    return {"mensaje": "Estado actualizado", "rut": objetivo.rut, "activo": objetivo.activo}


@router.patch("/usuarios/{id_usuario}/programa")
def asignar_programa_usuario(
    id_usuario: int,
    datos: AsignacionProgramaUsuario,
    db: Session = Depends(get_db),
    usuario_actual: Usuario = Depends(requerir_roles([3])),
):
    objetivo = db.query(Usuario).filter(Usuario.id_usuario == id_usuario).first()
    if not objetivo:
        raise HTTPException(status_code=404, detail="Usuario no encontrado.")

    prog_anterior = objetivo.programa_asignado
    objetivo.programa_asignado = datos.programa_asignado.strip() if datos.programa_asignado else None

    db.add(
        LogAuditoria(
            id_usuario=usuario_actual.id_usuario,
            accion="ASIGNACION_PROGRAMA_USUARIO",
            payload_json={
                "admin_rut": usuario_actual.rut,
                "usuario_afectado_rut": objetivo.rut,
                "programa_anterior": prog_anterior,
                "programa_nuevo": objetivo.programa_asignado,
                "timestamp": datetime.now(timezone.utc).isoformat(),
            },
        )
    )
    db.commit()
    return {
        "mensaje": "Programa asignado correctamente",
        "rut": objetivo.rut,
        "programa_asignado": objetivo.programa_asignado,
    }


@router.patch("/usuarios/{id_usuario}/password")
def cambiar_password_usuario(
    id_usuario: int,
    datos: CambioPasswordUsuario,
    db: Session = Depends(get_db),
    usuario_actual: Usuario = Depends(requerir_roles([3])),
):
    objetivo = db.query(Usuario).filter(Usuario.id_usuario == id_usuario).first()
    if not objetivo:
        raise HTTPException(status_code=404, detail="Usuario no encontrado.")

    nueva_clave = datos.nueva_password.strip()
    if len(nueva_clave) < 6:
        raise HTTPException(
            status_code=422,
            detail="La contraseña debe tener al menos 6 caracteres.",
        )

    objetivo.password_hash = hashear_password(nueva_clave)

    db.add(
        LogAuditoria(
            id_usuario=usuario_actual.id_usuario,
            accion="CAMBIO_PASSWORD_USUARIO",
            payload_json={
                "admin_rut": usuario_actual.rut,
                "usuario_afectado_id": objetivo.id_usuario,
                "usuario_afectado_rut": objetivo.rut,
                "timestamp": datetime.now(timezone.utc).isoformat(),
            },
        )
    )
    db.commit()
    return {
        "mensaje": f"Contraseña actualizada correctamente para {objetivo.nombre}",
        "rut": objetivo.rut,
    }