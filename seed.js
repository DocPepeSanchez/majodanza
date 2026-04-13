// Koreia - Seed de la base de conocimiento de danza.
// Fuente: sistematización propuesta por el usuario (categorías, subcategorías,
// técnicas formales y vocabulario de movimientos).

const db = require('./db');
const bcrypt = require('bcryptjs');

const J = (arr) => JSON.stringify(arr);

// ---------- DATA ----------
const CATEGORIES = [
  {
    slug: 'academica',
    name: 'Danza académica o concertante',
    description:
      'Codificación formal del movimiento. Modelo conservatorio. Secuenciación por niveles y evaluación técnica, anatómica y artística.',
    subcategories: [
      {
        slug: 'ballet-clasico',
        name: 'Ballet clásico',
        characteristics: ['Rotación externa (en dehors)', 'Verticalidad y alineación axial', 'Técnica codificada', 'Uso de puntas en nivel avanzado'],
        tech_reqs: ['Dominio de barra y centro', 'Control del equilibrio', 'Precisión coreográfica'],
        physical_reqs: ['Flexibilidad coxofemoral', 'Fuerza en pies y core', 'Resistencia muscular'],
        risks: ['Lesiones en tobillo y pie (puntas)', 'Hiperextensión ligamentaria', 'Fracturas por estrés'],
        examples: ['El cascanueces', 'Don Quijote', 'El lago de los cisnes'],
        techniques: [
          { name: 'Método Vaganova', risks: ['Sobreexigencia en rotación externa'] },
          { name: 'Método Cecchetti', risks: ['Rigidez si se aplica sin musicalidad'] },
          { name: 'Método Royal Academy of Dance (RAD)', risks: ['Progresión lenta mal dosificada'] }
        ],
        movements: [
          { name: 'Plié', kind: 'base' },
          { name: 'Tendu', kind: 'base' },
          { name: 'Arabesque', kind: 'base' },
          { name: 'Pirouette en dehors', kind: 'acento' },
          { name: 'Grand jeté', kind: 'acento' },
          { name: 'Pas de bourrée', kind: 'transicion' }
        ]
      },
      {
        slug: 'danza-moderna',
        name: 'Danza moderna',
        characteristics: ['Contracción–relajación', 'Trabajo con peso y gravedad', 'Expresividad dramática'],
        tech_reqs: ['Dominio Graham/Horton/Limón', 'Control respiratorio', 'Coordinación torso-extremidades'],
        physical_reqs: ['Fuerza abdominal', 'Movilidad de columna', 'Resistencia'],
        risks: ['Sobrecarga lumbar', 'Tensiones musculares profundas'],
        examples: ['Lamentation', 'Revelations'],
        techniques: [
          { name: 'Técnica Graham', risks: ['Sobrecarga abdominal y lumbar'] },
          { name: 'Técnica Horton', risks: ['Rigidez por líneas forzadas'] },
          { name: 'Técnica Limón', risks: ['Caídas mal controladas'] }
        ],
        movements: [
          { name: 'Contraction–release', kind: 'base' },
          { name: 'Fall and recovery', kind: 'base' },
          { name: 'Spiral', kind: 'base' },
          { name: 'Lateral T (Horton)', kind: 'acento' },
          { name: 'Suspension–drop', kind: 'acento' },
          { name: 'Floor roll', kind: 'transicion' }
        ]
      },
      {
        slug: 'danza-contemporanea',
        name: 'Danza contemporánea',
        characteristics: ['Uso del suelo (floorwork)', 'Improvisación estructurada', 'Fluidez y eficiencia'],
        tech_reqs: ['Transiciones fluidas', 'Manejo del peso corporal', 'Capacidad creativa'],
        physical_reqs: ['Fuerza funcional', 'Movilidad global', 'Coordinación avanzada'],
        risks: ['Lesiones por mala caída', 'Falta de control técnico en improvisación'],
        examples: ['In the Middle Somewhat Elevated', 'Kontakthof', 'Café Müller'],
        techniques: [
          { name: 'Release technique', risks: ['Pérdida de tono si no se entrena fuerza'] },
          { name: 'Flying Low', risks: ['Impacto por velocidad'] },
          { name: 'Contact Improvisation', risks: ['Caídas por mala escucha corporal'] }
        ],
        movements: [
          { name: 'Floorwork fluido', kind: 'base' },
          { name: 'Release de torso', kind: 'base' },
          { name: 'Off-balance', kind: 'acento' },
          { name: 'Counterbalance', kind: 'acento' },
          { name: 'Slide / glide', kind: 'transicion' },
          { name: 'Improvisación dirigida', kind: 'transicion' }
        ]
      },
      {
        slug: 'danza-neoclasica',
        name: 'Danza neoclásica',
        characteristics: ['Base clásica con mayor libertad', 'Velocidad y líneas extendidas', 'Menor narrativa'],
        tech_reqs: ['Técnica clásica sólida', 'Rapidez de ejecución', 'Precisión espacial'],
        physical_reqs: ['Alta resistencia', 'Control neuromuscular fino'],
        risks: ['Sobrecarga por velocidad', 'Fatiga muscular'],
        examples: ['Apollo', 'Serenade'],
        techniques: [
          { name: 'Ballet + reinterpretación Balanchine', risks: ['Fatiga neuromuscular por velocidad extrema'] }
        ],
        movements: [
          { name: 'Developpé acelerado', kind: 'base' },
          { name: 'Petit allegro rápido', kind: 'base' },
          { name: 'Giros múltiples veloces', kind: 'acento' },
          { name: 'Cambios de dirección abruptos', kind: 'acento' },
          { name: 'Extensiones largas con ruptura de eje', kind: 'acento' },
          { name: 'Desplazamientos diagonales', kind: 'transicion' }
        ]
      }
    ]
  },
  {
    slug: 'folclorica',
    name: 'Danza folclórica y tradicional',
    description:
      'Vinculación sociocultural e identidad comunitaria. Aprendizaje por transmisión oral y escuelas de arte. Relación música–movimiento–contexto simbólico.',
    subcategories: [
      {
        slug: 'folclorico-mexicano',
        name: 'Danza folclórica mexicana',
        characteristics: ['Zapateado rítmico', 'Uso de falda y accesorios', 'Estilo regional diferenciado'],
        tech_reqs: ['Coordinación pies-ritmo', 'Memoria coreográfica', 'Expresión cultural'],
        physical_reqs: ['Resistencia en piernas', 'Estabilidad articular'],
        risks: ['Impacto repetitivo', 'Lesiones de rodilla'],
        examples: ['Jarabe Tapatío', 'La Bamba', 'Jarana Yucateca'],
        techniques: [
          { name: 'Zapateado regional (Veracruz, Jalisco, Yucatán)', risks: ['Impacto sin técnica biomecánica'] },
          { name: 'Técnica escénica Ballet Folklórico de México', risks: ['Sobrecarga articular por vestuario'] }
        ],
        movements: [
          { name: 'Zapateado básico', kind: 'base' },
          { name: 'Escobillado', kind: 'base' },
          { name: 'Faldeo', kind: 'base' },
          { name: 'Vueltas en pareja', kind: 'acento' },
          { name: 'Marcaje rítmico alternado', kind: 'acento' },
          { name: 'Cruces laterales coordinados', kind: 'transicion' }
        ]
      },
      {
        slug: 'flamenco',
        name: 'Flamenco',
        characteristics: ['Zapateado complejo (compás)', 'Braceo', 'Expresión intensa'],
        tech_reqs: ['Dominio rítmico avanzado', 'Coordinación de extremidades'],
        physical_reqs: ['Fuerza en piernas', 'Resistencia cardiovascular'],
        risks: ['Sobrecarga en tobillos', 'Estrés lumbar'],
        examples: ['Soleá', 'Bulerías', 'Alegrías'],
        techniques: [
          { name: 'Técnica de compás flamenco', risks: ['Desfase rítmico'] },
          { name: 'Escuela sevillana de zapateado', risks: ['Sobrecarga en tobillos y columna'] }
        ],
        movements: [
          { name: 'Taconeo estructurado', kind: 'base' },
          { name: 'Braceo técnico', kind: 'base' },
          { name: 'Marcaje', kind: 'base' },
          { name: 'Vueltas rápidas', kind: 'acento' },
          { name: 'Palmas (compás)', kind: 'acento' },
          { name: 'Remate', kind: 'acento' }
        ]
      },
      {
        slug: 'africana',
        name: 'Danza africana tradicional',
        characteristics: ['Polirritmia', 'Uso del torso y pelvis', 'Energía explosiva'],
        tech_reqs: ['Coordinación rítmica compleja', 'Disociación corporal'],
        physical_reqs: ['Alta resistencia', 'Potencia muscular'],
        risks: ['Fatiga extrema', 'Lesiones musculares'],
        examples: ['Kuku dance', 'Djembe dance'],
        techniques: [
          { name: 'Técnica polirrítmica (África occidental)', risks: ['Fatiga por sobrecarga rítmica'] },
          { name: 'Técnica de percusión corporal', risks: ['Tensiones cervicales'] }
        ],
        movements: [
          { name: 'Saltos rítmicos', kind: 'acento' },
          { name: 'Golpes de pies en tierra', kind: 'base' },
          { name: 'Aislamiento de pelvis', kind: 'base' },
          { name: 'Movimientos de hombros', kind: 'base' },
          { name: 'Flexión profunda de rodillas', kind: 'base' },
          { name: 'Secuencias polirrítmicas', kind: 'acento' }
        ]
      }
    ]
  },
  {
    slug: 'social',
    name: 'Danza social y de salón',
    description:
      'Interacción interpersonal (liderazgo–seguimiento). Coordinación rítmica y espacial en pareja. Improvisación estructurada.',
    subcategories: [
      {
        slug: 'salsa',
        name: 'Salsa',
        characteristics: ['Giros rápidos', 'Trabajo de pies complejo', 'Improvisación'],
        tech_reqs: ['Conexión con pareja', 'Precisión rítmica'],
        physical_reqs: ['Resistencia aeróbica', 'Coordinación'],
        risks: ['Lesiones en rodillas', 'Mareo por giros'],
        examples: ['Salsa LA style', 'Salsa caleña'],
        techniques: [
          { name: 'Estilo LA / NY', risks: ['Giros sin spotting'] },
          { name: 'Cuban style salsa', risks: ['Carga en rodillas por cadera móvil'] }
        ],
        movements: [
          { name: 'Paso básico', kind: 'base' },
          { name: 'Cross body lead', kind: 'base' },
          { name: 'Shines (pasos individuales)', kind: 'base' },
          { name: 'Giros simples y dobles', kind: 'acento' },
          { name: 'Cambios de peso rápidos', kind: 'acento' },
          { name: 'Desplazamientos laterales', kind: 'transicion' }
        ]
      },
      {
        slug: 'tango',
        name: 'Tango',
        characteristics: ['Abrazo cerrado', 'Movimientos controlados', 'Dramaturgia corporal'],
        tech_reqs: ['Conexión emocional', 'Precisión de pasos'],
        physical_reqs: ['Control postural', 'Equilibrio'],
        risks: ['Sobrecarga lumbar', 'Tensión muscular'],
        examples: ['Tango Argentino', 'La Cumparsita'],
        techniques: [
          { name: 'Técnica de Tango Argentino', risks: ['Carga lumbar por abrazo'] },
          { name: 'Técnica escénica (tango escenario)', risks: ['Lesiones en cargadas'] }
        ],
        movements: [
          { name: 'Caminata técnica', kind: 'base' },
          { name: 'Ocho', kind: 'base' },
          { name: 'Giro', kind: 'acento' },
          { name: 'Gancho', kind: 'acento' },
          { name: 'Boleo', kind: 'acento' },
          { name: 'Pausa dramática', kind: 'transicion' }
        ]
      }
    ]
  },
  {
    slug: 'urbana',
    name: 'Danza urbana y comercial',
    description:
      'Alta demanda cardiovascular y fuerza explosiva. Improvisación y freestyle. Influencia mediática y digital.',
    subcategories: [
      {
        slug: 'hip-hop',
        name: 'Hip-hop',
        characteristics: ['Aislamientos', 'Groove', 'Freestyle'],
        tech_reqs: ['Ritmo musical', 'Coordinación segmentaria'],
        physical_reqs: ['Resistencia', 'Agilidad'],
        risks: ['Sobrecarga muscular'],
        examples: ['Hip Hop International routines', 'Street dance battle'],
        techniques: [
          { name: 'Popping', risks: ['Tensión muscular sostenida'] },
          { name: 'Locking', risks: ['Sobrecarga en hombros'] },
          { name: 'Krump', risks: ['Alta carga emocional y física'] }
        ],
        movements: [
          { name: 'Bounce / groove', kind: 'base' },
          { name: 'Isolations (pecho, hombros)', kind: 'base' },
          { name: 'Wave (onda corporal)', kind: 'base' },
          { name: 'Popping hit', kind: 'acento' },
          { name: 'Locking point', kind: 'acento' },
          { name: 'Freestyle transitions', kind: 'transicion' }
        ]
      },
      {
        slug: 'breakdance',
        name: 'Breakdance',
        characteristics: ['Movimientos acrobáticos', 'Trabajo en suelo', 'Power moves'],
        tech_reqs: ['Control corporal extremo', 'Técnica progresiva'],
        physical_reqs: ['Fuerza superior', 'Potencia'],
        risks: ['Lesiones cervicales', 'Caídas'],
        examples: ['Red Bull BC One routines', 'Bboy battle sets'],
        techniques: [
          { name: 'B-boying (toprock, footwork, power moves)', risks: ['Lesiones cervicales y de muñecas'] }
        ],
        movements: [
          { name: 'Toprock', kind: 'base' },
          { name: 'Footwork', kind: 'base' },
          { name: 'Freeze', kind: 'acento' },
          { name: 'Windmill', kind: 'acento' },
          { name: 'Headspin', kind: 'acento' },
          { name: 'Flare', kind: 'acento' }
        ]
      }
    ]
  },
  {
    slug: 'terapeutica',
    name: 'Danza terapéutica y somática',
    description:
      'Enfoque en percepción corporal (propiocepción, interocepción). Regulación emocional y conciencia del movimiento.',
    subcategories: [
      {
        slug: 'danzaterapia',
        name: 'Danzaterapia',
        characteristics: ['Movimiento libre guiado', 'Expresión emocional'],
        tech_reqs: ['Conciencia corporal'],
        physical_reqs: ['Adaptabilidad'],
        risks: ['Activación emocional no contenida'],
        examples: ['Dance Movement Therapy session', 'Expressive movement workshop'],
        techniques: [
          { name: 'Dance Movement Therapy', risks: ['Falta de contención clínica'] }
        ],
        movements: [
          { name: 'Movimiento libre guiado', kind: 'base' },
          { name: 'Respiración con desplazamiento', kind: 'base' },
          { name: 'Gestos simbólicos', kind: 'base' },
          { name: 'Balanceos suaves', kind: 'transicion' },
          { name: 'Expansión–contracción emocional', kind: 'acento' },
          { name: 'Movimiento en círculo grupal', kind: 'transicion' }
        ]
      },
      {
        slug: 'contact-improvisation',
        name: 'Contact improvisation',
        characteristics: ['Uso del peso compartido', 'Improvisación física'],
        tech_reqs: ['Escucha corporal', 'Reacción inmediata'],
        physical_reqs: ['Fuerza funcional', 'Movilidad'],
        risks: ['Caídas', 'Lesiones por contacto'],
        examples: ['CI duet performance', 'CI jam session'],
        techniques: [
          { name: 'Contact Improvisation', risks: ['Lesiones por caídas mal recibidas'] }
        ],
        movements: [
          { name: 'Weight sharing', kind: 'base' },
          { name: 'Rolling contact', kind: 'base' },
          { name: 'Lifts orgánicos', kind: 'acento' },
          { name: 'Counterbalance', kind: 'base' },
          { name: 'Caída–recepción', kind: 'acento' },
          { name: 'Desplazamiento en contacto continuo', kind: 'transicion' }
        ]
      }
    ]
  }
];

// ---------- Seed ----------
function runSeed() {
  const countCat = db.prepare('SELECT COUNT(*) AS c FROM categories').get().c;
  if (countCat > 0) {
    console.log('[seed] Base de conocimiento ya cargada. Omitiendo.');
  } else {
    const insCat = db.prepare('INSERT INTO categories (slug,name,description,position) VALUES (?,?,?,?)');
    const insSub = db.prepare(
      `INSERT INTO subcategories
        (category_id,slug,name,characteristics,tech_reqs,physical_reqs,risks,examples)
        VALUES (?,?,?,?,?,?,?,?)`
    );
    const insTech = db.prepare('INSERT INTO techniques (subcategory_id,name,risks) VALUES (?,?,?)');
    const insMov = db.prepare(
      'INSERT INTO movements (technique_id,subcategory_id,name,kind,level) VALUES (?,?,?,?,?)'
    );

    const tx = db.transaction(() => {
      CATEGORIES.forEach((cat, i) => {
        const catId = insCat.run(cat.slug, cat.name, cat.description || '', i).lastInsertRowid;
        cat.subcategories.forEach((sub) => {
          const subId = insSub.run(
            catId,
            sub.slug,
            sub.name,
            J(sub.characteristics || []),
            J(sub.tech_reqs || []),
            J(sub.physical_reqs || []),
            J(sub.risks || []),
            J(sub.examples || [])
          ).lastInsertRowid;

          const techIds = [];
          (sub.techniques || []).forEach((t) => {
            const tid = insTech.run(subId, t.name, J(t.risks || [])).lastInsertRowid;
            techIds.push(tid);
          });

          (sub.movements || []).forEach((m, idx) => {
            const techniqueId = techIds[idx % Math.max(techIds.length, 1)] || null;
            insMov.run(techniqueId, subId, m.name, m.kind || 'base', m.level || 'basico');
          });
        });
      });
    });
    tx();
    console.log('[seed] Base de conocimiento cargada.');
  }

  // ---------- Usuarios por defecto ----------
  const countUsers = db.prepare('SELECT COUNT(*) AS c FROM users').get().c;
  if (countUsers === 0) {
    const hash = (pwd) => bcrypt.hashSync(pwd, 10);
    const insU = db.prepare(
      `INSERT INTO users (username,email,password_hash,role,display_name,status)
       VALUES (?,?,?,?,?,'active')`
    );
    insU.run('admin', 'admin@koreia.art', hash('admin123'), 'admin', 'Ágora Admin');
    insU.run('creador', 'creador@koreia.art', hash('creador123'), 'creator', 'Creador Demo');
    insU.run('espectador', 'user@koreia.art', hash('user123'), 'user', 'Espectadora Demo');
    console.log('[seed] Usuarios por defecto creados.');
    console.log('       admin / admin123');
    console.log('       creador / creador123');
    console.log('       espectador / user123');
  }
}

if (require.main === module) {
  runSeed();
  process.exit(0);
}

module.exports = runSeed;
