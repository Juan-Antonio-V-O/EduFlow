#!/bin/bash

# Colores para mensajes en la terminal
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # Sin color

# 1. Obtener la rama actual
BRANCH=$(git branch --show-current)
if [ -z "$BRANCH" ]; then
  echo -e "${RED}Error: No estás en una rama de Git o el repositorio no está inicializado.${NC}"
  exit 1
fi

echo -e "${GREEN}1. Agregando archivos modificados...${NC}"
git add .

# 2. Verificar si hay cambios reales para commitear
if git diff-index --quiet HEAD -- 2>/dev/null; then
  echo -e "${YELLOW}No hay cambios nuevos para guardar.${NC}"
else
  # Si pasas un mensaje como argumento úsalo, si no, pide uno o usa el por defecto
  if [ -n "$1" ]; then
    COMMIT_MSG="$1"
  else
    read -p "Ingresa el mensaje del commit (Enter para usar por defecto): " USER_INPUT
    COMMIT_MSG="${USER_INPUT:-chore: avances en Selerium}"
  fi

  echo -e "${GREEN}2. Creando commit: '${COMMIT_MSG}'...${NC}"
  git commit -m "$COMMIT_MSG"
fi

echo -e "${GREEN}3. Sincronizando con cambios remotos en GitHub (${BRANCH})...${NC}"
git pull origin "$BRANCH" --rebase

echo -e "${GREEN}4. Subiendo cambios a GitHub...${NC}"
git push origin "$BRANCH"

echo -e "${GREEN}✅ ¡Listo! Repositorio actualizado con éxito.${NC}"
git status
