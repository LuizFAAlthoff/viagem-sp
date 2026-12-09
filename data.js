// Roteiro da viagem a São Paulo (21–30 dez), gerado a partir do quadro.
// Cada parada: p = lugar (chave em places), dur = minutos no local,
// open = não chegar antes de (espera se chegar cedo), by = chegar até (avisa se atrasar),
// via = como chegar nela (foot | car | bus | transit), min = minutos fixos do trajeto,
// kind = place | meet | meal | hub | home, star = prioridade.
window.TRIP = {
  places: {
    congonhas: [-23.62741, -46.65556],
    santoandre: [-23.65738, -46.53264],
    republica: [-23.54317, -46.64252],
    copan: [-23.54659, -46.64453],
    galeriarock: [-23.54427, -46.63911],
    sesc24: [-23.54425, -46.64000],
    theatro: [-23.54528, -46.63864],
    anhangabau: [-23.54552, -46.63674],
    ouvidor63: [-23.54933, -46.63820],
    minhocao: [-23.53648, -46.65082],
    italia: [-23.54553, -46.64358],
    pinacoteca: [-23.53427, -46.63391],
    luz: [-23.53512, -46.63539],
    jardimluz: [-23.53290, -46.63498],
    salasp: [-23.53422, -46.63983],
    artesacra: [-23.53030, -46.63131],
    saobento: [-23.54339, -46.63416],
    mercadao: [-23.54173, -46.62952],
    pateo: [-23.54802, -46.63302],
    se: [-23.55127, -46.63437],
    martinelli: [-23.54552, -46.63524],
    liberdade: [-23.55497, -46.63550],
    tiete: [-23.51660, -46.62410],
    campinas: [-22.90564, -47.05956],
    rodcampinas: [-22.90589, -47.07257],
    zulai: [-23.58695, -46.88301],
    odsalling: [-23.62108, -46.87249],
    kinkakuji: [-23.74606, -46.86535],
    casarosas: [-23.57110, -46.64517],
    paulista: [-23.56420, -46.65380],
    gusmao: [-23.56365, -46.65680],
    masp: [-23.56150, -46.65596],
    trianon: [-23.56280, -46.65783],
    conjnacional: [-23.55904, -46.66024],
    augusta: [-23.55443, -46.65628],
    domorione: [-23.56017, -46.64582],
    consolacao: [-23.55060, -46.65723],
    villalobos: [-23.54628, -46.72373],
    batata: [-23.56614, -46.69401],
    mercpinheiros: [-23.56562, -46.69241],
    jockey: [-23.58041, -46.69749],
    parquepovo: [-23.58799, -46.68828],
    jk: [-23.59136, -46.68977],
    estaiada: [-23.61210, -46.69962],
    zoo: [-23.65268, -46.61639],
    jbotanico: [-23.64150, -46.62566],
    ipiranga: [-23.58558, -46.60972],
    independencia: [-23.58068, -46.60931],
    aquario: [-23.59275, -46.61459],
    ibirapuera: [-23.58771, -46.65852],
    afro: [-23.58389, -46.65919],
    saojudas: [-23.62713, -46.64311]
  },

  days: [
    {
      id: "21", wd: "Seg", date: "21/12", title: "Chegada", region: "Congonhas → Santo André",
      mode: "car", start: "20:45", limited: true, color: "#5b6b82",
      stops: [
        { p: "congonhas", name: "Pouso em Congonhas", kind: "hub", open: "20:45", dur: 40, note: "Desembarque e bagagem." },
        { p: "santoandre", name: "Jantar (região de Santo André)", kind: "meal", dur: 75, note: "Local exato a definir: o ponto no mapa é o centro de Santo André." }
      ],
      notes: ["Chegada à noite: só jantar e descansar."]
    },
    {
      id: "22", wd: "Ter", date: "22/12", title: "Centro novo", region: "República e Anhangabaú",
      mode: "foot", start: "10:00", color: "#e0552f",
      howto: "De Santo André: trem Linha 10 até o Brás e metrô Linha 3 até a estação Anhangabaú (cerca de 1h). Saiam por volta das 9h.",
      stops: [
        { p: "ouvidor63", name: "Centro Cultural Ouvidor 63", dur: 45, note: "Ocupação artística: confira se há visita aberta no dia." },
        { p: "anhangabau", name: "Vale do Anhangabaú", dur: 20 },
        { p: "theatro", name: "Theatro Municipal", dur: 60, note: "Há visitas guiadas em alguns horários; confira antes." },
        { p: "sesc24", name: "Sesc 24 de Maio (terraço)", dur: 90, note: "Almoço na comedoria e vista do terraço." },
        { p: "galeriarock", name: "Galeria do Rock", dur: 60 },
        { p: "republica", name: "Praça da República", dur: 30 },
        { p: "minhocao", name: "Minhocão", dur: 40, note: "Elevado João Goulart, na Santa Cecília." },
        { p: "copan", name: "Edifício Copan", dur: 30, note: "Térreo com galeria, cafés e lojas." },
        { p: "italia", name: "Edifício Itália", open: "18:00", dur: 90, note: "Vista do alto do prédio; o sol se põe por volta das 19h." },
        { name: "Jantar com amigos", kind: "meet", open: "20:00", dur: 120, travel: 20, note: "Horário livre: escolham o lugar com eles." }
      ],
      notes: ["Ordem ajustada para fechar o dia no Edifício Itália ao pôr do sol."]
    },
    {
      id: "23", wd: "Qua", date: "23/12", title: "Luz e Centro velho", region: "Luz, Centro velho e Liberdade",
      mode: "foot", start: "09:00", color: "#1f8f84",
      howto: "De Santo André: trem Linha 10 até o Brás e metrô até a Luz (cerca de 1h). Saiam por volta das 8h.",
      stops: [
        { p: "artesacra", name: "Museu de Arte Sacra", dur: 45, note: "Confira se abre às 9h." },
        { p: "jardimluz", name: "Jardim da Luz", dur: 20 },
        { p: "pinacoteca", name: "Pinacoteca", star: true, open: "10:00", dur: 120, note: "Prioridade. Fecha às terças, por isso fica na quarta." },
        { p: "luz", name: "Estação da Luz", dur: 15 },
        { p: "salasp", name: "Sala São Paulo", dur: 20, note: "Na Estação Júlio Prestes; há visitas guiadas em alguns dias." },
        { p: "mercadao", name: "Mercadão (almoço)", kind: "meal", dur: 75, note: "Os clássicos: sanduíche de mortadela e pastel de bacalhau." },
        { p: "saobento", name: "Mosteiro de São Bento", dur: 40 },
        { p: "martinelli", name: "Edifício Martinelli", dur: 40, note: "O terraço tem visitas com agendamento." },
        { p: "pateo", name: "Pateo do Collegio", dur: 35 },
        { p: "se", name: "Catedral da Sé", dur: 35 },
        { p: "liberdade", name: "Liberdade (jantar)", kind: "meal", open: "18:30", dur: 90 }
      ],
      notes: ["Durmam cedo: Campinas amanhã."]
    },
    {
      id: "24", wd: "Qui", date: "24/12", title: "Campinas", region: "Santo André → Campinas", modeLabel: "ônibus",
      mode: "car", start: "08:00", limited: true, color: "#7d5ba6",
      howto: "Ônibus para Campinas saem do Tietê e da Barra Funda. Comprem a passagem antes: na semana do Natal eles lotam.",
      stops: [
        { p: "santoandre", name: "Saída de Santo André", kind: "home", dur: 0 },
        { p: "tiete", name: "Terminal Rodoviário Tietê", kind: "hub", via: "transit", min: 60, dur: 30, note: "Trem e metrô, ou app. Cheguem com antecedência." },
        { p: "rodcampinas", name: "Rodoviária de Campinas", kind: "hub", via: "bus", min: 100, dur: 15 },
        { p: "campinas", name: "Parentes em Campinas", kind: "meet", dur: null, note: "Véspera de Natal com a família. O ponto no mapa é o centro de Campinas." }
      ],
      notes: ["Véspera de Natal: em SP, comércio e atrações fecham mais cedo."]
    },
    {
      id: "25", wd: "Sex", date: "25/12", title: "Natal", region: "Campinas → SP à noite", modeLabel: "ônibus",
      mode: "car", start: "09:00", limited: true, color: "#a86b7c",
      stops: [
        { p: "campinas", name: "Natal com os parentes", kind: "meet", dur: 360 },
        { p: "rodcampinas", name: "Rodoviária de Campinas", kind: "hub", dur: 30 },
        { p: "tiete", name: "Terminal Rodoviário Tietê", kind: "hub", via: "bus", min: 100, dur: 10 },
        { name: "Noite: amigos em SP", kind: "meet", open: "20:00", dur: 150, travel: 45, note: "Local a combinar." }
      ],
      notes: ["Natal: quase tudo fecha em SP. Voltem à tarde para a noite com os amigos."]
    },
    {
      id: "26", wd: "Sáb", date: "26/12", title: "Templos", region: "Templos em Cotia",
      mode: "car", start: "08:00", color: "#d98a1c",
      howto: "De carro ou app. Cotia e Itapecerica ficam a cerca de 1h30 de Santo André.",
      stops: [
        { p: "santoandre", name: "Saída de Santo André", kind: "home", dur: 0 },
        { p: "zulai", name: "Templo Zu Lai", star: true, open: "09:30", dur: 120, note: "Prioridade." },
        { name: "Almoço", kind: "meal", dur: 60, note: "Perto do templo ou em Cotia." },
        { p: "odsalling", name: "Templo Odsal Ling", dur: 60 },
        { p: "kinkakuji", name: "Kinkaku-Ji do Brasil", dur: 60, note: "Confirmem se está aberto à visitação." },
        { p: "santoandre", name: "Volta para Santo André", kind: "home", dur: 0 },
        { name: "Jantar com amigos", kind: "meet", open: "20:00", dur: 120, travel: 15 }
      ],
      notes: ["Saiam cedo: o trajeto é longo."]
    },
    {
      id: "27", wd: "Dom", date: "27/12", title: "Paulista aberta", region: "Paulista aberta e Bixiga",
      mode: "foot", start: "09:30", color: "#c8336a",
      howto: "De Santo André: trem Linha 10 e metrô até a estação Brigadeiro (cerca de 1h10).",
      stops: [
        { p: "domorione", name: "Feira do Bixiga", dur: 60, note: "Antiguidades e comida, só aos domingos, na Praça Dom Orione." },
        { p: "casarosas", name: "Casa das Rosas", dur: 30 },
        { p: "paulista", name: "Av. Paulista (sem carros)", dur: 30, note: "Aos domingos a avenida fecha para carros." },
        { p: "masp", name: "MASP", open: "10:00", dur: 90 },
        { name: "Almoço", kind: "meal", dur: 60 },
        { p: "trianon", name: "Parque Trianon", dur: 20 },
        { p: "gusmao", name: "Praça Alexandre de Gusmão", dur: 10 },
        { p: "conjnacional", name: "Conjunto Nacional", dur: 35, note: "Livraria e galeria no térreo." },
        { p: "consolacao", name: "Cemitério da Consolação", by: "17:30", dur: 30, note: "Fecha no fim da tarde." },
        { p: "augusta", name: "Rua Augusta", dur: 50 },
        { name: "Jantar com amigos", kind: "meet", open: "19:30", dur: 120, travel: 15 }
      ],
      notes: ["Domingo a Paulista fecha para carros e há feira na Praça Dom Orione."]
    },
    {
      id: "28", wd: "Seg", date: "28/12", title: "Zona Oeste", region: "Pinheiros e Zona Oeste",
      mode: "car", start: "08:30", limited: true, color: "#2f6fd6",
      howto: "De carro ou app; entre lugares vizinhos, a pé.",
      stops: [
        { p: "santoandre", name: "Saída de Santo André", kind: "home", dur: 0 },
        { p: "villalobos", name: "Parque Villa-Lobos", dur: 90 },
        { p: "batata", name: "Largo da Batata", dur: 20 },
        { p: "mercpinheiros", name: "Mercado de Pinheiros (almoço)", kind: "meal", via: "foot", dur: 75 },
        { p: "jockey", name: "Jockey Club", dur: 45 },
        { p: "parquepovo", name: "Parque do Povo", dur: 45 },
        { p: "jk", name: "Shopping JK Iguatemi", via: "foot", dur: 120 },
        { p: "estaiada", name: "Ponte Estaiada", open: "19:30", dur: 30, note: "Iluminada à noite." },
        { p: "santoandre", name: "Volta para Santo André", kind: "home", dur: 0 }
      ],
      notes: ["Segunda: museus e Sescs fecham. Dia de parques e compras."]
    },
    {
      id: "29", wd: "Ter", date: "29/12", title: "Ipiranga", region: "Ipiranga e zoológico",
      mode: "car", start: "08:15", color: "#2b8a46",
      toggle: { key: "zoo", label: "Com zoológico", off: "Sem zoológico" },
      stops: [
        { p: "santoandre", name: "Saída de Santo André", kind: "home", dur: 0 },
        { p: "zoo", name: "Zoológico", maybe: true, open: "09:00", dur: 165 },
        { p: "jbotanico", name: "Jardim Botânico", maybe: true, dur: 45 },
        { name: "Almoço", kind: "meal", dur: 60 },
        { p: "ipiranga", name: "Museu do Ipiranga", dur: 105 },
        { p: "independencia", name: "Parque da Independência", via: "foot", dur: 25 },
        { p: "aquario", name: "Aquário de São Paulo", via: "foot", dur: 75, note: "Confiram o último horário de entrada." },
        { p: "santoandre", name: "Volta para Santo André", kind: "home", dur: 0 },
        { name: "Jantar com amigos", kind: "meet", open: "20:00", dur: 120, travel: 15 }
      ],
      altStart: "09:30",
      alt: [
        { p: "santoandre", name: "Saída de Santo André", kind: "home", dur: 0 },
        { p: "ipiranga", name: "Museu do Ipiranga", open: "10:00", dur: 120 },
        { p: "independencia", name: "Parque da Independência", via: "foot", dur: 30 },
        { name: "Almoço", kind: "meal", dur: 60 },
        { p: "aquario", name: "Aquário de São Paulo", via: "foot", dur: 90 },
        { p: "santoandre", name: "Volta para Santo André", kind: "home", dur: 0 },
        { name: "Jantar com amigos", kind: "meet", open: "20:00", dur: 120, travel: 15 }
      ],
      notes: ["O zoológico ainda está em aberto: use o botão para ver o dia com ou sem ele."]
    },
    {
      id: "30", wd: "Qua", date: "30/12", title: "Partida", region: "Ibirapuera → Congonhas",
      mode: "car", start: "08:30", limited: true, color: "#b3261e",
      howto: "Levem a bagagem no carro: o dia termina no aeroporto.",
      stops: [
        { p: "santoandre", name: "Saída de Santo André (com bagagem)", kind: "home", dur: 0 },
        { p: "ibirapuera", name: "Parque Ibirapuera", dur: 105 },
        { p: "afro", name: "Museu Afro Brasil", via: "foot", open: "10:00", dur: 90 },
        { name: "Almoço", kind: "meal", dur: 60 },
        { p: "saojudas", name: "Santuário São Judas Tadeu", dur: 40 },
        { p: "congonhas", name: "Congonhas · voo às 18:30", kind: "hub", by: "16:30", dur: 0, note: "Cheguem cerca de 2h antes do voo." }
      ],
      notes: ["Voo às 18:30: estejam em Congonhas por volta das 16:30."]
    }
  ]
};
