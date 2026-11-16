#!/usr/bin/env bash
# =============================================================================
# configurar-ftps.sh - Activa FTPS explícito en vsftpd (entorno local)
#
# Debe ejecutarse como root:
#   sudo ./configurar-ftps.sh
#
# Qué hace:
#   1. Genera un certificado autofirmado con SAN para localhost y 127.0.0.1
#      (si ya existe, lo conserva; usa --force para regenerarlo).
#   2. Añade un bloque TLS idempotente a /etc/vsftpd/vsftpd.conf.
#   3. Hace copia de seguridad de la configuración antes de modificarla.
#   4. Reinicia vsftpd si estaba activo y muestra un resumen.
#
# El certificado es solo para desarrollo local. En producción usa un
# certificado de una CA pública o corporativa y FTP_TLS_STRICT=true.
# =============================================================================

set -euo pipefail

CERT="${FTP_CERT_PATH:-/etc/pki/tls/certs/selerium-ftp.crt}"
KEY="${FTP_KEY_PATH:-/etc/pki/tls/private/selerium-ftp.key}"
CONF="${VSFTPD_CONF:-/etc/vsftpd/vsftpd.conf}"
FORZAR="${1:-}"

VERDE='\033[0;32m'
ROJO='\033[0;31m'
AMARILLO='\033[1;33m'
AZUL='\033[0;34m'
SIN_COLOR='\033[0m'

paso()  { echo -e "${AZUL}==>${SIN_COLOR} $1"; }
ok()    { echo -e "${VERDE}OK${SIN_COLOR} $1"; }
aviso() { echo -e "${AMARILLO}AVISO${SIN_COLOR} $1"; }
error() { echo -e "${ROJO}ERROR${SIN_COLOR} $1"; }

if [[ $EUID -ne 0 ]]; then
  error "Ejecuta este script como root: sudo $0"
  exit 1
fi

if ! command -v vsftpd >/dev/null 2>&1; then
  error "vsftpd no está instalado. Ejecuta: sudo dnf install -y vsftpd"
  exit 1
fi

if ! command -v openssl >/dev/null 2>&1; then
  error "openssl no está instalado. Ejecuta: sudo dnf install -y openssl"
  exit 1
fi

if [[ ! -f "$CONF" ]]; then
  error "No existe $CONF."
  exit 1
fi

# ---------------------------------------------------------------------------
# 1. Certificado autofirmado
# ---------------------------------------------------------------------------
if [[ -f "$CERT" && -f "$KEY" && "$FORZAR" != "--force" ]]; then
  ok "Certificado ya existente: $CERT"
else
  paso "Generando certificado autofirmado para FTPS..."
  mkdir -p "$(dirname "$CERT")" "$(dirname "$KEY")"

  openssl req -x509 -nodes -newkey rsa:2048 -sha256 -days 825 \
    -keyout "$KEY" \
    -out "$CERT" \
    -subj "/C=MX/ST=Ciudad de Mexico/L=Ciudad de Mexico/O=EduFlow/OU=Selerium/CN=localhost" \
    -addext "subjectAltName=DNS:localhost,IP:127.0.0.1" \
    -addext "basicConstraints=critical,CA:FALSE" \
    -addext "keyUsage=critical,digitalSignature,keyEncipherment" \
    -addext "extendedKeyUsage=serverAuth" >/dev/null 2>&1

  chown root:root "$CERT" "$KEY"
  chmod 644 "$CERT"
  chmod 600 "$KEY"
  ok "Certificado creado: $CERT"
  ok "Clave privada:      $KEY (600, solo root)"
fi

if command -v restorecon >/dev/null 2>&1; then
  restorecon -F "$CERT" "$KEY" 2>/dev/null || true
fi

# ---------------------------------------------------------------------------
# 2. Configuración de vsftpd
# ---------------------------------------------------------------------------
paso "Actualizando $CONF..."
BACKUP="${CONF}.bak-ftps-$(date +%Y%m%d-%H%M%S)"
cp -a "$CONF" "$BACKUP"
ok "Copia de seguridad: $BACKUP"

if grep -qE '^[[:space:]]*(ssl_enable|rsa_cert_file|rsa_private_key_file)=' "$CONF"; then
  aviso "Ya había directivas SSL en la configuración; el bloque de Selerium se añade al final y prevalece."
fi

# Elimina un bloque anterior de este script, si existe.
sed -i '/^# >>> Selerium FTPS/,/^# <<< Selerium FTPS/d' "$CONF"

cat >> "$CONF" <<EOF

# >>> Selerium FTPS (gestionado por configurar-ftps.sh) >>>
# FTPS explícito: el cliente empieza en claro y negocia TLS con AUTH TLS.
ssl_enable=YES
allow_anon_ssl=NO
force_local_logins_ssl=YES
force_local_data_ssl=YES
ssl_tlsv1=NO
ssl_tlsv1_1=NO
ssl_tlsv1_2=YES
ssl_tlsv1_3=YES
require_ssl_reuse=NO
rsa_cert_file=$CERT
rsa_private_key_file=$KEY
# <<< Selerium FTPS <<<
EOF

if ! grep -q "^rsa_cert_file=$CERT$" "$CONF"; then
  error "No se pudo escribir la configuración de FTPS."
  exit 1
fi

ok "Bloque FTPS añadido a $CONF."

# ---------------------------------------------------------------------------
# 3. Reinicio y resumen
# ---------------------------------------------------------------------------
if systemctl is-active --quiet vsftpd; then
  paso "Reiniciando vsftpd para aplicar TLS..."
  systemctl restart vsftpd
  if systemctl is-active --quiet vsftpd; then
    ok "vsftpd reiniciado correctamente."
  else
    error "vsftpd no arrancó. Revisa: journalctl -u vsftpd -n 50"
    exit 1
  fi
else
  aviso "vsftpd está detenido. Se aplicará al ejecutar: ./ftp-server.sh start"
fi

echo
echo -e "${AZUL}================ FTPS CONFIGURADO ================${SIN_COLOR}"
echo "Certificado:  $CERT"
echo "Clave:        $KEY"
echo "Config:       $CONF"
echo
echo "Siguiente paso:"
echo "  1. En selerium-backend/.env: FTP_SECURE=true"
echo "  2. Arranca el entorno: ./ftp-server.sh start"
echo "  3. Comprueba el handshake:"
echo "     openssl s_client -starttls ftp -connect 127.0.0.1:21 -CAfile $CERT"
echo -e "${AZUL}===================================================${SIN_COLOR}"
