// Armas, munición y las 40 variantes de infectados.
const MUNICION = { '9mm': ['9×19 mm', 34], '.45': ['.45 ACP', 21], '.50AE': ['.50 AE', 14], '.44': ['.44 Magnum', 12], '.357': ['.357 Magnum', 12],
  '5.7': ['5,7×28 mm', 50], '12': ['Calibre 12', 12], '7.62x39': ['7,62×39 mm', 45], '5.56': ['5,56×45 mm', 60], '7.62x51': ['7,62×51 mm', 30],
  '.338': ['.338 Lapua', 10], '.50BMG': ['.50 BMG', 10], 'filo': ['Cuerpo a cuerpo', 0] };

// n: nombre, cat, cal, carg, cad (disparos/s), auto, dano, ret (retroceso), disp (dispersión), per (perdigones), rec (s), raro (1 común … 5 muy raro)
const ARMAS = [
  ['Glock 17', 'Pistola', '9mm', 17, 6, 0, 26, 1.0, .010, 1, 1.5, 1, 'Polímero ligero, 17 cartuchos y fiable en cualquier condición.'],
  ['Colt M1911', 'Pistola', '.45', 7, 4.5, 0, 40, 1.5, .009, 1, 1.6, 1, 'Gran poder de detención y un disparador muy preciso.'],
  ['Beretta 92FS', 'Pistola', '9mm', 15, 6, 0, 28, .8, .008, 1, 1.5, 1, 'Corredera abierta, poco retroceso y precisión constante.'],
  ['Desert Eagle', 'Pistola', '.50AE', 7, 2.4, 0, 90, 4.2, .011, 1, 2.0, 3, 'Una de las pistolas más potentes del mundo. Patea de verdad.'],
  ['S&W Model 29', 'Revólver', '.44', 6, 2, 0, 80, 3.6, .007, 1, 2.8, 3, 'El .44 Magnum icónico: potencia y alcance.'],
  ['Colt Python', 'Revólver', '.357', 6, 2.8, 0, 62, 2.4, .006, 1, 2.6, 2, 'Cañón ventilado y un mecanismo de seda.'],
  ['H&K MP5', 'Subfusil', '9mm', 30, 13, 1, 26, .6, .012, 1, 2.0, 2, 'El estándar táctico: ráfagas cortas y controladas.'],
  ['Uzi', 'Subfusil', '9mm', 32, 11, 1, 25, .9, .024, 1, 2.0, 2, 'Compacta, barata y robusta.'],
  ['FN P90', 'Subfusil', '5.7', 50, 15, 1, 27, .45, .013, 1, 2.6, 3, 'Bullpup con cargador superior de 50 y retroceso mínimo.'],
  ['Kriss Vector', 'Subfusil', '.45', 25, 18, 1, 34, .35, .012, 1, 2.0, 3, 'Desvía el retroceso hacia abajo: el cañón casi no sube.'],
  ['Remington 870', 'Escopeta', '12', 6, 1.2, 0, 22, 4.0, .060, 9, 3.2, 2, 'Corredera clásica. Simple y brutal.'],
  ['Benelli M4', 'Escopeta', '12', 7, 3.5, 0, 22, 3.4, .060, 9, 3.0, 3, 'Semiautomática por gases. Sin bombear.'],
  ['AA-12', 'Escopeta', '12', 20, 5, 1, 20, 1.6, .075, 8, 3.4, 5, 'Automática total con el retroceso amortiguado.'],
  ['AK-47', 'Fusil de asalto', '7.62x39', 30, 10, 1, 48, 1.7, .014, 1, 2.5, 3, 'Aguanta barro, sangre y lo que le eches.'],
  ['M4A1', 'Fusil de asalto', '5.56', 30, 13, 1, 38, .8, .008, 1, 2.2, 3, 'Ligera, modular y muy precisa.'],
  ['FN SCAR-H', 'Fusil de combate', '7.62x51', 20, 9, 1, 62, 1.8, .008, 1, 2.4, 4, 'Calibre pesado con ergonomía moderna.'],
  ['Steyr AUG', 'Fusil de asalto', '5.56', 30, 11, 1, 38, .7, .007, 1, 2.4, 3, 'Bullpup: cañón largo en un arma corta.'],
  ['AI AWM', 'Francotirador', '.338', 5, .7, 0, 250, 4.5, .001, 1, 3.4, 4, 'Cerrojo. Precisión quirúrgica a distancias enormes.'],
  ['Barrett M82', 'Antimaterial', '.50BMG', 10, 1.6, 0, 400, 6.0, .002, 1, 3.8, 5, 'Calibre .50: atraviesa todo lo que tenga delante.'],
  ['FN M249', 'Ametralladora', '5.56', 100, 12.5, 1, 40, 1.1, .022, 1, 5.5, 5, 'Fuego de supresión sostenido, alimentado por cinta.'],
  ['Catana', 'Catana', 'filo', 1, 1.1, 0, 120, .2, 0, 1, 0, 99, 'La de Cin Won. Un tajo barre a todo el que la rodea.'],
  ['Palanca', 'Palanca', 'filo', 1, 1.8, 0, 60, .3, 0, 1, 0, 99, 'La de Goron. Acero macizo, ya manchado.'],
  ['La de Laura', 'Escopeta', '12', 8, 1.8, 0, 26, 2.6, .048, 10, 2.6, 99, 'Escopeta personalizada: cañón corto, cartuchera y culata encintada.'],
].map(([n, cat, cal, carg, cad, auto, dano, ret, disp, per, rec, raro, t], id) => ({ id, n, cat, cal, carg, cad, auto, dano, ret, disp, per, rec, raro, t, unica: raro === 99 }));

// Caminantes: cadáveres. [nombre, piel, camisa, pantalón, rasgos, escala, corpulencia]
const CAMINANTES = [
  ['El Oficinista', 0x8a9078, 0xc8982a, 0x4a2c18, 'corbata pelo', 1, 1],
  ['La Enfermera', 0x9aa08c, 0xcfe0dd, 0x9fc1bd, 'cofia pelolargo', .95, .9],
  ['El Obrero', 0x7c7a5e, 0xc7701c, 0x3c4658, 'casco chaleco', 1.05, 1.15],
  ['El Policía', 0x848a7a, 0x1d2b4a, 0x141b2b, 'gorra chaleco', 1.04, 1.1],
  ['El Cocinero', 0x969078, 0xd8d4c4, 0x333333, 'gorrochef delantal', 1, 1.35],
  ['La Novia', 0xa6a896, 0xe6e2d8, 0xe6e2d8, 'velo falda pelolargo', .96, .85],
  ['El Anciano', 0x8d8b76, 0x6d5a42, 0x4a4438, 'calvo encorvado', .92, .85],
  ['La Ejecutiva', 0x93998a, 0xa8481c, 0x5a3418, 'falda pelolargo', .97, .9],
  ['El Soldado', 0x77806a, 0x4a5236, 0x3d442c, 'casco chaleco mochila', 1.06, 1.15],
  ['El Repartidor', 0x8c8a70, 0xb05a1c, 0x2a3e62, 'gorra mochila', 1, 1],
  ['El Paciente Cero', 0xaab09a, 0x7fa3a8, 0x7fa3a8, 'calvo costillas', .98, .8],
  ['El Médico', 0x8f9680, 0xe4e4de, 0x3a3f4a, 'bata pelo', 1.02, 1],
  ['El Bombero', 0x7a705a, 0x8a6a10, 0x2a2418, 'casco tanque', 1.08, 1.25],
  ['La Corredora', 0x989a80, 0x2a7a78, 0x5a2a18, 'coleta', .95, .82],
  ['El Carnicero', 0x8a7e66, 0x8a8a84, 0x2d2a26, 'delantal calvo', 1.1, 1.5],
  ['El Mecánico', 0x76725a, 0x2f4d6b, 0x2f4d6b, 'gorra', 1.02, 1.1],
  ['El Granjero', 0x8b7d5c, 0x8a3b2a, 0x3b5270, 'sombrero', 1.03, 1.1],
  ['El Preso', 0x828670, 0xd2661a, 0xd2661a, 'calvo brazofalta', 1.05, 1.05],
  ['El Payaso', 0xc9c6b4, 0x7b2fb0, 0xd9a400, 'payaso', 1, 1.05],
  ['El Destripado', 0x80866c, 0x6a7a2a, 0x5a3c24, 'tripas costillas pelo', 1, .95],
].map(([n, piel, camisa, pantalon, rasgos, esc, gordo], i) => ({ n, piel, camisa, pantalon, rasgos: rasgos.split(' '), esc, gordo, mutado: false, id: i }));

// Mutados. [nombre, piel, rasgos, escala, corpulencia, velocidad]
const MUTADOS = [
  ['El Desollado', 0x8c2f2a, 'garras costillas', 1.05, .8, 6.2],
  ['El Espinoso', 0x5d6650, 'puas garras', 1.1, 1, 5.6],
  ['El Acechador', 0x3f4438, 'cuadrupedo garras', 1, .8, 7.0],
  ['La Araña', 0x6b5560, 'cuadrupedo brazosextra brazoslargos', 1, .75, 6.6],
  ['El Tumor', 0x8a6e5c, 'tumores', 1.2, 1.6, 4.6],
  ['El Mandíbula', 0x767a62, 'bocaza garras', 1.1, 1, 5.8],
  ['El Segador', 0x9a9684, 'cuchillas brazoslargos', 1.18, .75, 6.0],
  ['El Titán', 0x6e5648, 'puas cabezon', 1.45, 1.8, 4.4],
  ['El Sin Ojos', 0xa39a8a, 'ciego bocaza', 1, .75, 6.8],
  ['El Siamés', 0x7d6a62, 'doscabezas', 1.15, 1.3, 5.0],
  ['El Colgajos', 0x805a50, 'tripas tumores brazoslargos', 1.08, 1, 5.2],
  ['El Huesos', 0xbab19a, 'costillas puas garras', 1.05, .55, 7.2],
  ['El Hinchado', 0x7f8a4a, 'tumores cabezon', 1.15, 2.0, 4.2],
  ['El Chillón', 0xb08a80, 'bocaza cabezon', .9, .7, 6.9],
  ['El Alfa', 0x2f2a28, 'cuernos garras puas', 1.3, 1.3, 6.3],
  ['El Manco', 0x6f7460, 'brazogigante', 1.15, 1.2, 5.4],
  ['El Reptador', 0x565c46, 'cuadrupedo puas bocaza', .9, .9, 6.4],
  ['El Cornudo', 0x74433a, 'cuernos costillas', 1.22, 1.2, 5.7],
  ['El Enjambre', 0x50483c, 'brazosextra tumores', 1.05, 1, 5.5],
  ['La Sonrisa', 0xc2a53a, 'bocaza garras brazoslargos costillas', 1.35, .8, 7.0],
].map(([n, piel, rasgos, esc, gordo, vel], i) => ({ n, piel, camisa: piel, pantalon: 0x2a2420, rasgos: rasgos.split(' '), esc, gordo, vel, mutado: true, id: 20 + i }));
const VARIANTES = [...CAMINANTES, ...MUTADOS];

const DIFICULTAD = {
  'Paciente': { dano: .55, vel: .85, max: 44, mut: .12, botin: 1.5 },
  'Síntoma': { dano: 1, vel: 1, max: 64, mut: .22, botin: 1 },
  'Terminal': { dano: 2.6, vel: 1.12, max: 80, mut: .3, botin: .7 },
};
