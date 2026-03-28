#include <HardwareSerial.h>

#define RX_PIN 20  
#define TX_PIN 21  

HardwareSerial SerialGSM(1);

String numeroDestino = "+525623640399"; 
unsigned long intervalo = 40000; 
unsigned long previoMillis = 0;

void setup() {
  Serial.begin(115200);
  SerialGSM.begin(9600, SERIAL_8N1, RX_PIN, TX_PIN);
  
  delay(10000); 
  Serial.println("\n--- MODO CENTINELA V13 (ESPERANDO COORDENADAS) ---");

  enviarComando("AT+CSQ", 1000); 
  configurarRed();
}

void configurarRed() {
  enviarComando("AT+SAPBR=0,1", 1000); 
  enviarComando("AT+SAPBR=3,1,\"Contype\",\"GPRS\"", 1000);
  enviarComando("AT+SAPBR=3,1,\"APN\",\"internet.itelcel.com\"", 1000);
  enviarComando("AT+SAPBR=1,1", 4000); 
  enviarComando("AT+SAPBR=2,1", 1000);
}

void loop() {
  unsigned long actualMillis = millis();
  if (actualMillis - previoMillis >= intervalo) {
    previoMillis = actualMillis;
    buscarUbicacionReal();
  }
}

void buscarUbicacionReal() {
  Serial.println("\n--- Intento de sincronizacion LBS ---");
  while(SerialGSM.available()) SerialGSM.read();

  // Intentamos con CIPGSMLOC que es el que nos da el 0,0 (significa que hay comunicacion)
  SerialGSM.println("AT+CIPGSMLOC=1,1");
  
  unsigned long timeout = millis();
  String respuesta = "";
  while (millis() - timeout < 20000) {
    if (SerialGSM.available()) {
      respuesta += (char)SerialGSM.read();
      if (respuesta.indexOf("OK") != -1) break;
    }
  }

  Serial.print("Logs de Red: ");
  Serial.println(respuesta);

  // Analizar si los datos son validos (Diferentes a 0,0.000000)
  if (respuesta.indexOf(",0.000000") == -1 && respuesta.indexOf("+CIPGSMLOC: 0,") != -1) {
    Serial.println("¡COORDENADAS VALIDAS DETECTADAS!");
    procesarYEnviar(respuesta);
  } else {
    Serial.println("Servidor Telcel aun sin mapeo de celdas. Reintentando...");
  }
}

void procesarYEnviar(String res) {
  int pos = res.indexOf(": 0,");
  String datos = res.substring(pos + 4);
  int c1 = datos.indexOf(',');
  int c2 = datos.indexOf(',', c1 + 1);

  String lon = datos.substring(0, c1);
  String lat = datos.substring(c1 + 1, c2);

  String sms = "ALERTA: UBICACION ENCONTRADA\n";
  sms += "Lat: " + lat + "\nLon: " + lon + "\n";
  sms += "Mapa: http://maps.google.com/maps?q=" + lat + "," + lon;
  
  enviarSMS(sms);
}

void enviarSMS(String mensaje) {
  SerialGSM.println("AT+CMGF=1"); 
  delay(500);
  SerialGSM.print("AT+CMGS=\"");
  SerialGSM.print(numeroDestino);
  SerialGSM.println("\"");
  delay(1000);
  SerialGSM.print(mensaje);
  delay(100);
  SerialGSM.write(26); 
  delay(5000);
  Serial.println("SMS ENVIADO AL USUARIO.");
}

void enviarComando(String cmd, int espera) {
  SerialGSM.println(cmd);
  delay(espera);
  while(SerialGSM.available()) Serial.write(SerialGSM.read());
  Serial.println();
}
