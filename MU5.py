import sys
import json
import re
import pytesseract
from pdf2image import convert_from_path
import os

# 1. CORRECCIÓN DE SEÑAL: Forzamos la salida en UTF-8 para que PHP 
# reciba los datos sin ruido, especialmente por los acentos.
if sys.platform == "win32":
    import codecs
    sys.stdout = codecs.getwriter('utf-8')(sys.stdout.detach())

# CONFIGURACIÓN DE RUTAS (Mantén estas tal cual están en tu PC de Durango)
pytesseract.pytesseract.tesseract_cmd = r'C:\Program Files\Tesseract-OCR\tesseract.exe'
POPPLER_PATH = r'C:\poppler\poppler-25.12.0\Library\bin'

def analizar_documento(ruta_pdf):
    try:
        # Verificación de seguridad: si el archivo no llegó, avisamos con JSON
        if not os.path.exists(ruta_pdf):
            return {"status": "error", "mensaje": f"Archivo no encontrado en: {ruta_pdf}"}

        # 1. Convertir PDF a imágenes
        paginas = convert_from_path(ruta_pdf, poppler_path=POPPLER_PATH)
        texto_completo = ""
        for pagina in paginas:
            texto_completo += pytesseract.image_to_string(pagina, lang='spa')
        
        # 2. FILTROS DE BÚSQUEDA (Tu lógica original)
        
        # Filtro de UPP
        match_upp = re.search(r'(?:PSG|UPP).{0,5}([A-Z0-9]{10,13})', texto_completo, re.IGNORECASE)
        
        if not match_upp:
            match_upp = re.search(r'([0-9]{9}[A-Z][0-9]{2})', texto_completo)

        # 3. BUSCAR LISTA DE SINIIGAS (10 dígitos)
        todos_los_siniigas = re.findall(r'\b\d{10}\b', texto_completo)
        # Eliminamos duplicados manteniendo el orden
        lista_final_siniigas = list(dict.fromkeys(todos_los_siniigas))

        # Resultado exitoso
        return {
            "status": "success",
            "datos": {
                "upp": match_upp.group(1).strip() if match_upp else "No detectada",
                "total_encontrados": len(lista_final_siniigas),
                "lista_siniiga": lista_final_siniigas
            },
            "mensaje": "Lista procesada con éxito"
        }

    except Exception as e:
        # Si algo truena (como falta de memoria o error de Tesseract), mandamos el error en JSON
        return {"status": "error", "mensaje": str(e)}

if __name__ == "__main__":
    # Verificamos que PHP haya mandado el argumento
    if len(sys.argv) > 1:
        archivo = sys.argv[1]
        resultado = analizar_documento(archivo)
        # IMPORTANTE: Solo imprimimos el JSON final, sin indentaciones extras 
        # para que PHP lo capture de forma limpia.
        print(json.dumps(resultado))
    else:
        # Si se ejecuta sin argumentos, avisamos
        print(json.dumps({"status": "error", "mensaje": "No se proporcionó ruta de archivo."}))