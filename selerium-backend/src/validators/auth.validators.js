// src/validators/auth.validators.js
/**
 * Esquemas de entrada del módulo de autenticación y perfil.
 *
 * Solo validan forma y tipos. Las reglas de negocio (correo duplicado,
 * contraseña incorrecta, cuenta ya activada) siguen en auth.service y
 * perfil.service.
 */

const { z } = require('./zod');
const {
  ROLES_PERMITIDOS,
  MAX_NOMBRE,
  MAX_EMAIL,
  MAX_MATRICULA,
  MIN_PASSWORD,
  MAX_PASSWORD,
} = require('../models/user.model');

const emailSchema = z.string().trim().toLowerCase().email().max(MAX_EMAIL);
const passwordSchema = z.string().min(MIN_PASSWORD).max(MAX_PASSWORD);

const registerSchema = z
  .object({
    name: z.string().trim().min(1).max(MAX_NOMBRE),
    email: emailSchema,
    matricula: z.string().trim().min(1).max(MAX_MATRICULA),
    role: z.enum(ROLES_PERMITIDOS),
    password: passwordSchema,
  })
  .passthrough();

const loginSchema = z
  .object({
    identifier: z.string().trim().min(1).max(MAX_EMAIL).optional(),
    email: z.string().trim().min(1).max(MAX_EMAIL).optional(),
    password: z.string().min(1).max(MAX_PASSWORD),
  })
  .passthrough()
  .refine((datos) => Boolean(datos.identifier || datos.email), {
    message: 'Debes indicar el correo o la matrícula.',
    path: ['identifier'],
  });

const activateSchema = z
  .object({
    userId: z.string().trim().min(1).max(200),
    newPassword: passwordSchema,
  })
  .passthrough();

const actualizarPerfilSchema = z
  .object({
    name: z.string().trim().min(1).max(MAX_NOMBRE),
  })
  .passthrough();

const cambiarPasswordSchema = z
  .object({
    currentPassword: z.string().min(1).max(MAX_PASSWORD),
    newPassword: passwordSchema,
  })
  .passthrough();

module.exports = {
  registerSchema,
  loginSchema,
  activateSchema,
  actualizarPerfilSchema,
  cambiarPasswordSchema,
};
