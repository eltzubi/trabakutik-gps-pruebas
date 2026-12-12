"""El antiguo aviso de caída ya no debe poder activarse en ninguna APK."""
from pathlib import Path
import xml.etree.ElementTree as ET

base = Path('android/app/src/main')
manifest = ET.parse(base / 'AndroidManifest.xml')
permisos = {n.get('{http://schemas.android.com/apk/res/android}name')
            for n in manifest.findall('uses-permission')}
for nombre in ['SEND_SMS', 'READ_SMS', 'READ_CONTACTS', 'USE_FULL_SCREEN_INTENT', 'VIBRATE']:
    assert 'android.permission.' + nombre not in permisos, nombre
assert 'android.permission.ACCESS_FINE_LOCATION' in permisos
for archivo in (base / 'java').rglob('*.java'):
    codigo = archivo.read_text()
    for marca in ['SmsManager', 'SEND_SMS', 'CAIDA_ENVIA', 'setFullScreenIntent(',
                  'TYPE_ACCELEROMETER', 'sendTestSms(', 'getSosConfig(', 'pickSosContact(']:
        assert marca not in codigo, (archivo.name, marca)
print('OK SOS manual sin permisos de SMS, contactos ni alarmas de caída')
actividad = (base / 'java/com/trabakutik/gps/MainActivity.java').read_text()
assert 'showBatterySetup(' not in actividad and 'showBatteryReminderIfNeeded(' not in actividad
assert 'pideBateriaSinRestriccion(' in actividad
assert 'sos_manual_informado' in actividad
