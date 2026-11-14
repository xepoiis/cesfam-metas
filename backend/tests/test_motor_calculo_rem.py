import io
import pytest
from fastapi import UploadFile, HTTPException
from services.motor_calculo import procesar_planilla_rem, calcular_indicador_consolidado
from tests.factories_excel import (
    generar_excel_rem_valido,
    generar_excel_rem_casos_borde,
    generar_archivo_corrupto,
)


def crear_upload_file(nombre_archivo: str, stream: io.BytesIO) -> UploadFile:
    return UploadFile(filename=nombre_archivo, file=stream)


class TestMotorCalculoREM:
    async def test_calculo_iaaps_estandar_exitoso(self):
        excel_stream = generar_excel_rem_valido(
            nombre_hoja="REM_A01",
            celda_numerador="M40",
            valor_numerador=450,
            celda_denominador="J25",
            valor_denominador=500,
        )
        archivo = crear_upload_file("REM_OCTUBRE_2026.xlsx", excel_stream)

        resultado = await procesar_planilla_rem(
            archivo=archivo,
            celda_pob="J25",
            celda_comp="M40",
            nombre_hoja="REM_A01",
            meta_esperada_pct=85.0,
        )

        assert resultado["poblacion_diabetica"] == 500
        assert resultado["pacientes_compensados"] == 450
        assert resultado["cumplimiento_porcentual"] == 90.0
        assert resultado["estado_meta"] == "CUMPLIDA"
        assert resultado["brecha_porcentual"] == 5.0
        assert resultado["pacientes_faltantes"] == 0
        assert resultado["hoja_procesada"] == "REM_A01"

    async def test_calculo_brecha_y_pacientes_faltantes_en_riesgo(self):
        """
        Con 150/200 (75.0%) y meta de 80.0% (objetivo 160 pacientes),
        debe clasificar EN_RIESGO, brecha -5.0% y 10 pacientes faltantes.
        """
        excel_stream = generar_excel_rem_valido(
            nombre_hoja="REM_P04",
            celda_numerador="F24",
            valor_numerador=150,
            celda_denominador="G24",
            valor_denominador=200,
        )
        archivo = crear_upload_file("REM_P04.xlsm", excel_stream)

        resultado = await procesar_planilla_rem(
            archivo=archivo,
            celda_pob="g24",  # valida normalización a mayúsculas
            celda_comp="f24",
            nombre_hoja="REM_P04",
            meta_esperada_pct=80.0,
        )

        assert resultado["cumplimiento_porcentual"] == 75.0
        assert resultado["estado_meta"] == "EN_RIESGO"
        assert resultado["brecha_porcentual"] == -5.0
        assert resultado["pacientes_faltantes"] == 10

    async def test_proteccion_denominador_cero_y_celdas_vacias(self):
        excel_stream = generar_excel_rem_casos_borde(
            nombre_hoja="REM_General",
            celda_numerador="M40",
            valor_numerador=None,
            celda_denominador="J25",
            valor_denominador=0,
        )
        archivo = crear_upload_file("REM_CERO.xlsx", excel_stream)

        resultado = await procesar_planilla_rem(
            archivo=archivo,
            celda_pob="J25",
            celda_comp="M40",
            meta_esperada_pct=80.0,
        )

        assert resultado["poblacion_diabetica"] == 0
        assert resultado["pacientes_compensados"] == 0
        assert resultado["cumplimiento_porcentual"] == 0.0
        assert resultado["estado_meta"] == "NO_CUMPLIDA"

    async def test_sanitizacion_celdas_con_texto_no_numerico(self):
        """
        Garantiza que si el Excel contiene 'S/I' o 'N/A', el motor no falle
        con TypeError y los convierta a 0.0.
        """
        excel_stream = generar_excel_rem_casos_borde(
            nombre_hoja="REM_General",
            celda_numerador="M40",
            valor_numerador="S/I",
            celda_denominador="J25",
            valor_denominador="N/A",
        )
        archivo = crear_upload_file("REM_TEXTO.xlsx", excel_stream)

        resultado = await procesar_planilla_rem(
            archivo=archivo,
            celda_pob="J25",
            celda_comp="M40",
        )

        assert resultado["poblacion_diabetica"] == 0.0
        assert resultado["pacientes_compensados"] == 0
        assert resultado["cumplimiento_porcentual"] == 0.0

    async def test_hoja_inexistente_y_coordenada_invalida_retornan_400(self):
        excel_stream = generar_excel_rem_valido(nombre_hoja="REM_A01")
        archivo_hoja = crear_upload_file("REM_A01.xlsx", excel_stream)

        with pytest.raises(HTTPException) as exc_hoja:
            await procesar_planilla_rem(
                archivo=archivo_hoja,
                celda_pob="J25",
                celda_comp="M40",
                nombre_hoja="HOJA_INEXISTENTE",
            )
        assert exc_hoja.value.status_code == 400
        assert "no existe en la planilla REM" in exc_hoja.value.detail

        excel_stream_2 = generar_excel_rem_valido(nombre_hoja="REM_A01")
        archivo_celda = crear_upload_file("REM_A01.xlsx", excel_stream_2)

        with pytest.raises(HTTPException) as exc_celda:
            await procesar_planilla_rem(
                archivo=archivo_celda,
                celda_pob="CELDA_INVALIDA",
                celda_comp="M40",
                nombre_hoja="REM_A01",
            )
        assert exc_celda.value.status_code == 400
        assert "Coordenada de celda inválida" in exc_celda.value.detail

    async def test_rechazo_extension_y_archivo_corrupto_retornan_400(self):
        archivo_txt = crear_upload_file("NOTAS.txt", io.BytesIO(b"plano"))
        with pytest.raises(HTTPException) as exc_ext:
            await procesar_planilla_rem(archivo=archivo_txt, celda_pob="J25", celda_comp="M40")
        assert exc_ext.value.status_code == 400

        archivo_corrupto = crear_upload_file("DANADO.xlsx", generar_archivo_corrupto())
        with pytest.raises(HTTPException) as exc_corr:
            await procesar_planilla_rem(archivo=archivo_corrupto, celda_pob="J25", celda_comp="M40")
        assert exc_corr.value.status_code == 400
        assert "corrupto o no es legible" in exc_corr.value.detail