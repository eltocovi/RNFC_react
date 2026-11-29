export interface Club {
  id: number;
  nombre: string;
  nombreCorto: string;
  ciudad?: string; // ESPN no lo entrega
  fundacion?: number; // ESPN no lo entrega
  escudo: string; // ruta dentro de /public
}
