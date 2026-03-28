<?php
// MU4.php - BACKEND DEFINITIVO "OLLIE" V5.0
// Tecnología: PDO (Seguro) | Funciones: Login, Registro, Animales, Mercado, Chat, Mapas (REMO).

header('Access-Control-Allow-Origin: *');
header('Content-Type: application/json; charset=utf-8');

// ==========================================
// 1. CONFIGURACIÓN DE BASE DE DATOS
// ==========================================
$host = 'localhost';
$db   = 'sistema_ganadero';
$user = 'root';
$pass = '';

try {
    $pdo = new PDO("mysql:host=$host;dbname=$db;charset=utf8mb4", $user, $pass);
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
} catch (PDOException $e) {
    die(json_encode(["status" => "error", "message" => "Error de conexión BD: " . $e->getMessage()]));
}

// ==========================================
// 2. FUNCIÓN DE SUBIDA DE ARCHIVOS
// ==========================================
function subirArchivo($file, $carpeta) {
    if (!isset($file['name']) || $file['error'] != 0) {
        return '';
    }
    
    // Ruta base (asegúrate de que exista la carpeta 'uploads' junto a este archivo php)
    $directorio = "uploads/$carpeta/";
    
    if (!file_exists($directorio)) {
        mkdir($directorio, 0777, true);
    }
    
    $extension = pathinfo($file['name'], PATHINFO_EXTENSION);
    // Nombre único: tiempo + id único
    $nombreUnico = time() . '_' . uniqid() . '.' . $extension;
    $destino = $directorio . $nombreUnico;

    if (move_uploaded_file($file['tmp_name'], $destino)) {
        return $destino; // Retorna la ruta relativa para guardar en BD
    }
    return '';
}

// ==========================================
// 3. PROCESAMIENTO DE PETICIONES
// ==========================================
$action = $_POST['action'] ?? '';

try {
    switch($action) {

        // --- LOGIN ---
        case 'login':
            $stmt = $pdo->prepare("SELECT * FROM usuarios WHERE usuario = ? AND password = ?");
            $stmt->execute([$_POST['usuario'], $_POST['password']]);
            $user = $stmt->fetch(PDO::FETCH_ASSOC);

            if ($user) {
                if ($user['validado'] == 1) {
                    echo json_encode(["status" => "success", "data" => $user]);
                } else {
                    echo json_encode(["status" => "error", "message" => "Cuenta en revisión por el administrador."]);
                }
            } else {
                echo json_encode(["status" => "error", "message" => "Credenciales incorrectas."]);
            }
            break;

        // --- REGISTRO DE USUARIO COMPLETO ---
        case 'registro_usuario':
            // Por defecto los usuarios normales (ganaderos/vets) entran como NO validados (0)
            $validado = (isset($_POST['es_super_admin']) && $_POST['es_super_admin'] == 1) ? 1 : 0;
            $tipo = $_POST['tipo_registro'];

            // Archivos
            $docIdentidad = isset($_FILES['pdf_identidad']) ? subirArchivo($_FILES['pdf_identidad'], 'usuarios_docs') : '';
            $docPropiedad = isset($_FILES['pdf_propiedad']) ? subirArchivo($_FILES['pdf_propiedad'], 'usuarios_docs') : '';
            $docServicios = isset($_FILES['pdf_servicios']) ? subirArchivo($_FILES['pdf_servicios'], 'usuarios_docs') : ''; 
            $firma1 = isset($_FILES['firma_jefe1']) ? subirArchivo($_FILES['firma_jefe1'], 'firmas_admin') : '';
            $firma2 = isset($_FILES['firma_jefe2']) ? subirArchivo($_FILES['firma_jefe2'], 'firmas_admin') : '';

            $sql = "INSERT INTO usuarios (
                usuario, password, nombre, telefono, fecha_nacimiento, tipo, 
                finca, upp, clave_fiel, doc_identidad, doc_propiedad, doc_servicios, 
                descripcion_profesional, union_id, reporte_creacion, 
                firma_jefe1, firma_jefe2, validado
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)";

            $stmt = $pdo->prepare($sql);
            $stmt->execute([
                $_POST['user'], $_POST['pass'], $_POST['nombre'], $_POST['telefono'] ?? '', $_POST['fecha_nac'], 
                $tipo, $_POST['finca'] ?? '', $_POST['upp'] ?? '', $_POST['clave_fiel'] ?? '',
                $docIdentidad, $docPropiedad, $docServicios, $_POST['desc_prof'] ?? '', 
                $_POST['union_id'] ?? '', $_POST['reporte'] ?? '', $firma1, $firma2, $validado
            ]);

            echo json_encode(["status" => "success", "message" => "Usuario registrado exitosamente"]);
            break;

        // --- ADMINISTRACIÓN ---
        case 'get_pendientes':
            $stmt = $pdo->query("SELECT * FROM usuarios WHERE validado = 0 ORDER BY fecha_registro DESC");
            echo json_encode(["status" => "success", "data" => $stmt->fetchAll(PDO::FETCH_ASSOC)]);
            break;

        case 'aprobar_usuario':
            $stmt = $pdo->prepare("UPDATE usuarios SET validado = 1 WHERE id = ?");
            $stmt->execute([$_POST['id']]);
            echo json_encode(["status" => "success"]);
            break;

        // --- GESTIÓN DE ANIMALES (OLLIE) ---
        case 'registrar_animal':
            $foto = isset($_FILES['foto_animal']) ? subirArchivo($_FILES['foto_animal'], 'animales_fotos') : '';
            $pdf  = isset($_FILES['pdf_animal']) ? subirArchivo($_FILES['pdf_animal'], 'animales_docs') : '';

            try {
                $sql = "INSERT INTO animales (siniiga, nombre, raza, sexo, peso_actual, propietario_id, doc_certificado, foto_url, estado_salud) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Sano')";
                $stmt = $pdo->prepare($sql);
                
                $stmt->execute([
                    $_POST['siniiga'], $_POST['nombre'], $_POST['raza'], $_POST['sexo'], 
                    $_POST['peso'], $_POST['user_id'], $pdf, $foto
                ]);
                echo json_encode(["status" => "success"]);
            } catch (PDOException $e) {
                echo json_encode(["status" => "error", "message" => "Error BD (Posible SINIIGA duplicado): " . $e->getMessage()]);
            }
            break;

        case 'get_mis_animales':
            $stmt = $pdo->prepare("SELECT * FROM animales WHERE propietario_id = ? ORDER BY id DESC");
            $stmt->execute([$_POST['user_id']]);
            echo json_encode(["status" => "success", "data" => $stmt->fetchAll(PDO::FETCH_ASSOC)]);
            break;

        // --- OLLIE HISTORIAL MÉDICO ---
        case 'get_historial':
            $stmt = $pdo->prepare("SELECT * FROM historial_medico WHERE animal_id = ? ORDER BY fecha DESC");
            $stmt->execute([$_POST['animal_id']]);
            echo json_encode(["status" => "success", "data" => $stmt->fetchAll(PDO::FETCH_ASSOC)]);
            break;

        case 'add_evento_medico':
            $pdo->prepare("INSERT INTO historial_medico (animal_id, tipo_evento, descripcion) VALUES (?, ?, ?)")
                ->execute([$_POST['animal_id'], $_POST['tipo'], $_POST['desc']]);
            
            if(isset($_POST['nuevo_estado']) && $_POST['nuevo_estado'] != '') {
                $pdo->prepare("UPDATE animales SET estado_salud = ? WHERE id = ?")
                    ->execute([$_POST['nuevo_estado'], $_POST['animal_id']]);
            }
            echo json_encode(["status" => "success"]);
            break;

        // --- MERCADO ---
        case 'poner_venta':
            $stmt = $pdo->prepare("UPDATE animales SET en_venta = 1, precio_venta = ? WHERE id = ?");
            $stmt->execute([$_POST['precio'], $_POST['animal_id']]);
            echo json_encode(["status" => "success"]);
            break;

        case 'get_mercado':
            $sql = "SELECT a.*, u.nombre as nombre_propietario, u.telefono, u.finca, u.id as id_propietario 
                    FROM animales a 
                    JOIN usuarios u ON a.propietario_id = u.id 
                    WHERE a.en_venta = 1";
            $stmt = $pdo->query($sql);
            echo json_encode(["status" => "success", "data" => $stmt->fetchAll(PDO::FETCH_ASSOC)]);
            break;

        // --- VETERINARIOS Y CALIFICACIONES ---
        case 'get_veterinarios':
            $sql = "SELECT u.id, u.nombre, u.telefono, u.descripcion_profesional, 
                    IFNULL(AVG(v.estrellas), 0) as promedio, COUNT(v.id) as total_votos 
                    FROM usuarios u 
                    LEFT JOIN valoraciones v ON u.id = v.veterinario_id 
                    WHERE u.tipo = 'veterinario' 
                    GROUP BY u.id";
            $stmt = $pdo->query($sql);
            echo json_encode(["status" => "success", "data" => $stmt->fetchAll(PDO::FETCH_ASSOC)]);
            break;

        case 'calificar_vet':
            $stmt = $pdo->prepare("INSERT INTO valoraciones (veterinario_id, ganadero_id, estrellas, comentario) VALUES (?, ?, ?, ?)");
            $stmt->execute([$_POST['vet_id'], $_POST['user_id'], $_POST['stars'], $_POST['comment']]);
            echo json_encode(["status" => "success"]);
            break;

        // --- CHAT Y NOTIFICACIONES OLLIE ---
        case 'chat_get_users':
            $stmt = $pdo->prepare("SELECT id, nombre, tipo FROM usuarios WHERE id != ? ORDER BY nombre ASC");
            $stmt->execute([$_POST['my_id']]);
            echo json_encode(["status" => "success", "data" => $stmt->fetchAll(PDO::FETCH_ASSOC)]);
            break;

        case 'chat_send':
            $stmt = $pdo->prepare("INSERT INTO mensajes (emisor_id, receptor_id, mensaje) VALUES (?, ?, ?)");
            $stmt->execute([$_POST['emisor'], $_POST['receptor'], $_POST['mensaje']]);
            echo json_encode(["status" => "success"]);
            break;

        case 'chat_get':
            $me = $_POST['me'];
            $other = $_POST['other'];
            $pdo->prepare("UPDATE mensajes SET leido = 1 WHERE receptor_id = ? AND emisor_id = ?")->execute([$me, $other]);

            $sql = "SELECT * FROM mensajes 
                    WHERE (emisor_id = ? AND receptor_id = ?) 
                       OR (emisor_id = ? AND receptor_id = ?) 
                    ORDER BY fecha ASC";
            $stmt = $pdo->prepare($sql);
            $stmt->execute([$me, $other, $other, $me]);
            echo json_encode(["status" => "success", "data" => $stmt->fetchAll(PDO::FETCH_ASSOC)]);
            break;

        case 'chat_check_all_notifications':
            $user_id = $_POST['user_id'];
            $is_admin = $_POST['is_admin'] ?? 0;

            $stmt = $pdo->prepare("SELECT COUNT(*) FROM mensajes WHERE receptor_id = ? AND leido = 0");
            $stmt->execute([$user_id]);
            $mensajes_nuevos = $stmt->fetchColumn();

            $usuarios_pendientes = 0;
            if ($is_admin == 1) {
                $stmtAdmin = $pdo->query("SELECT COUNT(*) FROM usuarios WHERE validado = 0");
                $usuarios_pendientes = $stmtAdmin->fetchColumn();
            }
            
            $stmtSalud = $pdo->prepare("SELECT COUNT(*) FROM animales WHERE propietario_id = ? AND estado_salud != 'Sano'");
            $stmtSalud->execute([$user_id]);
            $alertas_salud = $stmtSalud->fetchColumn();

            echo json_encode([
                "status" => "success", 
                "msgs" => $mensajes_nuevos, 
                "pendientes" => $usuarios_pendientes,
                "alarmas_salud" => $alertas_salud
            ]);
            break;

        // --- REMO (Mapas y Guías) ---
        case 'registrar_remo':
            $pdf = isset($_FILES['pdf_guia']) ? subirArchivo($_FILES['pdf_guia'], 'remo_docs') : '';
            $stmt = $pdo->prepare("INSERT INTO remo (usuario_id, animal_id, origen, destino, doc_guia_transito) VALUES (?, ?, ?, ?, ?)");
            $stmt->execute([
                $_POST['user_id'], $_POST['animal_id'], $_POST['origen'], $_POST['destino'], $pdf
            ]);
            echo json_encode(["status" => "success"]);
            break;

        // --- NUEVA ACCIÓN: EXTRACTOR OLLIE V5.0 (AGREGADO PARA QUE FUNCIONE) ---
        case 'extraer_datos_pdf':
            // Guardamos el PDF temporalmente
            $rutaPdf = subirArchivo($_FILES['pdf_file'], 'temp_ocr');

            if ($rutaPdf !== '') {
                // Ejecutamos Python capturando errores (2>&1)
                $comando = "python MU5.py " . escapeshellarg($rutaPdf) . " 2>&1";
                $resultadoPython = shell_exec($comando);

                // IMPORTANTE: Limpiamos la salida y verificamos respuesta
                if ($resultadoPython) {
                    echo trim($resultadoPython);
                } else {
                    echo json_encode(["status" => "error", "message" => "El motor OCR no generó respuesta. Revisa MU5.py"]);
                }
            } else {
                echo json_encode(["status" => "error", "message" => "No se pudo cargar el PDF para procesar."]);
            }
            break;

        default:
            echo json_encode(["status" => "error", "message" => "Acción no válida: " . $action]);
            break;
    }

} catch (Exception $e) {
    echo json_encode(["status" => "error", "message" => "Error del servidor: " . $e->getMessage()]);
}
?>