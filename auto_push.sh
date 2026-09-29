#!/bin/bash

# Color para mensajes
GREEN='\033[0;32m'
NC='\033[0m' # No Color

echo -e "${GREEN}1. Sincronizando cambios remotos de GitHub...${NC}"
git pull origin main --rebase

echo -e "${GREEN}2. Agregando archivos modificados...${NC}"
git add .

# Si no pasas un mensaje como argumento, usa un mensaje por defecto
COMMIT_MSG="${1:-docs: actualización automática de notas}"

echo -e "${GREEN}3. Creando commit con mensaje: '${COMMIT_MSG}'...${NC}"
git commit -m "$COMMIT_MSG"

echo -e "${GREEN}4. Subiendo cambios a GitHub...${NC}"
git push origin main

echo -e "${GREEN}¡Listo! Repositorio actualizado con éxito.${NC}"
