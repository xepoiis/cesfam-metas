import jwt
import random
import string
from typing import Optional, List
from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends, HTTPException, Header, status
from sqlalchemy.orm import Session
from passlib.context import CryptContext
from pydantic import BaseModel
from database import get_db
from models import Usuario

router = APIRouter(prefix="/api/auth", tags=["Autenticación"])

SECRET_KEY = "Firma_Secreta_CESFAM_2026_Segura_32Bytes"
ALGORITHM = "HS256"
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")


def obtener_usuario_actual(
    authorization: Optional[str] = Header(None),
    db: Session = Depends(get_db),
) -> Usuario:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token de autenticación no proporcionado o formato inválido",
        )

    token = authorization.split(" ", 1)[1].strip()
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        rut_usuario: Optional[str] = payload.get("sub")
        if not rut_usuario:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Token inválido: sujeto no encontrado",
            )
    except jwt.ExpiredSignatureError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="El token ha expirado, inicie sesión nuevamente",
        )
    except jwt.InvalidTokenError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token inválido",
        )

    usuario = db.query(Usuario).filter(Usuario.rut == rut_usuario).first()
    if not usuario or not usuario.activo:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Usuario no válido o inactivo",
        )

    return usuario


def requerir_roles(roles_permitidos: List[int]):
    """
    Dependencia RBAC (RF-02): restringe un endpoint exclusivamente a los
    identificadores de rol autorizados según la matriz institucional.
    """
    def verificador(usuario_actual: Usuario = Depends(obtener_usuario_actual)) -> Usuario:
        if usuario_actual.id_rol not in roles_permitidos:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="No tienes permisos institucionales para realizar esta acción.",
            )
        return usuario_actual

    return verificador


@router.post("/login")
def login(rut: str, password: str, db: Session = Depends(get_db)):
    usuario = db.query(Usuario).filter(Usuario.rut == rut).first()

    if not usuario or not pwd_context.verify(password, usuario.password_hash):
        raise HTTPException(status_code=401, detail="RUT o contraseña incorrectos")

    if not usuario.activo:
        raise HTTPException(status_code=400, detail="Usuario inactivo")

    usuario.ultimo_acceso = datetime.now(timezone.utc)
    db.commit()

    payload = {
        "sub": usuario.rut,
        "nombre": usuario.nombre,
        "id_rol": usuario.id_rol,
        "programa": usuario.programa_asignado,
        "exp": datetime.now(timezone.utc) + timedelta(hours=2),
    }

    token_real = jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM)

    return {
        "access_token": token_real,
        "token_type": "bearer",
        "id_rol": usuario.id_rol,
        "nombre": usuario.nombre,
        "programa_asignado": usuario.programa_asignado,
    }


class ResetPasswordRequest(BaseModel):
    rut: str
    codigo: str
    nueva_password: str


@router.post("/recuperar-password")
def solicitar_codigo(rut: str, db: Session = Depends(get_db)):
    usuario = db.query(Usuario).filter(Usuario.rut == rut).first()
    if not usuario:
        raise HTTPException(status_code=404, detail="Usuario no encontrado")

    codigo = "".join(random.choices(string.digits, k=6))
    usuario.codigo_recuperacion = codigo
    db.commit()

    print(
        f"\n{'='*50}\nSIMULADOR EMAIL CESFAM\nPara: {usuario.email}\n"
        f"Asunto: Código de Recuperación\nTu código de seguridad es: {codigo}\n{'='*50}\n"
    )

    return {"mensaje": "Código enviado al correo asociado"}


@router.post("/reset-password")
def reset_password(datos: ResetPasswordRequest, db: Session = Depends(get_db)):
    usuario = db.query(Usuario).filter(Usuario.rut == datos.rut).first()

    if not usuario or usuario.codigo_recuperacion != datos.codigo:
        raise HTTPException(status_code=400, detail="Código inválido o expirado")

    usuario.password_hash = pwd_context.hash(datos.nueva_password)
    usuario.codigo_recuperacion = None
    db.commit()

    return {"mensaje": "Contraseña actualizada con éxito"}


class UsuarioCreate(BaseModel):
    rut: str
    nombre: str
    email: str
    password: str
    id_rol: int
    programa_asignado: Optional[str] = None


@router.post("/crear-usuario", status_code=status.HTTP_201_CREATED)
def crear_usuario_manual(
    user: UsuarioCreate,
    db: Session = Depends(get_db),
    admin_actual: Usuario = Depends(requerir_roles([3])),
):
    usuario_existente = db.query(Usuario).filter(Usuario.rut == user.rut).first()
    if usuario_existente:
        raise HTTPException(status_code=400, detail="El RUT ya está registrado en el sistema")

    password_segura = user.password[:72]
    hash_password = pwd_context.hash(password_segura)

    nuevo_usuario = Usuario(
        rut=user.rut,
        nombre=user.nombre,
        email=user.email,
        password_hash=hash_password,
        id_rol=user.id_rol,
        programa_asignado=user.programa_asignado,
        activo=True,
    )

    try:
        db.add(nuevo_usuario)
        db.commit()
        return {"mensaje": f"Usuario {user.nombre} creado exitosamente con el rol ID {user.id_rol}"}
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Error al guardar en base de datos: {str(e)}")


@router.patch("/usuarios/{id_usuario}/estado")
def cambiar_estado_usuario(
    id_usuario: int,
    db: Session = Depends(get_db),
    admin_actual: Usuario = Depends(requerir_roles([3])),
):
    usuario = db.query(Usuario).filter(Usuario.id_usuario == id_usuario).first()
    if not usuario:
        raise HTTPException(status_code=404, detail="Usuario no encontrado")
    usuario.activo = not usuario.activo
    db.commit()
    return {"mensaje": "Estado actualizado", "activo": usuario.activo}


@router.get("/usuarios")
def obtener_usuarios(
    db: Session = Depends(get_db),
    admin_actual: Usuario = Depends(requerir_roles([3])),
):
    usuarios = db.query(Usuario).order_by(Usuario.id_usuario.desc()).all()

    return [
        {
            "id": u.id_usuario,
            "rut": u.rut,
            "nombre": u.nombre,
            "email": u.email,
            "id_rol": u.id_rol,
            "programa_asignado": u.programa_asignado,
            "ultimo_acceso": u.ultimo_acceso.isoformat() if u.ultimo_acceso else None,
            "activo": u.activo,
        }
        for u in usuarios
    ]