//src/service/auth.services.js
const { db, auth } = require("../config/firebase");

const loginSerivice = async (email, password) => {
  //Verificar credenciales con Firebase Auth o buscar al usuario en Firebase
  /*Nota: Firebase Client maneja la autenticación directa, pero en Backend
  buscamos el documento del ususario en la colección 'users' de Firestore*/

  const userSnapshot = await db.collection('users').where('email', '==', email).get();

  if (userSnapshot.empty) {//Comprobamos que el campo "Usuario" no este vacío
    throw new Error('Usuario no encontrado');
  }

  let userData = null;
  let userId = null;

  userSnapshot.forEach(doc => {
    userId = doc.id;
    userData = doc.data();
  });

  //Evaluamos la condición de activación de la cuenta
  if (!userData.isActivated) {
    return {
      status: 'REQUIERES_ACTIVACION',
      message: 'Primer inicio de sesión detectado. Debe cambiar su contraseña',
      userId: userId,
      email: userData.email,
      role: userData.role
    };
  }

  //Si la cuenta ya está activa retornamos el acceso normal
  return {
    status: 'SUCCESS',
    message: 'Inicio de sesión exitoso.',
    user: {
      uid: userId,
      name: userData.name,
      email: userData.email,
      role: userData.role
    }
  };
};

module.exports = { loginSerivice };