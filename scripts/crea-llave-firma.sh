#!/usr/bin/env bash
# CREA LA LLAVE DE FIRMA NUEVA, en TU ordenador (no en la nube ni en un chat).
#
# Uso:   bash scripts/crea-llave-firma.sh
#
# Genera una llave con una contraseña larga y aleatoria y te enseña los dos
# valores que hay que guardar como secretos de GitHub (Settings > Secrets and
# variables > Actions):
#     FIRMA_CLAVE     la contraseña
#     FIRMA_P12_B64   la llave en base64
# La contraseña tambien va a tu gestor de contraseñas: si se pierde la llave y la
# contraseña, no se puede firmar ninguna version que se instale encima.
# Los ficheros quedan en una carpeta privada (chmod 700) que se borra al acabar.
# NUNCA subas esos valores a un repositorio, un chat ni un documento.
set -euo pipefail
command -v keytool >/dev/null || { echo "Hace falta keytool (el JDK de Java)."; exit 1; }
command -v openssl >/dev/null || { echo "Hace falta openssl."; exit 1; }
DIR=$(mktemp -d)
chmod 700 "$DIR"
trap 'rm -rf "$DIR"' EXIT
# 32 caracteres alfanumericos, de 24 bytes aleatorios del sistema: ~190 bits.
CLAVE=$(openssl rand -base64 48 | tr -dc 'A-Za-z0-9' | cut -c1-32)
[ "${#CLAVE}" -eq 32 ] || { echo "No se pudo generar la contraseña."; exit 1; }
keytool -genkeypair -keystore "$DIR/trabakutik.p12" -storetype PKCS12 \
  -storepass "$CLAVE" -keypass "$CLAVE" -alias trabakutik \
  -keyalg RSA -keysize 4096 -validity 36500 -dname "CN=Trabakutik GPS" >/dev/null 2>&1
keytool -list -keystore "$DIR/trabakutik.p12" -storetype PKCS12 -storepass "$CLAVE" -alias trabakutik >/dev/null
echo
echo "1) Secreto FIRMA_CLAVE (copialo tambien en tu gestor de contraseñas):"
echo "$CLAVE"
echo
echo "2) Secreto FIRMA_P12_B64 (una sola linea):"
base64 < "$DIR/trabakutik.p12" | tr -d '\n'
echo
echo
echo "Guarda los dos en GitHub AHORA, a la vez. Despues borra esta pantalla."
echo "Al compilar con la llave nueva hay que desinstalar la app UNA vez: exporta antes las grabaciones."
