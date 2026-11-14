import io
import models
from tests.factories_excel import (
    generar_excel_rem_valido,
    generar_archivo_corrupto,
)


class TestIntegracionEndpointsCESFAM:
    async def test_login_y_rechazo_sin_token_en_endpoints_protegidos(
        self, client, usuarios_rbac_y_tokens
    ):
        admin = usuarios_rbac_y_tokens["admin"]["usuario"]
        password_correcta = usuarios_rbac_y_tokens["admin"]["password_plano"]

        resp_ok = await client.post(
            "/api/auth/login",
            params={"rut": admin.rut, "password": password_correcta},
        )
        assert resp_ok.status_code == 200
        assert "access_token" in resp_ok.json()

        # Sin token -> 401 Unauthorized en /api/rem/resumen
        resp_sin_token = await client.get("/api/rem/resumen")
        assert resp_sin_token.status_code == 401

    async def test_flujo_recuperacion_y_reset_password(
        self, client, db_session, usuarios_rbac_y_tokens
    ):
        digitador = usuarios_rbac_y_tokens["digitador"]["usuario"]

        resp_codigo = await client.post(
            "/api/auth/recuperar-password",
            params={"rut": digitador.rut},
        )
        assert resp_codigo.status_code == 200

        db_session.refresh(digitador)
        assert len(digitador.codigo_recuperacion) == 6

        resp_reset = await client.post(
            "/api/auth/reset-password",
            json={
                "rut": digitador.rut,
                "codigo": digitador.codigo_recuperacion,
                "nueva_password": "NuevaClaveCESFAM2026!",
            },
        )
        assert resp_reset.status_code == 200

    async def test_crear_listar_usuarios_y_bloquear_rut_duplicado(
        self, client, usuarios_rbac_y_tokens
    ):
        nuevo_usuario = {
            "rut": "33333333-3",
            "nombre": "Enfermera Encargada IAAPS",
            "email": "iaaps@santarosa.cl",
            "password": "ClaveSegura2026!",
            "id_rol": 2,
        }

        resp_creacion = await client.post("/api/auth/crear-usuario", json=nuevo_usuario)
        assert resp_creacion.status_code == 201

        resp_duplicado = await client.post("/api/auth/crear-usuario", json=nuevo_usuario)
        assert resp_duplicado.status_code == 400

    async def test_cruce_completo_rem_piv_extrasistema_iaaps_y_auditoria(
        self, client, db_session, usuarios_rbac_y_tokens
    ):
        """
        Prueba integral del motor de cálculo del CESFAM Santa Rosa:
        1. Usuario Digitador (id_usuario=2) registra población PIV oficial = 500.
        2. Usuario Digitador registra 30 atenciones en Extrasistema.
        3. Usuario Digitador sube planilla REM_A01 con 420 compensados en celda C12.
        4. El motor suma 420 (REM) + 30 (Extrasistema) = 450 compensados totales
           sobre 500 (PIV oficial) = 90.0% de cumplimiento (CUMPLIDA).
        5. Verifica persistencia en trn_rem_mensual, trn_continuidad_iaaps y log_auditoria
           con id_usuario=2 (extraído del JWT) y endpoint GET /api/rem/resumen.
        """
        headers_digitador = usuarios_rbac_y_tokens["digitador"]["headers"]
        id_digitador = usuarios_rbac_y_tokens["digitador"]["usuario"].id_usuario

        # 1. Registrar población PIV oficial = 500
        resp_piv = await client.post(
            "/api/rem/piv",
            json={
                "mes": "Noviembre",
                "anio": 2026,
                "parametro": "IAAPS_DM2",
                "valor_obtenido": 500,
            },
            headers=headers_digitador,
        )
        assert resp_piv.status_code == 201

        # 2. Registrar 30 atenciones en Extrasistema
        resp_extra = await client.post(
            "/api/rem/extrasistema",
            json={
                "mes": "Noviembre",
                "anio": 2026,
                "meta_asociada": "IAAPS_DM2",
                "cantidad_atenciones": 30,
            },
            headers=headers_digitador,
        )
        assert resp_extra.status_code == 201

        # 3. Subir planilla REM_A01 con 420 compensados en C12
        excel_valido = generar_excel_rem_valido(
            nombre_hoja="REM_A01",
            celda_numerador="C12",
            valor_numerador=420,
            celda_denominador="D12",
            valor_denominador=480,  # Población REM distinta al PIV oficial
        )

        response = await client.post(
            "/api/rem/carga",
            data={
                "celda_pob": "D12",
                "celda_comp": "C12",
                "nombre_hoja": "REM_A01",
                "mes": "Noviembre",
                "anio": 2026,
                "codigo_indicador": "IAAPS_DM2",
                "meta_esperada_pct": 85.0,
                "usar_piv_oficial": "true",
            },
            files={
                "archivo": (
                    "REM_A01_NOVIEMBRE_2026.xlsx",
                    excel_valido,
                    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                )
            },
            headers=headers_digitador,
        )

        assert response.status_code == 201
        data = response.json()["data"]
        assert data["fuente_denominador"] == "PIV_OFICIAL"
        assert data["denominador_final"] == 500.0
        assert data["pacientes_compensados_rem"] == 420.0
        assert data["atenciones_extrasistema"] == 30
        assert data["pacientes_compensados"] == 450
        assert data["cumplimiento_porcentual"] == 90.0
        assert data["estado_meta"] == "CUMPLIDA"

        # 4. Verificar tablas en PostgreSQL y usuario real del JWT
        reg_rem = db_session.query(models.TablaRemMensual).first()
        assert reg_rem.mes == "Noviembre"
        assert reg_rem.hoja_excel == "REM_A01"
        assert reg_rem.valor_obtenido == 450
        assert reg_rem.id_usuario_carga == id_digitador

        reg_iaaps = db_session.query(models.TablaContinuidadIAAPS).first()
        assert reg_iaaps.mes == "Noviembre"
        assert float(reg_iaaps.porcentaje_obtenido) == 90.0

        logs = db_session.query(models.LogAuditoria).all()
        assert len(logs) == 3  # CARGA_PIV + CARGA_EXTRASISTEMA + CARGA_REM_IAAPS
        assert logs[-1].id_usuario == id_digitador
        assert logs[-1].payload_json["resultados"]["cumplimiento_porcentual"] == 90.0

        # 5. Verificar endpoint de resumen para Chart.js
        resp_resumen = await client.get(
            "/api/rem/resumen",
            params={"mes": "Noviembre", "anio": 2026},
            headers=headers_digitador,
        )
        assert resp_resumen.status_code == 200
        resumen = resp_resumen.json()
        assert len(resumen["registros_rem"]) == 1
        assert resumen["continuidad_iaaps"][0]["porcentaje_obtenido"] == 90.0

    async def test_carga_rem_rechaza_archivo_corrupto_sin_ensuciar_bd(
        self, client, db_session, usuarios_rbac_y_tokens
    ):
        headers_admin = usuarios_rbac_y_tokens["admin"]["headers"]

        resp_corrupto = await client.post(
            "/api/rem/carga",
            data={"celda_pob": "D12", "celda_comp": "C12"},
            files={
                "archivo": (
                    "REM_CORRUPTO.xlsx",
                    generar_archivo_corrupto(),
                    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                )
            },
            headers=headers_admin,
        )

        assert resp_corrupto.status_code == 400
        assert db_session.query(models.TablaRemMensual).count() == 0
        assert db_session.query(models.LogAuditoria).count() == 0