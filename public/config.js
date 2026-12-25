// Nombre, objetivos, tipos de producto, activos e incompatibilidades. La lógica que los usa está en logic.js.
const APP = {
  // Identificador interno: no cambiarlo nunca. Da nombre a la base de datos y a las cachés; si cambia, la app deja de ver lo guardado.
  id: 'skinster',
  nombre: 'Skinster',
  version: '1.2',
  cache: 3, // súbelo si se añaden o quitan archivos en sw.js
  portada: 5, // segundos de la animación de entrada
  pestanas: { hoy: 'Hoy', calendario: 'Calendario', productos: 'Productos', descubre: 'Descubre', evolucion: 'Evolución' },

  // n: nombre; q: cómo se pregunta en el seguimiento; act: activos que lo trabajan, del más respaldado al menos
  objetivos: {
    prevencion: { n: 'Prevenir arrugas', q: 'las primeras líneas', act: ['spf', 'vitc', 'retinoide', 'vitcd', 'peptidos', 'bakuchiol'] },
    arrugas: { n: 'Reducir arrugas', q: 'las arrugas', act: ['retinoide', 'vitc', 'peptidos', 'aha', 'bakuchiol'] },
    firmeza: { n: 'Firmeza', q: 'la falta de firmeza', act: ['retinoide', 'peptidos', 'vitc', 'bakuchiol'] },
    manchas: { n: 'Manchas y marcas', q: 'las manchas', act: ['spf', 'despig', 'azelaico', 'vitc', 'retinoide', 'niacinamida', 'vitcd', 'aha'] },
    luminosidad: { n: 'Falta de luz', q: 'la falta de luminosidad', act: ['vitc', 'vitcd', 'aha', 'niacinamida', 'pha'] },
    poros: { n: 'Poros dilatados', q: 'los poros', act: ['bha', 'retinoide', 'niacinamida'] },
    grasa: { n: 'Brillos y grasa', q: 'los brillos', act: ['niacinamida', 'bha', 'zinc', 'retinoide'] },
    acne: { n: 'Acné y granitos', q: 'los granitos', act: ['bpo', 'retinoide', 'bha', 'azelaico', 'niacinamida', 'zinc'] },
    textura: { n: 'Textura irregular', q: 'la textura', act: ['retinoide', 'aha', 'bha', 'pha', 'urea'] },
    deshidratacion: { n: 'Piel deshidratada', q: 'la tirantez o deshidratación', act: ['hialuronico', 'ceramidas', 'urea', 'pantenol'] },
    ojeras: { n: 'Ojeras', q: 'las ojeras', act: ['cafeina', 'vitk', 'vitcd', 'niacinamida'], zona: 'ojos' },
    bolsas: { n: 'Bolsas en los ojos', q: 'las bolsas', act: ['cafeina', 'vitk', 'peptidos'], zona: 'ojos' },
    rojeces: { n: 'Rojeces y sensibilidad', q: 'las rojeces', act: ['azelaico', 'centella', 'pantenol', 'ceramidas', 'niacinamida'] }
  },
  piel: { seca: 'Seca', normal: 'Normal', mixta: 'Mixta', grasa: 'Grasa' },
  sensible: { no: 'Tolera casi todo', algo: 'A veces se irrita', mucho: 'Muy sensible' },
  edades: { a: 'Menos de 25', b: '25 a 34', c: '35 a 44', d: '45 a 54', e: '55 o más' },
  situaciones: { embarazo: 'Embarazo o búsqueda', lactancia: 'Lactancia', rosacea: 'Rosácea', dermatitis: 'Dermatitis o eccema', tratamiento: 'Tratamiento con receta en la cara' },
  experiencia: { nada: 'Nunca', poco: 'Alguna vez', mucho: 'Las uso a menudo' },
  estilos: { minima: 'Mínima', media: 'Equilibrada', completa: 'Completa' },
  // Cuántos sérums o tratamientos caben en cada momento
  cupo: { minima: 1, media: 2, completa: 3 },

  // o: orden de aplicación; am/pm: cuándo tiene sentido; dosis: ml por uso en la cara; unico: basta con uno por momento; aclara: se retira con agua
  tipos: {
    desmaquillante: { n: 'Desmaquillante', o: 0, pm: 1, dosis: 2, unico: 1, aclara: 1, pao: 12, como: 'Masajea en seco y retira.' },
    limpiador: { n: 'Limpiador', o: 1, am: 1, pm: 1, dosis: 1.5, unico: 1, aclara: 1, pao: 12, como: 'Masajea 30 a 60 segundos con agua tibia y aclara.' },
    mascarilla: { n: 'Mascarilla o peeling', o: 2, pm: 1, dosis: 3, max: 1, aclara: 1, pao: 6, como: 'Deja actuar solo el tiempo que indica el envase y aclara.' },
    tonico: { n: 'Tónico o esencia', o: 3, am: 1, pm: 1, dosis: 1.2, pao: 12, como: 'Unas gotas con las manos o un disco, sin frotar.' },
    serum: { n: 'Sérum', o: 5, am: 1, pm: 1, dosis: .4, pao: 6, como: '4 o 5 gotas en cara y cuello. Espera un minuto.' },
    tratamiento: { n: 'Tratamiento', o: 6, am: 1, pm: 1, dosis: .4, pao: 6, como: 'Una cantidad como un guisante, sobre la piel seca.' },
    contorno: { n: 'Contorno de ojos', o: 7, am: 1, pm: 1, dosis: .15, unico: 1, pao: 6, como: 'Un grano de arroz por ojo, a toquecitos con el anular.' },
    hidratante: { n: 'Hidratante', o: 8, am: 1, pm: 1, dosis: .8, unico: 1, pao: 12, como: 'Una avellana en cara y cuello.' },
    aceite: { n: 'Aceite facial', o: 9, pm: 1, dosis: .2, unico: 1, pao: 6, como: '2 o 3 gotas al final, presionando con las manos.' },
    spf: { n: 'Protector solar', o: 10, am: 1, dosis: 1.3, unico: 1, pao: 12, como: 'Dos dedos de producto en cara y cuello. Repite cada dos horas si estás al sol.' }
  },

  // m: momento obligado por el activo; max: noches por semana con piel normal; irr: 0 suave a 3 fuerte; sem: semanas hasta notar algo;
  // emb: 'no' se retira en embarazo, 'ojo' se consulta; f: familia para las incompatibilidades; inci: cómo aparece en el envase; pos: solo cuenta si está entre los primeros
  activos: {
    retinoide: { n: 'Retinol o retinal', m: 'pm', max: 5, irr: 3, sem: 12, emb: 'no', inci: ['retinol', 'retinal', 'retinaldehyde', 'retinaldehido', 'hydroxypinacolone retinoate', 'granactive retinoid', 'adapaleno', 'adapalene', 'tretinoina', 'tretinoin', 'trifaroteno', 'tazaroteno', 'retinoide', 'retinoid'], suaves: ['retinyl palmitate', 'retinyl propionate'] },
    bakuchiol: { n: 'Bakuchiol', irr: 0, sem: 12, emb: 'ojo', inci: ['bakuchiol'] },
    aha: { n: 'Ácidos AHA', m: 'pm', max: 3, irr: 3, sem: 6, inci: ['glycolic acid', 'acido glicolico', 'lactic acid', 'acido lactico', 'mandelic acid', 'acido mandelico', 'aha'], pos: 1 },
    bha: { n: 'Ácido salicílico (BHA)', m: 'pm', max: 4, irr: 2, sem: 6, emb: 'ojo', inci: ['salicylic acid', 'acido salicilico', 'betaine salicylate', 'bha'], pos: 1 },
    pha: { n: 'Ácidos PHA', m: 'pm', max: 5, irr: 1, sem: 8, inci: ['gluconolactone', 'gluconolactona', 'lactobionic acid', 'acido lactobionico', 'pha'], pos: 1 },
    bpo: { n: 'Peróxido de benzoilo', max: 5, irr: 3, sem: 6, emb: 'ojo', inci: ['benzoyl peroxide', 'peroxido de benzoilo'] },
    azelaico: { n: 'Ácido azelaico', irr: 1, sem: 12, inci: ['azelaic acid', 'acido azelaico', 'potassium azeloyl diglycinate', 'azeloglicina'] },
    vitc: { n: 'Vitamina C pura', m: 'am', irr: 1, sem: 12, pao: 3, inci: ['ascorbic acid', 'l-ascorbic acid', 'acido ascorbico', 'vitamina c', 'vitamin c', 'vitamine c'], pos: 1 },
    vitcd: { n: 'Vitamina C suave', m: 'am', irr: 0, sem: 12, inci: ['ascorbyl glucoside', 'magnesium ascorbyl phosphate', 'sodium ascorbyl phosphate', 'tetrahexyldecyl ascorbate', 'ascorbyl tetraisopalmitate', 'ethyl ascorbic acid'] },
    niacinamida: { n: 'Niacinamida', irr: 0, sem: 8, inci: ['niacinamide', 'niacinamida', 'vitamin b3', 'vitamina b3'] },
    despig: { n: 'Antimanchas', irr: 0, sem: 12, inci: ['tranexamic acid', 'acido tranexamico', 'arbutin', 'arbutina', 'alpha-arbutin', 'kojic acid', 'acido kojico', 'isobutylamido thiazolyl resorcinol', 'thiamidol', 'phenylethyl resorcinol', '4-butylresorcinol', 'melasyl', '2-mercaptonicotinoyl glycine'] },
    hidroquinona: { n: 'Hidroquinona', m: 'pm', irr: 2, sem: 8, emb: 'no', inci: ['hydroquinone', 'hidroquinona'] },
    peptidos: { n: 'Péptidos', irr: 0, sem: 12, inci: ['palmitoyl', 'acetyl hexapeptide', 'peptide', 'peptidos', 'peptide-1', 'matrixyl', 'argireline'] },
    cobre: { n: 'Péptidos de cobre', irr: 0, sem: 12, inci: ['copper tripeptide', 'copper peptide', 'ghk-cu'] },
    hialuronico: { n: 'Ácido hialurónico', irr: 0, sem: 2, inci: ['sodium hyaluronate', 'hyaluronic acid', 'acido hialuronico', 'hydrolyzed hyaluronic'] },
    ceramidas: { n: 'Ceramidas', irr: 0, sem: 4, inci: ['ceramide', 'ceramidas'] },
    pantenol: { n: 'Pantenol', irr: 0, sem: 2, inci: ['panthenol', 'pantenol', 'vitamina b5'] },
    centella: { n: 'Centella asiática', irr: 0, sem: 4, inci: ['centella asiatica', 'madecassoside', 'asiaticoside'] },
    urea: { n: 'Urea', irr: 0, sem: 3, inci: ['urea'], pos: 1 },
    cafeina: { n: 'Cafeína', irr: 0, sem: 4, inci: ['caffeine', 'cafeina'] },
    vitk: { n: 'Vitamina K', irr: 0, sem: 8, inci: ['phytonadione', 'vitamin k', 'vitamina k'] },
    zinc: { n: 'Zinc', irr: 0, sem: 8, inci: ['zinc pca', 'zinc gluconate', 'zinc pidolate'] },
    spf: { n: 'Filtros solares', m: 'am', irr: 0, sem: 0, inci: ['spf', 'fps'] },
    perfume: { n: 'Perfume', irr: 0, extra: 1, inci: ['parfum', 'fragrance', 'linalool', 'limonene', 'citronellol', 'geraniol'] },
    alcohol: { n: 'Alcohol', irr: 0, extra: 1, inci: ['alcohol denat'], pos: 1 },
    esenciales: { n: 'Aceites esenciales', irr: 0, extra: 1, inci: ['lavandula', 'citrus limon peel oil', 'eucalyptus globulus', 'mentha piperita', 'melaleuca'] }
  },
  // No van juntos en la misma rutina. El tercer valor es la explicación
  choques: [
    ['retinoide', 'aha', 'Juntos exfolian demasiado y dañan la barrera de la piel. Mejor en noches distintas.'],
    ['retinoide', 'bha', 'Juntos irritan. Mejor en noches distintas.'],
    ['retinoide', 'pha', 'En noches distintas se toleran mejor.'],
    ['retinoide', 'bpo', 'El peróxido de benzoilo puede degradar el retinoide y los dos irritan. Uno por la mañana y otro por la noche.'],
    ['retinoide', 'vitc', 'Cada uno trabaja mejor en su momento: vitamina C por la mañana y retinoide por la noche.'],
    ['retinoide', 'hidroquinona', 'Es una combinación solo para pauta médica.'],
    ['aha', 'bha', 'Un solo exfoliante por noche es suficiente.'],
    ['aha', 'pha', 'Un solo exfoliante por noche es suficiente.'],
    ['bha', 'pha', 'Un solo exfoliante por noche es suficiente.'],
    ['aha', 'bpo', 'Los dos irritan y resecan.'],
    ['bha', 'bpo', 'Los dos resecan. Mejor en momentos distintos.'],
    ['vitc', 'bpo', 'El peróxido de benzoilo oxida la vitamina C y la deja sin efecto.'],
    ['vitc', 'aha', 'Dos fórmulas ácidas a la vez pueden picar.'],
    ['vitc', 'bha', 'Dos fórmulas ácidas a la vez pueden picar.'],
    ['vitc', 'cobre', 'El cobre puede oxidar la vitamina C.'],
    ['hidroquinona', 'bpo', 'Juntos pueden manchar la piel.']
  ],
  sintomas: { picor: 'Picor', escozor: 'Escozor', rojez: 'Rojez', sequedad: 'Sequedad o descamación', granitos: 'Granitos', ojos: 'Molestias en los ojos', hinchazon: 'Hinchazón o ronchas' },
  fuerzas: { leve: 'Leve', media: 'Molesta', fuerte: 'Fuerte' },
  marcas: ['The Ordinary', 'CeraVe', 'La Roche-Posay', 'Vichy', 'Avène', 'Bioderma', 'Eucerin', 'ISDIN', 'Sesderma', 'Martiderm', 'Endocare', 'Heliocare', 'Neutrogena', 'Garnier', 'Nivea', "L'Oréal", 'Olay', 'Caudalie', 'Nuxe', 'Clarins', 'Clinique', 'Estée Lauder', 'Lancôme', 'Kiehl’s', 'Shiseido', "Paula's Choice", 'COSRX', 'Beauty of Joseon', 'SKIN1004', 'Some By Mi', 'Laneige', 'Medik8', 'SkinCeuticals', 'The Inkey List', 'Drunk Elephant', 'Uriage', 'SVR', 'Bella Aurora', 'Deliplus', 'Cien', 'Babaria', 'Weleda', 'Freshly', 'Sensilis', 'Neostrata', 'Biretix', 'Cetaphil', 'Differin', 'Cantabria Labs', 'Neoretin', 'Skeyndor', 'Germaine de Capuccini', 'Rituals', 'Sephora', 'Typology', 'Anua', 'Biodance', 'Revolution', 'Facetheory', 'Byoma', 'Q+A',
    // Corea y otras
    'Isntree', 'Purito Seoul', 'Purito', 'Klairs', 'Innisfree', 'Mediheal', 'Torriden', 'Medicube', 'Round Lab', 'Dr.Jart', 'Etude', 'Mixsoon', 'Pyunkang Yul', 'Sulwhasoo', 'Benton', 'Dr.Althea', 'Goodal', 'Haruharu Wonder', 'Manyo', 'Neogen', 'Abib', 'Acwell', 'AESTURA', 'AXIS-Y', 'Banila Co', 'Belif', 'Beplain', "d'Alba", 'Farmstay', 'Heimish', 'ILLIYOON', 'Iope', "It's Skin", 'iUNIK', 'Jumiso', 'Make P:rem', 'Mamonde', 'Missha', 'Mizon', 'Numbuzin', 'Secret Key', 'Skinfood', 'Thank You Farmer', 'The Face Shop', 'The History of Whoo', 'Then I Met You', 'TIRTIR', 'VT Cosmetics', 'Wellage', 'Mary&May', 'Tocobo', 'Celimax', 'Dr. Melaxin', 'SEOUL1988', 'Centellian24', 'Dr.Ceuracle', 'Arencia', 'Ongredients', 'Aromatica', 'By Wishtrend', 'Blithe', 'Sungboon Editor', 'Eqqualberry', 'House of Hur', 'Parnell', 'BIOHEAL BOH', 'Rejuran', 'Esfolio', 'Tony Moly', 'Holika Holika', 'Erborian', 'Hada Labo', 'SHAISHAISHAI', 'Filorga', 'Lierac', 'Ducray', 'A-Derma', 'Noreva', 'Topicrem', 'Embryolisse', 'Jonzac', 'Bepanthol', 'Rilastil', 'Mixa', 'Diadermine', "Pond's", 'Yves Rocher', "L'Occitane", 'Elemis', 'Dermalogica', 'Murad', 'Tatcha', 'SK-II', 'Glow Recipe', 'Youth To The People', 'Sunday Riley', 'Naturium', 'Good Molecules', 'Geek & Gorgeous', 'Augustinus Bader', 'Charlotte Tilbury', 'Biotherm', 'Collistar', 'Bioré', 'Anessa', 'Altruist', 'EltaMD', 'Supergoop', 'Vanicream', 'Aveeno', 'Ziaja', 'Mustela', 'Balea', 'Lavera', 'Mádara'],

  // Frases de la portada
  frases: [
    'Tu piel no necesita prisa, necesita constancia.', 'Dos minutos para ti también cuentan.', 'La mejor crema es la que te pones.', 'Hoy cuidas la piel que tendrás mañana.', 'Un gesto pequeño, repetido, lo cambia todo.',
    'El sol de hoy también se nota dentro de diez años.', 'Menos perfección y más protección solar.', 'Tu piel cuenta tu historia. Trátala con cariño.', 'La constancia ilumina más que cualquier filtro.', 'Hidratar es una forma de decir «me importo».',
    'No busques una piel perfecta, busca una piel feliz.', 'Cada noche tu piel vuelve a empezar.', 'Respira, limpia, hidrata, sigue.', 'Los buenos resultados llegan en silencio.', 'Tu rutina es una cita contigo.',
    'Los poros son normales. Tu piel respira vida.', 'Paciencia: la piel también tiene su calendario.', 'Cuidarte no es un lujo, es un hábito.', 'Un paso cada día vale más que diez un domingo.', 'La calma también se nota en la cara.',
    'Escucha a tu piel, siempre te avisa.', 'Brillar empieza por descansar.', 'Hay días de ácido y días de mimo.', 'Lo sencillo, bien hecho, funciona.', 'Tu piel trabaja de noche. Dale buenas herramientas.',
    'Una gota hoy, un cambio mañana.', 'Las líneas de reír también son bonitas.', 'Protegerte del sol es quererte a largo plazo.', 'Tu piel no compite con la de nadie.', 'Limpiar el día antes de dormir sienta bien.',
    'El mejor momento para empezar es esta noche.', 'La belleza está en la rutina que sí cumples.', 'Si tu piel pide pausa, dásela.', 'Ni más productos ni más fuertes: los adecuados.', 'Cuida la barrera y ella cuidará de ti.',
    'Doce semanas pasan volando. Tu piel las aprovecha.', 'Hoy toca ser amable con el espejo.', 'Un sérum no hace milagros. Tu constancia, casi.', 'Agua, crema y un ratito para ti.', 'Mímate como mimas a quien quieres.',
    'Cada bote que terminas es una promesa cumplida.', 'La piel cambia. Tú también puedes cambiar con ella.', 'Un día sin rutina no borra un mes de cuidado.', 'Vuelve a tu rutina, siempre te espera.', 'Tu cara te acompaña toda la vida. Cuídala bien.',
    'Despacio también se llega a una piel bonita.', 'Lo que haces cada día pesa más que lo que haces a veces.', 'Buenos días, piel. Vamos a por la luz.', 'Buenas noches, piel. Ahora te toca a ti.', 'Gota a gota se consigue.'
  ].map(f => [f, ''])
};
if (typeof module !== 'undefined') module.exports = APP;
