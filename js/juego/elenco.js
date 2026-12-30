// Los protagonistas, sus habilidades y los vecinos escondidos.
const ELENCO = [
  { clave: 'libith', nombre: 'Libith', sexo: 'f', edad: 18, grupo: 0, rol: 'Pistolas · la más ágil', texto: 'Solo usa pistolas y revólveres. Corre y salta más que nadie, y recarga antes.',
    arma: 0, balas: 68, usa: ['Pistola', 'Revólver'], agil: true, ojo: 1.6,
    piel: 0xd9a684, pelo: 0x6a3a1a, peinado: 'coleta', flequillo: true, ojos: 0x4a6a3a, pecas: true, esc: .955, gordo: .88, cara: .97, camisa: 0xd8b23a, mangaCorta: true, pantalon: 0x2a4a72, zapatos: 0xd8d0c0, bandolera: true, panuelo: 0x8a2018, guantes: 0x2a1c12, botas: 0x4a2e1a, rodilleras: true, venda: 'I', sem: 3 },
  { clave: 'laura', nombre: 'Laura', sexo: 'f', edad: 30, grupo: 1, rol: 'Su escopeta · sigilo', texto: 'Lleva su escopeta personalizada. Agachada, los infectados no la ven.',
    arma: 22, balas: 36, usa: ['Escopeta'], sigilo: true, ojo: 1.65,
    piel: 0xc48a66, pelo: 0x1c120c, peinado: 'media', ojos: 0x3a2414, esc: .98, gordo: .93, camisa: 0x8a3a2a, chaqueta: 0x4a3420, pantalon: 0x34362a, zapatos: 0x2a1a10, funda: true, panuelo: 0x55603a, guantes: 0x20160e, botas: 0x2a1a10, mochila: 0x4a4428, sem: 7 },
  { clave: 'cinwon', nombre: 'Cin Won', sexo: 'f', edad: 26, grupo: 0, rol: 'Catana', texto: 'Su catana abate de un tajo hasta trece infectados que la rodeen.',
    arma: 20, balas: 0, usa: ['Catana'], ojo: 1.6,
    piel: 0xd8aa82, pelo: 0x0a0808, peinado: 'melena', flequillo: true, ojos: 0x2a160a, asiatica: true, cara: 1.02, esc: .95, gordo: .88, camisa: 0x1f4a4a, pantalon: 0x1c1c22, zapatos: 0x1a1410, panuelo: 0x7a1410, guantes: 0x14100e, botas: 0x1c140e, rodilleras: true, venda: 'D', funda: true, sangre: true, sem: 11 },
  { clave: 'marco', nombre: 'Marco', sexo: 'm', edad: 24, grupo: 1, rol: 'Dos pistolas · trepador', texto: 'Limpiaba ventanas en los rascacielos del centro. Dispara dos pistolas a la vez y trepa cualquier pared (E junto a un edificio).',
    arma: 2, balas: 90, usa: ['Pistola', 'Revólver'], dual: true, trepa: true, ojo: 1.6,
    piel: 0xb8805c, pelo: 0x100a06, peinado: 'corto', volumen: .012, ojos: 0x2a1a0c, esc: .955, gordo: .88, camisa: 0x2a2c30, chaqueta: 0x1e3a4a, pantalon: 0x33302a, zapatos: 0x1a120a, cartuchera: true, guantes: 0x14100c, botas: 0x2a1a0e, rodilleras: true, sem: 17 },
  { clave: 'robert', nombre: 'Robert', sexo: 'm', edad: 40, grupo: 0, rol: 'Francotirador · pulso firme', texto: 'Salió en camisón y le echó encima un abrigo de cuero. Usa fusiles de francotirador: casi sin dispersión ni retroceso.',
    arma: 17, balas: 30, usa: ['Francotirador', 'Antimaterial'], pulso: true, ojo: 1.7,
    piel: 0xb87c58, pelo: 0x1e140c, peinado: 'corto', volumen: .006, tupe: true, ojos: 0x4a3a20, barba: .55, gafas: 0xc8a448, lentes: 0x08080a, esc: 1.05, gordo: 1.06, fuerte: true, camisa: 0x7f90b4, camison: true, chaqueta: 0x2e1a10, abrigoLargo: true, cuelloAlto: true, cartuchera: true, rayas: true, guantes: 0x140e0a, botas: 0x1e120a, pantalon: 0x30343c, zapatos: 0x1e120a, reloj: true, sem: 23 },
  { clave: 'born', nombre: 'Born', sexo: 'm', edad: 67, grupo: 1, rol: 'Camioneta artillada', texto: 'Su camioneta lleva una ametralladora: al volante, mantén el clic. A pie usa revólver.',
    arma: 4, balas: 48, camioneta: true, ojo: 1.66,
    piel: 0xc8937a, pelo: 0xc8c4bc, peinado: 'calvo', barba: 1, barbaColor: 0xc4c0b8, bigote: true, arrugas: 1, ojos: 0x5a7a8a, esc: .985, gordo: 1.14, panza: true, camisa: 0x8a4a2a, cuadros: true, chaqueta: 0x5a5436, pantalon: 0x4a3a28, zapatos: 0x3a2414, reloj: true, cartuchera: true, botas: 0x3a2414, guantes: 0x4a3420, mochila: 0x3a3a26, sem: 29 },
  { clave: 'goron', nombre: 'Goron', sexo: 'm', edad: 35, grupo: 1, jefeGrupo: true, rol: 'Jefe del norte · palanca', texto: 'Manda a los del norte. Pelea con una palanca ensangrentada y aguanta mucho más daño que los demás.',
    arma: 21, balas: 0, usa: ['Palanca'], resiste: .4, ojo: 1.72,
    piel: 0x9a6040, pelo: 0x140c08, peinado: 'corto', ojos: 0x24140a, barba: .85, fuerte: true, esc: 1.06, gordo: 1.2, camisa: 0x55585a, sinMangas: false, mangaCorta: true, pantalon: 0x2a3a58, zapatos: 0x4a2a14, cartuchera: true, guantes: 0x1a120c, botas: 0x3a2210, rodilleras: true, venda: 'I', sangre: true, sem: 31 },
  { clave: 'tomas', nombre: 'Tomás', sexo: 'm', edad: 28, grupo: 1, rol: 'Ex soldado · fusil', texto: 'Personaje provisional. Volvió del servicio con su fusil y recarga deprisa.',
    arma: 13, balas: 120, ojo: 1.72, recarga: .65,
    piel: 0xb47c58, pelo: 0x241408, peinado: 'corto', ojos: 0x3a2a14, bigote: true, barba: .25, esc: 1.03, gordo: 1, camisa: 0x4a5436, chaqueta: 0x3c4228, pantalon: 0x3a3c28, zapatos: 0x1a120a, reloj: true, cartuchera: true, panuelo: 0x4a4a2a, guantes: 0x1a160e, botas: 0x1a120a, rodilleras: true, mochila: 0x3a4028, sem: 37 },
  { clave: 'bistoc', nombre: 'Bistoc', sexo: 'm', edad: 33, grupo: 0, jefeGrupo: true, grande: true, rol: 'Jefe del sur · armas de fuego', texto: 'Nadie lo nombró jefe: se puso delante y los del sur lo siguieron. Maneja cualquier arma de fuego y aguanta lo que le echen.',
    arma: 13, balas: 150, extras: [[3, 35]], todas: true, veta: ['Catana', 'Palanca'], resiste: .65, ojo: 1.8,
    piel: 0xa86e4a, pelo: 0x140c06, peinado: 'corto', volumen: .008, tupe: true, ojos: 0x4a6a80, barba: .9, mandibula: true, puro: true, esc: 1.13, gordo: 1.07, ancho: 1.22, brazote: 1.3, pecho: true, fuerte: true, camisa: 0x1c1c1e, chaqueta: 0x5c140e, sinMangas: true, cuelloPiel: 0xcdb892, pantalon: 0x2a2c24, zapatos: 0x1a120a, panuelo: 0xb81c10, cartuchera: true, guantes: 0x120c08, botas: 0x1a100a, rodilleras: true, reloj: true, sangre: true, sem: 53 },
];
const GRUPOS = ['Los del Sur', 'Los del Norte'];

const VECINOS = [
  { clave: 'vecina', sexo: 'f', edad: 55, piel: 0xc8946e, pelo: 0x6a625a, peinado: 'media', ojos: 0x3a2a1a, arrugas: .6, esc: .95, gordo: 1.1, camisa: 0x7a5a8a, chaqueta: 0x8a7a5a, pantalon: 0x4a3a34, sem: 41 },
  { clave: 'vecino', sexo: 'm', edad: 45, piel: 0xb07854, pelo: 0x1a100a, peinado: 'corto', ojos: 0x2a1a0c, bigote: true, esc: 1, gordo: 1.15, panza: true, camisa: 0xc8a878, cuadros: true, mangaCorta: true, pantalon: 0x5a4a34, sem: 43 },
  { clave: 'joven', sexo: 'm', edad: 22, piel: 0x8a5638, pelo: 0x0c0806, peinado: 'corto', volumen: .022, ojos: 0x2a1608, esc: 1, gordo: .9, camisa: 0x2a6a5a, chaqueta: 0x7a4a24, pantalon: 0x3a4a6a, sem: 47 },
];
