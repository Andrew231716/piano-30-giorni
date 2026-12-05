import type { MealRecipe } from './programTypes'

import { gymFoodMeals } from './gymFoodMeals'

export const MEAL_LIBRARY: MealRecipe[] = [
  {
    "id": "bf-yogurt-avena",
    "name": "Yogurt greco e avena",
    "description": "Colazione proteica con fibre e frutta",
    "ingredients": [
      {
        "name": "Yogurt greco 2%",
        "amount": "200 g"
      },
      {
        "name": "Avena",
        "amount": "40 g"
      },
      {
        "name": "Banana",
        "amount": "100 g"
      },
      {
        "name": "Mandorle",
        "amount": "10 g"
      }
    ],
    "steps": [
      "Mescola yogurt e avena.",
      "Aggiungi banana a fette e mandorle."
    ],
    "prepMinutes": 8,
    "macros": {
      "kcal": 390,
      "proteinG": 28,
      "carbsG": 48,
      "fatG": 10
    },
    "tags": [
      "colazione"
    ]
  },
  {
    "id": "bf-uova-pane",
    "name": "Uova strapazzate e pane",
    "description": "Colazione salata semplice",
    "ingredients": [
      {
        "name": "Uova",
        "amount": "2"
      },
      {
        "name": "Pane integrale",
        "amount": "50 g"
      },
      {
        "name": "Olio EVO",
        "amount": "5 g"
      },
      {
        "name": "Pomodorini",
        "amount": "100 g"
      }
    ],
    "steps": [
      "Cuoci le uova con poco olio.",
      "Servi con pane e pomodorini."
    ],
    "prepMinutes": 12,
    "macros": {
      "kcal": 360,
      "proteinG": 20,
      "carbsG": 28,
      "fatG": 18
    },
    "tags": [
      "colazione"
    ]
  },
  {
    "id": "bf-fiocchi-latte",
    "name": "Fiocchi d’avena e latte",
    "description": "Colazione calda veloce",
    "ingredients": [
      {
        "name": "Fiocchi d’avena",
        "amount": "50 g"
      },
      {
        "name": "Latte parzialmente scremato",
        "amount": "250 ml"
      },
      {
        "name": "Miele",
        "amount": "10 g"
      },
      {
        "name": "Mirtilli",
        "amount": "80 g"
      }
    ],
    "steps": [
      "Scalda latte e avena.",
      "Dolcifica con miele e aggiungi frutta."
    ],
    "prepMinutes": 10,
    "macros": {
      "kcal": 380,
      "proteinG": 16,
      "carbsG": 58,
      "fatG": 9
    },
    "tags": [
      "colazione"
    ]
  },
  {
    "id": "bf-ricotta-fichi",
    "name": "Ricotta, fichi e noci",
    "description": "Colazione mediterranea",
    "ingredients": [
      {
        "name": "Ricotta",
        "amount": "150 g"
      },
      {
        "name": "Fichi freschi o secchi ammollati",
        "amount": "80 g"
      },
      {
        "name": "Noci",
        "amount": "15 g"
      }
    ],
    "steps": [
      "Distribuisci ricotta.",
      "Aggiungi fichi e noci."
    ],
    "prepMinutes": 5,
    "macros": {
      "kcal": 370,
      "proteinG": 22,
      "carbsG": 28,
      "fatG": 18
    },
    "tags": [
      "colazione"
    ]
  },
  {
    "id": "bf-toast-avocado",
    "name": "Toast avocado e uovo",
    "description": "Colazione sostanziosa",
    "ingredients": [
      {
        "name": "Pane integrale",
        "amount": "60 g"
      },
      {
        "name": "Avocado",
        "amount": "60 g"
      },
      {
        "name": "Uovo",
        "amount": "1"
      },
      {
        "name": "Olio EVO",
        "amount": "3 g"
      }
    ],
    "steps": [
      "Tosta il pane.",
      "Schiaccia avocado, cuoci uovo e assembla."
    ],
    "prepMinutes": 12,
    "macros": {
      "kcal": 400,
      "proteinG": 16,
      "carbsG": 32,
      "fatG": 22
    },
    "tags": [
      "colazione"
    ]
  },
  {
    "id": "bf-skyr-frutta",
    "name": "Skyr e frutta mista",
    "description": "Colazione leggera e ricca di proteine",
    "ingredients": [
      {
        "name": "Skyr",
        "amount": "200 g"
      },
      {
        "name": "Mela",
        "amount": "120 g"
      },
      {
        "name": "Semi di zucca",
        "amount": "10 g"
      }
    ],
    "steps": [
      "Porziona lo skyr.",
      "Aggiungi mela a pezzi e semi."
    ],
    "prepMinutes": 5,
    "macros": {
      "kcal": 300,
      "proteinG": 28,
      "carbsG": 28,
      "fatG": 7
    },
    "tags": [
      "colazione"
    ]
  },
  {
    "id": "ms-frutto-yogurt",
    "name": "Frutto e yogurt",
    "description": "Spuntino mattutino semplice",
    "ingredients": [
      {
        "name": "Yogurt naturale",
        "amount": "125 g"
      },
      {
        "name": "Pera",
        "amount": "150 g"
      }
    ],
    "steps": [
      "Mangia yogurt e pera."
    ],
    "prepMinutes": 2,
    "macros": {
      "kcal": 170,
      "proteinG": 8,
      "carbsG": 28,
      "fatG": 3
    },
    "tags": [
      "spuntino"
    ]
  },
  {
    "id": "ms-crackers-feta",
    "name": "Crackers e feta",
    "description": "Spuntino salato",
    "ingredients": [
      {
        "name": "Crackers di farro",
        "amount": "30 g"
      },
      {
        "name": "Feta",
        "amount": "30 g"
      },
      {
        "name": "Cetriolo",
        "amount": "80 g"
      }
    ],
    "steps": [
      "Assaggia crackers con feta e cetriolo."
    ],
    "prepMinutes": 3,
    "macros": {
      "kcal": 210,
      "proteinG": 9,
      "carbsG": 18,
      "fatG": 11
    },
    "tags": [
      "spuntino"
    ]
  },
  {
    "id": "ms-smoothie",
    "name": "Smoothie banana e latte",
    "description": "Spuntino da bere",
    "ingredients": [
      {
        "name": "Banana",
        "amount": "100 g"
      },
      {
        "name": "Latte",
        "amount": "200 ml"
      },
      {
        "name": "Cacao amaro",
        "amount": "5 g"
      }
    ],
    "steps": [
      "Frulla tutti gli ingredienti."
    ],
    "prepMinutes": 4,
    "macros": {
      "kcal": 220,
      "proteinG": 9,
      "carbsG": 35,
      "fatG": 5
    },
    "tags": [
      "spuntino"
    ]
  },
  {
    "id": "ms-pane-marmellata",
    "name": "Pane e marmellata",
    "description": "Spuntino classico",
    "ingredients": [
      {
        "name": "Pane integrale",
        "amount": "40 g"
      },
      {
        "name": "Marmellata senza zuccheri aggiunti",
        "amount": "20 g"
      }
    ],
    "steps": [
      "Spalma la marmellata sul pane."
    ],
    "prepMinutes": 2,
    "macros": {
      "kcal": 160,
      "proteinG": 4,
      "carbsG": 32,
      "fatG": 1
    },
    "tags": [
      "spuntino"
    ]
  },
  {
    "id": "lu-riso-pollo",
    "name": "Riso, pollo e zucchine",
    "description": "Pranzo meal-prep classico",
    "ingredients": [
      {
        "name": "Riso",
        "amount": "80 g a crudo"
      },
      {
        "name": "Petto di pollo",
        "amount": "150 g"
      },
      {
        "name": "Zucchine",
        "amount": "200 g"
      },
      {
        "name": "Olio EVO",
        "amount": "10 g"
      }
    ],
    "steps": [
      "Cuoci il riso.",
      "Rosola il pollo e le zucchine.",
      "Assembla e condisci."
    ],
    "prepMinutes": 30,
    "macros": {
      "kcal": 620,
      "proteinG": 45,
      "carbsG": 68,
      "fatG": 16
    },
    "tags": [
      "pranzo"
    ],
    "portable": true
  },
  {
    "id": "lu-pasta-tonno",
    "name": "Pasta integrale, tonno e pomodorini",
    "description": "Primo completo",
    "ingredients": [
      {
        "name": "Pasta integrale",
        "amount": "80 g"
      },
      {
        "name": "Tonno al naturale",
        "amount": "120 g"
      },
      {
        "name": "Pomodorini",
        "amount": "150 g"
      },
      {
        "name": "Olio EVO",
        "amount": "10 g"
      }
    ],
    "steps": [
      "Cuoci la pasta.",
      "Scola e amalgama tonno, pomodorini e olio."
    ],
    "prepMinutes": 20,
    "macros": {
      "kcal": 600,
      "proteinG": 40,
      "carbsG": 66,
      "fatG": 16
    },
    "tags": [
      "pranzo"
    ],
    "portable": true
  },
  {
    "id": "lu-couscous-tacchino",
    "name": "Cous cous, tacchino e verdure",
    "description": "Pranzo leggero e aromatico",
    "ingredients": [
      {
        "name": "Cous cous",
        "amount": "70 g"
      },
      {
        "name": "Tacchino",
        "amount": "140 g"
      },
      {
        "name": "Peperoni e zucchine",
        "amount": "200 g"
      },
      {
        "name": "Olio EVO",
        "amount": "10 g"
      }
    ],
    "steps": [
      "Prepara il cous cous.",
      "Rosola verdure e tacchino.",
      "Unisci."
    ],
    "prepMinutes": 25,
    "macros": {
      "kcal": 535,
      "proteinG": 42,
      "carbsG": 58,
      "fatG": 15
    },
    "tags": [
      "pranzo"
    ],
    "portable": true
  },
  {
    "id": "lu-riso-salmone",
    "name": "Riso basmati, salmone e broccoli",
    "description": "Pranzo ricco di omega-3",
    "ingredients": [
      {
        "name": "Riso basmati",
        "amount": "75 g a crudo"
      },
      {
        "name": "Salmone",
        "amount": "140 g"
      },
      {
        "name": "Broccoli",
        "amount": "200 g"
      },
      {
        "name": "Olio EVO",
        "amount": "8 g"
      }
    ],
    "steps": [
      "Cuoci riso e broccoli.",
      "Cuoci il salmone in padella.",
      "Servi."
    ],
    "prepMinutes": 28,
    "macros": {
      "kcal": 640,
      "proteinG": 40,
      "carbsG": 62,
      "fatG": 22
    },
    "tags": [
      "pranzo"
    ],
    "portable": true
  },
  {
    "id": "lu-pasta-legumi",
    "name": "Pasta e legumi con verdure",
    "description": "Primo vegetariano",
    "ingredients": [
      {
        "name": "Pasta",
        "amount": "70 g"
      },
      {
        "name": "Lenticchie lessate",
        "amount": "150 g"
      },
      {
        "name": "Verdure miste",
        "amount": "200 g"
      },
      {
        "name": "Olio EVO",
        "amount": "10 g"
      }
    ],
    "steps": [
      "Cuoci pasta e verdure.",
      "Amalgama con le lenticchie e l’olio."
    ],
    "prepMinutes": 25,
    "macros": {
      "kcal": 590,
      "proteinG": 28,
      "carbsG": 85,
      "fatG": 14
    },
    "tags": [
      "pranzo"
    ],
    "portable": true
  },
  {
    "id": "lu-insalata-ceci",
    "name": "Insalata di ceci, uova e verdure",
    "description": "Pranzo freddo trasportabile",
    "ingredients": [
      {
        "name": "Ceci lessati",
        "amount": "180 g"
      },
      {
        "name": "Uova",
        "amount": "2"
      },
      {
        "name": "Insalata mista",
        "amount": "120 g"
      },
      {
        "name": "Olio EVO",
        "amount": "10 g"
      }
    ],
    "steps": [
      "Sbatti uova sode.",
      "Mescola ceci, uova, verdure e olio."
    ],
    "prepMinutes": 15,
    "macros": {
      "kcal": 560,
      "proteinG": 30,
      "carbsG": 42,
      "fatG": 28
    },
    "tags": [
      "pranzo"
    ],
    "portable": true
  },
  {
    "id": "lu-patate-merluzzo",
    "name": "Patate, merluzzo e fagiolini",
    "description": "Pranzo bianco e leggero",
    "ingredients": [
      {
        "name": "Patate",
        "amount": "250 g"
      },
      {
        "name": "Merluzzo",
        "amount": "180 g"
      },
      {
        "name": "Fagiolini",
        "amount": "200 g"
      },
      {
        "name": "Olio EVO",
        "amount": "10 g"
      }
    ],
    "steps": [
      "Lessare patate e fagiolini.",
      "Cuoci il merluzzo.",
      "Condisci con olio."
    ],
    "prepMinutes": 30,
    "macros": {
      "kcal": 478,
      "proteinG": 40,
      "carbsG": 48,
      "fatG": 14
    },
    "tags": [
      "pranzo"
    ],
    "portable": true
  },
  {
    "id": "lu-farro-pollo",
    "name": "Farro, pollo e melanzane",
    "description": "Pranzo rustico",
    "ingredients": [
      {
        "name": "Farro",
        "amount": "80 g a crudo"
      },
      {
        "name": "Pollo",
        "amount": "140 g"
      },
      {
        "name": "Melanzane",
        "amount": "200 g"
      },
      {
        "name": "Olio EVO",
        "amount": "10 g"
      }
    ],
    "steps": [
      "Cuoci il farro.",
      "Rosola pollo e melanzane.",
      "Unisci."
    ],
    "prepMinutes": 35,
    "macros": {
      "kcal": 568,
      "proteinG": 42,
      "carbsG": 64,
      "fatG": 16
    },
    "tags": [
      "pranzo"
    ],
    "portable": true
  },
  {
    "id": "lu-weekend-pizza",
    "name": "Pizza margherita e insalata",
    "description": "Opzione weekend fuori",
    "ingredients": [
      {
        "name": "Pizza margherita",
        "amount": "1 porzione media"
      },
      {
        "name": "Insalata mista",
        "amount": "150 g"
      },
      {
        "name": "Olio EVO",
        "amount": "5 g"
      }
    ],
    "steps": [
      "Ordina o prepara pizza.",
      "Accompagna con insalata."
    ],
    "prepMinutes": 5,
    "macros": {
      "kcal": 720,
      "proteinG": 28,
      "carbsG": 90,
      "fatG": 24
    },
    "tags": [
      "pranzo",
      "weekend"
    ],
    "weekendFriendly": true
  },
  {
    "id": "lu-weekend-pasta",
    "name": "Pasta al pomodoro e contorno",
    "description": "Pasto fuori flessibile",
    "ingredients": [
      {
        "name": "Pasta al pomodoro",
        "amount": "circa 90 g pasta cruda (porzione ristorante)"
      },
      {
        "name": "Verdure di stagione",
        "amount": "150 g contorno"
      },
      {
        "name": "Pane",
        "amount": "facoltativo 30 g"
      }
    ],
    "steps": [
      "Scegli porzione normale.",
      "Aggiungi verdure."
    ],
    "prepMinutes": 5,
    "macros": {
      "kcal": 630,
      "proteinG": 22,
      "carbsG": 95,
      "fatG": 18
    },
    "tags": [
      "pranzo",
      "weekend"
    ],
    "weekendFriendly": true
  },
  {
    "id": "as-skyr",
    "name": "Skyr semplice",
    "description": "Spuntino proteico",
    "ingredients": [
      {
        "name": "Skyr",
        "amount": "150 g"
      }
    ],
    "steps": [
      "Porziona e gusta."
    ],
    "prepMinutes": 1,
    "macros": {
      "kcal": 100,
      "proteinG": 17,
      "carbsG": 6,
      "fatG": 0
    },
    "tags": [
      "spuntino"
    ]
  },
  {
    "id": "as-frutta-noci",
    "name": "Frutta e noci",
    "description": "Spuntino bilanciato",
    "ingredients": [
      {
        "name": "Mela o arancia",
        "amount": "150 g"
      },
      {
        "name": "Noci",
        "amount": "15 g"
      }
    ],
    "steps": [
      "Mangia frutta e noci."
    ],
    "prepMinutes": 2,
    "macros": {
      "kcal": 190,
      "proteinG": 3,
      "carbsG": 22,
      "fatG": 11
    },
    "tags": [
      "spuntino"
    ]
  },
  {
    "id": "as-cioccolato-yogurt",
    "name": "Yogurt e cioccolato fondente",
    "description": "Piccolo piacere consapevole",
    "ingredients": [
      {
        "name": "Yogurt greco",
        "amount": "100 g"
      },
      {
        "name": "Cioccolato fondente 70%",
        "amount": "15 g"
      }
    ],
    "steps": [
      "Assaggia yogurt e cioccolato senza fretta."
    ],
    "prepMinutes": 2,
    "macros": {
      "kcal": 180,
      "proteinG": 10,
      "carbsG": 12,
      "fatG": 10
    },
    "tags": [
      "spuntino"
    ],
    "includesSweet": true
  },
  {
    "id": "as-hummus-carote",
    "name": "Hummus e carote",
    "description": "Spuntino salato",
    "ingredients": [
      {
        "name": "Hummus",
        "amount": "60 g"
      },
      {
        "name": "Carote",
        "amount": "120 g"
      }
    ],
    "steps": [
      "Usa le carote per intingere l’hummus."
    ],
    "prepMinutes": 3,
    "macros": {
      "kcal": 170,
      "proteinG": 6,
      "carbsG": 16,
      "fatG": 9
    },
    "tags": [
      "spuntino"
    ]
  },
  {
    "id": "dn-pesce-patate",
    "name": "Pesce, patate e verdure",
    "description": "Cena classica",
    "ingredients": [
      {
        "name": "Pesce bianco",
        "amount": "180 g"
      },
      {
        "name": "Patate",
        "amount": "200 g"
      },
      {
        "name": "Verdure",
        "amount": "200 g"
      },
      {
        "name": "Olio EVO",
        "amount": "10 g"
      }
    ],
    "steps": [
      "Cuoci pesce e patate.",
      "Aggiungi verdure e olio."
    ],
    "prepMinutes": 30,
    "macros": {
      "kcal": 472,
      "proteinG": 40,
      "carbsG": 42,
      "fatG": 16
    },
    "tags": [
      "cena"
    ]
  },
  {
    "id": "dn-omelette-insalata",
    "name": "Omelette e insalata",
    "description": "Cena veloce",
    "ingredients": [
      {
        "name": "Uova",
        "amount": "3"
      },
      {
        "name": "Spinaci",
        "amount": "100 g"
      },
      {
        "name": "Insalata",
        "amount": "150 g"
      },
      {
        "name": "Olio EVO",
        "amount": "8 g"
      }
    ],
    "steps": [
      "Prepara omelette con spinaci.",
      "Servi con insalata."
    ],
    "prepMinutes": 15,
    "macros": {
      "kcal": 420,
      "proteinG": 28,
      "carbsG": 8,
      "fatG": 30
    },
    "tags": [
      "cena"
    ]
  },
  {
    "id": "dn-tacchino-quinoa",
    "name": "Tacchino e quinoa",
    "description": "Cena bilanciata",
    "ingredients": [
      {
        "name": "Tacchino",
        "amount": "150 g"
      },
      {
        "name": "Quinoa",
        "amount": "60 g a crudo"
      },
      {
        "name": "Zucchine",
        "amount": "200 g"
      },
      {
        "name": "Olio EVO",
        "amount": "8 g"
      }
    ],
    "steps": [
      "Cuoci quinoa e tacchino.",
      "Aggiungi zucchine."
    ],
    "prepMinutes": 25,
    "macros": {
      "kcal": 454,
      "proteinG": 42,
      "carbsG": 40,
      "fatG": 14
    },
    "tags": [
      "cena"
    ]
  },
  {
    "id": "dn-zuppa-ceci",
    "name": "Zuppa di ceci e pane",
    "description": "Cena calda vegetariana",
    "ingredients": [
      {
        "name": "Ceci",
        "amount": "180 g lessati"
      },
      {
        "name": "Brodo vegetale",
        "amount": "300 ml"
      },
      {
        "name": "Pane integrale",
        "amount": "40 g"
      },
      {
        "name": "Olio EVO",
        "amount": "8 g"
      }
    ],
    "steps": [
      "Scalda ceci nel brodo.",
      "Servi con pane e olio."
    ],
    "prepMinutes": 20,
    "macros": {
      "kcal": 450,
      "proteinG": 20,
      "carbsG": 55,
      "fatG": 14
    },
    "tags": [
      "cena"
    ]
  },
  {
    "id": "dn-pollo-insalata",
    "name": "Pollo grigliato e contorno",
    "description": "Cena leggera",
    "ingredients": [
      {
        "name": "Pollo",
        "amount": "160 g"
      },
      {
        "name": "Patate lesse",
        "amount": "150 g"
      },
      {
        "name": "Insalata",
        "amount": "150 g"
      },
      {
        "name": "Olio EVO",
        "amount": "8 g"
      }
    ],
    "steps": [
      "Griglia il pollo.",
      "Servi con patate e insalata."
    ],
    "prepMinutes": 25,
    "macros": {
      "kcal": 480,
      "proteinG": 44,
      "carbsG": 30,
      "fatG": 16
    },
    "tags": [
      "cena"
    ]
  },
  {
    "id": "dn-uova-verdure",
    "name": "Uova al tegamino e verdure",
    "description": "Cena minimale",
    "ingredients": [
      {
        "name": "Uova",
        "amount": "2"
      },
      {
        "name": "Verdure saltate",
        "amount": "250 g"
      },
      {
        "name": "Pane",
        "amount": "40 g"
      },
      {
        "name": "Olio EVO",
        "amount": "8 g"
      }
    ],
    "steps": [
      "Cuoci uova e verdure.",
      "Accompagna con pane."
    ],
    "prepMinutes": 15,
    "macros": {
      "kcal": 430,
      "proteinG": 22,
      "carbsG": 28,
      "fatG": 24
    },
    "tags": [
      "cena"
    ]
  },
  {
    "id": "dn-salmone-insalata",
    "name": "Salmone e verdure al vapore",
    "description": "Cena ricca",
    "ingredients": [
      {
        "name": "Salmone",
        "amount": "140 g"
      },
      {
        "name": "Broccoli e carote",
        "amount": "250 g"
      },
      {
        "name": "Olio EVO",
        "amount": "5 g"
      }
    ],
    "steps": [
      "Cuoci salmone.",
      "Vaporizza verdure e condisci."
    ],
    "prepMinutes": 20,
    "macros": {
      "kcal": 460,
      "proteinG": 36,
      "carbsG": 16,
      "fatG": 26
    },
    "tags": [
      "cena"
    ]
  },
  {
    "id": "dn-weekend-gelato",
    "name": "Cena normale + gelato artigianale",
    "description": "Piacere weekend bilanciato",
    "ingredients": [
      {
        "name": "Cena proteica leggera",
        "amount": "150 g pollo + 200 g verdure (orientativo)"
      },
      {
        "name": "Gelato artigianale",
        "amount": "2 palline (circa 100 g)"
      }
    ],
    "steps": [
      "Completa la cena.",
      "Gusta il gelato senza compensazioni."
    ],
    "prepMinutes": 20,
    "macros": {
      "kcal": 650,
      "proteinG": 35,
      "carbsG": 55,
      "fatG": 28
    },
    "tags": [
      "cena",
      "weekend"
    ],
    "weekendFriendly": true,
    "includesSweet": true
  },
  ...gymFoodMeals,
]

export const MEAL_BY_ID: Record<string, MealRecipe> = Object.fromEntries(
  MEAL_LIBRARY.map((m) => [m.id, m]),
)
