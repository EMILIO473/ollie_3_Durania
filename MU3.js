// MU3.js - Lógica Frontend "OLLIE" V5.0 (DEFINITIVO)
// Integra: Historial Médico, Alarmas LED, Mapas con Ruta, Chat y Admin.

const API = 'MU4.php';
let currentUser = null;       
let currentChatUser = null;   
let map = null;               
let notifInterval = null;     
let chatInterval = null;      
let animalActualId = null; // Para saber a qué vaca le estamos editando el historial

// --- 1. NAVEGACIÓN Y MENÚS ---
function nav(tabId) {
    document.querySelectorAll('.tab').forEach(t => t.classList.add('hidden'));
    document.getElementById(`tab-${tabId}`).classList.remove('hidden');

    if (tabId === 'mis-animales') loadMisAnimales();
    if (tabId === 'mercado') loadMercado();
    if (tabId === 'veterinarios') loadVeterinarios();
    if (tabId === 'remo') initMap();
    if (tabId === 'chat') loadChatUsers();
    if (tabId === 'admin-panel') loadPendientes();
    
    // Agregamos el log para confirmar que entramos al extractor
    if (tabId === 'extractor') console.log("Módulo Extractor IA Activado");
}

function showRegUser() {
    document.getElementById('section-login').classList.add('hidden');
    document.getElementById('section-registro-user').classList.remove('hidden');
}

function showLogin() {
    document.getElementById('section-registro-user').classList.add('hidden');
    document.getElementById('section-login').classList.remove('hidden');
}

function cambiarFormulario(tipo) {
    document.getElementById('campos-ganadero').classList.toggle('hidden', tipo !== 'ganadero');
    document.getElementById('campos-veterinario').classList.toggle('hidden', tipo !== 'veterinario');
}

function toggleModal(id) { 
    document.getElementById(id).classList.toggle('hidden'); 
}

function logout() {
    currentUser = null;
    location.reload(); 
}

// --- 2. LOGIN Y REGISTRO ---
async function login() {
    const user = document.getElementById('log-user').value;
    const pass = document.getElementById('log-pass').value;
    
    const fd = new FormData(); 
    fd.append('action', 'login'); 
    fd.append('usuario', user); 
    fd.append('password', pass);

    try {
        const res = await fetch(API, { method: 'POST', body: fd });
        const json = await res.json();

        if (json.status === 'success') {
            currentUser = json.data;
            
            document.getElementById('section-login').classList.add('hidden');
            document.getElementById('app-container').classList.remove('hidden');
            
            document.getElementById('header-title').innerText = "Sistema Ollie - " + currentUser.nombre;
            document.getElementById('user-display').innerText = currentUser.tipo.toUpperCase();

            if (currentUser.tipo === 'admin') {
                document.getElementById('nav-admin').classList.remove('hidden');
                if (currentUser.id == 1) document.getElementById('super-admin-zone').classList.remove('hidden');
            }
            
            startNotificationService();
            nav('inicio');
        } else {
            alert(json.message);
        }
    } catch (e) { console.error(e); alert("Error de conexión."); }
}

document.getElementById('form-registro-user').onsubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target); 
    fd.append('action', 'registro_usuario');

    const res = await fetch(API, { method: 'POST', body: fd });
    const json = await res.json();

    if (json.status === 'success') {
        alert("¡Registro exitoso! Espera aprobación del admin.");
        e.target.reset();
        showLogin();
    } else {
        alert("Error: " + json.message);
    }
};

// --- 3. GESTIÓN DE ANIMALES Y MARCOS LED (OLLIE) ---
async function loadMisAnimales() {
    const fd = new FormData(); fd.append('action', 'get_mis_animales'); fd.append('user_id', currentUser.id);
    const res = await fetch(API, { method: 'POST', body: fd });
    const json = await res.json();
    const grid = document.getElementById('lista-animales');
    const selectRemo = document.getElementById('remo-animal-select');
    
    grid.innerHTML = ''; 
    selectRemo.innerHTML = '<option value="">Seleccione...</option>';
    
    let hayEnfermos = false;
    let hayCuarentena = false;

    if(json.data) json.data.forEach(a => {
        let claseEstado = 'status-sano';
        let textoEstado = '<span style="color:green">● Sano</span>';
        
        if (a.estado_salud === 'Enfermo') {
            claseEstado = 'status-enfermo';
            textoEstado = '<span style="color:orange">● Enfermo</span>';
            hayEnfermos = true;
        } else if (a.estado_salud === 'Cuarentena') {
            claseEstado = 'status-cuarentena';
            textoEstado = '<span style="color:red; font-weight:bold;">☠ CUARENTENA</span>';
            hayCuarentena = true;
        }

        grid.innerHTML += `
            <div class="card-animal ${claseEstado}">
                <img src="${a.foto_url}" class="animal-thumb">
                <h3>${a.nombre}</h3>
                <p><strong>SINIIGA:</strong> ${a.siniiga}</p>
                <p>Estado: ${textoEstado}</p>
                <p>${a.raza} - ${a.peso_actual}kg</p>
                
                <div style="display:flex; gap:5px; justify-content:center; margin-top:10px;">
                    <button onclick="verHistorial(${a.id}, '${a.nombre}')" class="btn-primary" style="font-size:12px; padding:5px 10px;">Historial Médico</button>
                    ${a.en_venta == 0 
                        ? `<button onclick="venderAnimal(${a.id})" class="btn-success" style="font-size:12px; padding:5px 10px;">Vender</button>` 
                        : '<span style="font-size:10px; background:orange; padding:2px; color:white;">EN VENTA</span>'}
                </div>
            </div>`;
        
        selectRemo.innerHTML += `<option value="${a.id}">${a.nombre} (${a.siniiga})</option>`;
    });

    const alertaDiv = document.getElementById('alerta-global');
    if (hayCuarentena) {
        alertaDiv.style.backgroundColor = "#c0392b"; 
        alertaDiv.innerHTML = "🚨 ¡ALERTA CRÍTICA! Tienes animales en CUARENTENA. Revisa el historial inmediatamente.";
        alertaDiv.classList.remove('hidden');
    } else if (hayEnfermos) {
        alertaDiv.style.backgroundColor = "#f39c12"; 
        alertaDiv.innerHTML = "⚠️ Atención: Tienes animales reportados como enfermos. Contacta a tu veterinario.";
        alertaDiv.classList.remove('hidden');
    } else {
        alertaDiv.classList.add('hidden');
    }
}

document.getElementById('form-cow').onsubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target); 
    fd.append('action', 'registrar_animal'); 
    fd.append('user_id', currentUser.id);
    
    const res = await fetch(API, { method: 'POST', body: fd });
    const json = await res.json();
    
    if(json.status === 'success') {
        toggleModal('modal-cow'); 
        e.target.reset(); 
        loadMisAnimales();
    } else {
        alert("Error: " + json.message);
    }
};

async function venderAnimal(id) {
    const precio = prompt("¿A qué precio quieres vender este animal?");
    if(precio) {
        const fd = new FormData(); 
        fd.append('action', 'poner_venta'); 
        fd.append('animal_id', id); 
        fd.append('precio', precio);
        await fetch(API, { method: 'POST', body: fd });
        loadMisAnimales();
    }
}

// --- 4. HISTORIAL MÉDICO (OLLIE LÓGICA) ---
async function verHistorial(id, nombre) {
    animalActualId = id;
    document.getElementById('modal-historial').classList.remove('hidden');
    document.getElementById('historial-titulo').innerText = "Historial de: " + nombre;
    
    const fd = new FormData(); fd.append('action', 'get_historial'); fd.append('animal_id', id);
    const res = await fetch(API, { method: 'POST', body: fd });
    const json = await res.json();
    
    const lista = document.getElementById('historial-lista');
    lista.innerHTML = '';
    
    if(json.data && json.data.length > 0) {
        json.data.forEach(h => {
            let icono = '📋';
            if(h.tipo_evento == 'Vacuna') icono = '💉';
            if(h.tipo_evento == 'Enfermedad') icono = '🦠';
            if(h.tipo_evento == 'Curacion') icono = '🩹';
            
            lista.innerHTML += `
                <div class="historial-item">
                    <strong>${icono} ${h.fecha}</strong> <br>
                    <span style="color:#555; font-style:italic;">${h.tipo_evento}</span>: ${h.descripcion}
                </div>`;
        });
    } else {
        lista.innerHTML = '<p style="text-align:center; color:#999;">No hay registros médicos aún.</p>';
    }
}

async function guardarEventoMedico() {
    const tipo = document.getElementById('evento-tipo').value;
    const desc = document.getElementById('evento-desc').value;
    const nuevoEstado = document.getElementById('evento-estado').value;
    
    if(!desc) return alert("Escribe una descripción");

    const fd = new FormData(); 
    fd.append('action', 'add_evento_medico'); 
    fd.append('animal_id', animalActualId);
    fd.append('tipo', tipo);
    fd.append('desc', desc);
    fd.append('nuevo_estado', nuevoEstado);
    
    await fetch(API, { method: 'POST', body: fd });
    
    document.getElementById('evento-desc').value = ''; 
    verHistorial(animalActualId, "..."); 
    loadMisAnimales(); 
}

function cerrarHistorial() {
    document.getElementById('modal-historial').classList.add('hidden');
    loadMisAnimales(); 
}

// --- 5. MAPA REMO (OLLIE ROUTING) ---
function initMap() {
    if(map) { map.invalidateSize(); return; }
    
    map = L.map('map').setView([24.0277, -104.6532], 7);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png').addTo(map);

    var cowIcon = L.icon({
        iconUrl: 'https://cdn-icons-png.flaticon.com/512/2395/2395796.png', 
        iconSize: [40, 40],
        iconAnchor: [20, 40],
        popupAnchor: [0, -40]
    });
    
    var houseIcon = L.icon({
        iconUrl: 'https://cdn-icons-png.flaticon.com/512/619/619153.png', 
        iconSize: [40, 40],
        iconAnchor: [20, 40],
        popupAnchor: [0, -40]
    });

    document.getElementById('form-remo').onsubmit = async (e) => {
        e.preventDefault();
        
        const origenTxt = document.querySelector('[name="origen"]').value;
        const destinoTxt = document.querySelector('[name="destino"]').value;

        const origenCoords = [24.0277 + (Math.random() * 0.1), -104.6532 + (Math.random() * 0.1)]; 
        const destinoCoords = [24.2 + (Math.random() * 0.1), -104.5 + (Math.random() * 0.1)]; 

        map.eachLayer((layer) => { if(!!layer.toGeoJSON) map.removeLayer(layer); });
        
        L.marker(origenCoords, {icon: cowIcon}).addTo(map)
            .bindPopup(`<b>🐄 Origen:</b><br>${origenTxt}`).openPopup();

        L.marker(destinoCoords, {icon: houseIcon}).addTo(map)
            .bindPopup(`<b>🏠 Destino:</b><br>${destinoTxt}`);

        var latlngs = [origenCoords, destinoCoords];
        var polyline = L.polyline(latlngs, {color: '#e74c3c', weight: 4, dashArray: '10, 10'}).addTo(map);
        
        map.fitBounds(polyline.getBounds(), {padding: [50, 50]});
        
        const fd = new FormData(e.target); 
        fd.append('action', 'registrar_remo'); 
        fd.append('user_id', currentUser.id);
        
        await fetch(API, { method: 'POST', body: fd });
        alert("Ruta trazada y Guía de Tránsito registrada.");
        e.target.reset();
    };
}

// --- 6. CHAT Y NOTIFICACIONES ---
function startNotificationService() {
    if(notifInterval) clearInterval(notifInterval);
    checkNotifs();
    notifInterval = setInterval(checkNotifs, 4000);
}

async function checkNotifs() {
    if(!currentUser) return;
    const fd = new FormData();
    fd.append('action', 'chat_check_all_notifications');
    fd.append('user_id', currentUser.id);
    fd.append('is_admin', currentUser.tipo === 'admin' ? 1 : 0);
    
    try {
        const res = await fetch(API, { method: 'POST', body: fd });
        const json = await res.json();
        
        const badgeChat = document.getElementById('badge-chat');
        if(json.msgs > 0) {
            badgeChat.innerText = json.msgs;
            badgeChat.classList.remove('hidden');
        } else {
            badgeChat.classList.add('hidden');
        }

        if(currentUser.tipo === 'admin') {
            const badgeAdmin = document.getElementById('badge-admin');
            if(json.pendientes > 0) {
                badgeAdmin.innerText = json.pendientes;
                badgeAdmin.classList.remove('hidden');
            } else badgeAdmin.classList.add('hidden');
        }
    } catch(e) {}
}

async function loadChatUsers() {
    const fd = new FormData(); fd.append('action', 'chat_get_users'); fd.append('my_id', currentUser.id);
    const res = await fetch(API, { method: 'POST', body: fd });
    const json = await res.json();
    const list = document.getElementById('chat-users-list');
    list.innerHTML = '';
    
    if(json.data) json.data.forEach(u => {
        list.innerHTML += `
            <div onclick="openChat(${u.id}, '${u.nombre}')" style="padding:15px; border-bottom:1px solid #ddd; cursor:pointer; display:flex; align-items:center;">
                <div style="width:30px; height:30px; background:#bdc3c7; border-radius:50%; display:flex; align-items:center; justify-content:center; margin-right:10px; font-weight:bold;">${u.nombre.charAt(0)}</div>
                <div><strong>${u.nombre}</strong><br><small>${u.tipo}</small></div>
            </div>`;
    });
}

function openChat(userId, userName) {
    currentChatUser = userId;
    document.getElementById('chat-header-name').innerText = "Chat con: " + userName;
    loadMessages();
    if(chatInterval) clearInterval(chatInterval);
    chatInterval = setInterval(loadMessages, 3000);
}

async function loadMessages() {
    if(!currentChatUser) return;
    const fd = new FormData(); fd.append('action', 'chat_get'); fd.append('me', currentUser.id); fd.append('other', currentChatUser);
    const res = await fetch(API, { method: 'POST', body: fd });
    const json = await res.json();
    const div = document.getElementById('chat-msgs');
    div.innerHTML = '';
    
    if(json.data) {
        json.data.forEach(m => {
            const isMe = m.emisor_id == currentUser.id;
            div.innerHTML += `
                <div style="text-align:${isMe ? 'right' : 'left'}; margin:10px;">
                    <span style="background:${isMe ? '#dcf8c6' : '#fff'}; padding:8px 12px; border-radius:10px; display:inline-block; box-shadow: 0 1px 1px rgba(0,0,0,0.1);">
                        ${m.mensaje}
                        <div style="font-size:9px; text-align:right; color:#999; margin-top:2px;">${m.leido == 1 && isMe ? '✓✓' : '✓'}</div>
                    </span>
                </div>`;
        });
        div.scrollTop = div.scrollHeight;
    }
}

async function sendMsg() {
    const txt = document.getElementById('chat-text');
    if(!txt.value.trim() || !currentChatUser) return;
    const fd = new FormData(); fd.append('action', 'chat_send'); fd.append('emisor', currentUser.id); fd.append('receptor', currentChatUser); fd.append('mensaje', txt.value);
    await fetch(API, { method: 'POST', body: fd });
    txt.value = '';
    loadMessages();
}

document.getElementById('chat-text').addEventListener("keypress", function(event) {
    if (event.key === "Enter") { event.preventDefault(); sendMsg(); }
});

// --- 7. EXTRAS: MERCADO, ADMIN, ETC ---
async function loadMercado() {
    const fd = new FormData(); fd.append('action', 'get_mercado');
    const res = await fetch(API, { method: 'POST', body: fd });
    const json = await res.json();
    const grid = document.getElementById('mercado-grid');
    grid.innerHTML = '';
    
    if(json.data && json.data.length > 0) {
        json.data.forEach(p => {
            grid.innerHTML += `
                <div class="card-animal">
                    <img src="${p.foto_url}" class="animal-thumb">
                    <h3>${p.nombre}</h3>
                    <h2 style="color:#27ae60;">$${p.precio_venta}</h2>
                    <p>Finca: ${p.finca}</p>
                    <button onclick="contactarVendedor(${p.id_propietario}, '${p.nombre_propietario}')" class="btn-primary">Contactar</button>
                </div>`;
        });
    } else grid.innerHTML = '<p>No hay animales en venta.</p>';
}

function contactarVendedor(id, nombre) {
    if(id == currentUser.id) return alert("Es tu propio animal.");
    nav('chat');
    setTimeout(() => openChat(id, nombre), 100);
}

async function loadPendientes() {
    const res = await fetch(API, { method: 'POST', body: new URLSearchParams({ action: 'get_pendientes' }) });
    const json = await res.json();
    const lista = document.getElementById('lista-pendientes');
    lista.innerHTML = '';
    if (json.data && json.data.length > 0) {
        json.data.forEach(u => {
            lista.innerHTML += `
                <div class="card" style="border-left:5px solid orange;">
                    <h4>${u.nombre} (${u.tipo})</h4>
                    <button onclick="aprobarUsuario(${u.id})" class="btn-success">Aprobar</button>
                </div>`;
        });
    } else lista.innerHTML = '<p>No hay pendientes.</p>';
}

async function aprobarUsuario(id) {
    if(!confirm("¿Aprobar?")) return;
    const fd = new FormData(); fd.append('action', 'aprobar_usuario'); fd.append('id', id);
    await fetch(API, { method: 'POST', body: fd });
    loadPendientes();
}

async function loadVeterinarios() {
    const fd = new FormData(); fd.append('action', 'get_veterinarios');
    const res = await fetch(API, { method: 'POST', body: fd });
    const json = await res.json();
    const grid = document.getElementById('lista-vets');
    grid.innerHTML = '';
    if(json.data) json.data.forEach(v => {
        grid.innerHTML += `<div class="card-animal"><h3>Dr. ${v.nombre}</h3><p>⭐ ${Math.round(v.promedio)}/5</p><p>${v.descripcion_profesional}</p><p>${v.telefono}</p></div>`;
    });
}

// --- 8. EXTRACTOR DE ARETES (OLLIE V5.0 - INTEGRACIÓN) ---
async function procesarDocumento() {
    const input = document.getElementById('pdf_file');
    const btn = document.getElementById('btn-procesar');
    const cuerpoTabla = document.getElementById('cuerpo_tabla');
    const inputUpp = document.getElementById('resultado_upp');

    if (!input || !input.files || input.files.length === 0) {
        alert("Selecciona el PDF de la solicitud primero.");
        return;
    }

    const archivo = input.files[0];
    const fd = new FormData();
    fd.append('action', 'extraer_datos_pdf'); 
    fd.append('pdf_file', archivo);
    fd.append('user_id', currentUser.id);

    btn.disabled = true;
    btn.innerHTML = '<span>⏳ Escaneando...</span>';
    cuerpoTabla.innerHTML = '<tr><td colspan="2" style="text-align:center;">Analizando píxeles con OCR...</td></tr>';

    try {
        console.log("Enviando petición de extracción...");
        const res = await fetch(API, { method: 'POST', body: fd });
        
        // Verificamos si la respuesta es JSON válido
        const text = await res.text();
        let json;
        try {
            json = JSON.parse(text);
        } catch(e) {
            console.error("Respuesta no es JSON:", text);
            throw new Error("El servidor devolvió una respuesta inválida.");
        }

        if (json.status === 'success') {
            inputUpp.value = json.datos.upp;
            cuerpoTabla.innerHTML = "";
            json.datos.lista_siniiga.forEach((num, index) => {
                cuerpoTabla.innerHTML += `
                    <tr>
                        <td>${index + 1}</td>
                        <td style="font-family: monospace; font-weight: bold;">${num}</td>
                    </tr>`;
            });

            alert(`¡Éxito! Se detectó la UPP y ${json.datos.total_encontrados} aretes.`);
        } else {
            alert("Error del Extractor: " + (json.mensaje || json.message));
            cuerpoTabla.innerHTML = '<tr><td colspan="2">No se encontraron datos.</td></tr>';
        }
    } catch (e) {
        console.error(e);
        alert("Error de conexión con el motor de Python: " + e.message);
    } finally {
        btn.disabled = false;
        btn.innerHTML = 'Escanear Documento';
    }
}