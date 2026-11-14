import io
import openpyxl


def generar_excel_rem_valido(
    nombre_hoja: str = "REM_A01",
    celda_numerador: str = "C12",
    valor_numerador: int | float = 425,
    celda_denominador: str = "D12",
    valor_denominador: int | float = 500,
) -> io.BytesIO:
    """
    Construye una planilla Excel REM válida en memoria usando openpyxl,
    poblando las coordenadas dinámicas especificadas.
    """
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = nombre_hoja

    # Encabezados referenciales simulando estructura REM MINSAL
    ws["A1"] = "SERVICIO DE SALUD ARAUCANIA SUR - CESFAM SANTA ROSA"
    ws["A2"] = f"HOJA ESTADISTICA {nombre_hoja}"
    ws[celda_numerador] = valor_numerador
    ws[celda_denominador] = valor_denominador

    buffer = io.BytesIO()
    wb.save(buffer)
    buffer.seek(0)
    return buffer


def generar_excel_rem_casos_borde(
    nombre_hoja: str = "REM_A01",
    celda_numerador: str = "C12",
    valor_numerador=None,
    celda_denominador: str = "D12",
    valor_denominador=0,
) -> io.BytesIO:
    """
    Construye una planilla Excel REM con celdas vacías (None), textos inválidos
    o denominador en cero para comprobar que el motor no colapse con ZeroDivisionError o TypeError.
    """
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = nombre_hoja

    ws[celda_numerador] = valor_numerador
    ws[celda_denominador] = valor_denominador

    buffer = io.BytesIO()
    wb.save(buffer)
    buffer.seek(0)
    return buffer


def generar_archivo_corrupto() -> io.BytesIO:
    """
    Genera un flujo de bytes inválido con cabecera corrupta para probar
    que el parser rechace archivos dañados de forma controlada.
    """
    buffer = io.BytesIO(b"PK\x03\x04_ARCHIVO_EXCEL_CORRUPTO_NO_VALIDO_CESFAM")
    buffer.seek(0)
    return buffer