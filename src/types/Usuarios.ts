export type RolUsuario = 'UsuarioComun' | 'GestorDeportivo' | 'Admin';

export const ID_ROL: Record<RolUsuario, number> = {
  UsuarioComun: 1,
  GestorDeportivo: 2,
  Admin: 3,
};

// Cuenta tal como la muestra la app (el backend nunca devuelve la contraseña)
export interface Usuario {
  id: number;
  id_tipo_usuario: number; // ID_ROL; el backend usa sus propios ids de tipo de usuario
  correo: string;
  fecha_creacion: string;
  pnombre: string;
  snombre?: string;
  papellido: string;
  sapellido?: string;
}
