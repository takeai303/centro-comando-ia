import { STOCK, unsplash } from "./site-photos";
// Biblioteca de nichos do Gerador de Sites: paleta, serviços com preço sugerido, textos e prompt de foto.
// Usada como padrão (funciona sem OpenAI e sem Google Places) e como base para a IA.
export type NicheService = { name: string; description: string; price: string };
export type Niche = {
  id: string; label: string; emoji: string;
  palette: { primary: string; secondary: string; accent: string };
  headline: string; subtitle: string; services: NicheService[];
  testimonial: { name: string; text: string };
  hours: string[]; highlights: string[]; photo: string; cta: string;
};

const H_COM = ["Segunda a sexta: 09:00 – 19:00", "Sábado: 09:00 – 14:00", "Domingo: fechado"];
const H_FOOD = ["Terça a quinta: 18:00 – 23:00", "Sexta e sábado: 18:00 – 00:00", "Domingo: 18:00 – 23:00", "Segunda: fechado"];
const H_SAUDE = ["Segunda a sexta: 08:00 – 18:00", "Sábado: 08:00 – 12:00", "Domingo: fechado"];

const n = (id: string, label: string, emoji: string, primary: string, secondary: string, accent: string, headline: string, subtitle: string,
  services: [string, string, string][], testimonial: [string, string], hours: string[], highlights: string[], photo: string, cta = "Agendar no WhatsApp"): Niche => ({
  id, label, emoji, palette: { primary, secondary, accent }, headline, subtitle,
  services: services.map(([name, description, price]) => ({ name, description, price })),
  testimonial: { name: testimonial[0], text: testimonial[1] }, hours, highlights, photo, cta,
});

export const NICHES: Niche[] = [
  n("barbearia", "Barbearia", "💈", "#8b5a2b", "#0f0b08", "#d9b48a", "Seu estilo, no corte perfeito", "Cortes modernos, barba alinhada e um ambiente feito para você relaxar.",
    [["Corte masculino", "Tesoura ou máquina, finalizado com pomada.", "R$ 45"], ["Barba completa", "Toalha quente, navalha e hidratação.", "R$ 35"], ["Corte + barba", "O combo mais pedido da casa.", "R$ 70"], ["Pigmentação", "Disfarce de falhas no cabelo e barba.", "R$ 30"]],
    ["Rafael M.", "Melhor barbearia da região! Atendimento top, ambiente massa e o corte ficou exatamente como eu queria."], H_COM, ["+5.000 cortes realizados", "Barbeiros certificados", "Agendamento sem fila"], "modern barbershop interior, barber cutting hair of a client, warm moody lighting, leather chairs"),
  n("odontologia", "Odontologia", "🦷", "#0ea5e9", "#0c4a6e", "#7dd3fc", "Seu sorriso merece o melhor cuidado", "Tratamentos odontológicos modernos, sem dor e com atendimento humanizado.",
    [["Avaliação completa", "Consulta com diagnóstico e plano de tratamento.", "Agendar"], ["Limpeza e profilaxia", "Remoção de tártaro e polimento.", "R$ 150"], ["Clareamento dental", "Dentes até 4 tons mais brancos.", "R$ 690"], ["Implantes", "Reabilitação com segurança e tecnologia.", "Sob avaliação"]],
    ["Juliana R.", "Tinha muito medo de dentista e fui super bem tratada. Fiz o clareamento e amei o resultado!"], H_SAUDE, ["Equipamentos de última geração", "Atendimento sem dor", "Parcelamento facilitado"], "modern bright dental clinic, smiling patient in dental chair, clean white and light blue tones"),
  n("pizzaria", "Pizzaria", "🍕", "#dc2626", "#1c1917", "#f59e0b", "A pizza que a sua noite merece", "Massa de fermentação natural, ingredientes selecionados e forno a lenha.",
    [["Pizza Margherita", "Molho artesanal, muçarela de búfala e manjericão.", "R$ 59"], ["Pizza Calabresa", "Calabresa fatiada, cebola roxa e azeitonas.", "R$ 55"], ["Pizza Quatro Queijos", "Muçarela, provolone, parmesão e gorgonzola.", "R$ 65"], ["Pizza Doce", "Chocolate com morangos frescos.", "R$ 49"]],
    ["Carla S.", "Melhor pizza da cidade, chegou quentinha e muito bem recheada. Já virou tradição de sexta aqui em casa!"], H_FOOD, ["Forno a lenha", "Entrega rápida", "Massa artesanal"], "rustic artisan pizza coming out of a wood fired oven, melted mozzarella, dark moody food photography", "Pedir no WhatsApp"),
  n("estetica", "Clínica Estética", "✨", "#b76e79", "#2b1b1f", "#f3d1d6", "Realce sua beleza natural", "Procedimentos estéticos com tecnologia, segurança e resultados visíveis.",
    [["Limpeza de pele", "Higienização profunda e hidratação.", "R$ 180"], ["Harmonização facial", "Equilíbrio e contorno com naturalidade.", "Sob avaliação"], ["Botox", "Suavize linhas de expressão.", "R$ 890"], ["Drenagem linfática", "Redução de inchaço e bem-estar.", "R$ 140"]],
    ["Fernanda L.", "Profissionais incríveis! Fiz harmonização e ficou super natural, exatamente como eu queria."], H_SAUDE, ["Profissionais especializados", "Produtos certificados", "Resultados naturais"], "luxury aesthetic clinic room, soft pink and gold tones, woman receiving facial treatment, elegant"),
  n("advocacia", "Advocacia", "⚖️", "#b08d57", "#0f172a", "#e2c99a", "Seus direitos defendidos com excelência", "Assessoria jurídica estratégica, ética e próxima de você.",
    [["Direito Trabalhista", "Rescisões, horas extras e acordos.", "Consulta"], ["Direito de Família", "Divórcio, guarda e pensão.", "Consulta"], ["Direito Previdenciário", "Aposentadorias e benefícios do INSS.", "Consulta"], ["Direito Civil", "Contratos, cobranças e indenizações.", "Consulta"]],
    ["Marcos A.", "Fui muito bem orientado do início ao fim. Profissionais sérios e que realmente se importam com o cliente."], H_COM, ["+10 anos de experiência", "Atendimento online em todo o Brasil", "Sigilo absoluto"], "elegant law office with books, wooden desk, scales of justice, navy and gold tones", "Falar com um advogado"),
  n("oficina", "Oficina Mecânica", "🔧", "#f97316", "#111827", "#fdba74", "Seu carro em boas mãos", "Mecânica de confiança, diagnóstico preciso e preço justo.",
    [["Revisão completa", "Checklist de 40 itens.", "R$ 199"], ["Troca de óleo", "Óleo e filtro com mão de obra.", "R$ 149"], ["Freios", "Pastilhas, discos e fluido.", "Orçamento"], ["Diagnóstico eletrônico", "Scanner de última geração.", "R$ 90"]],
    ["Paulo H.", "Honestos e rápidos. Explicaram tudo o que precisava ser feito e o preço foi justo. Recomendo!"], H_COM, ["Garantia nos serviços", "Peças originais", "Orçamento sem compromisso"], "professional auto repair shop, mechanic working on car engine, clean garage, dramatic lighting", "Pedir orçamento"),
  n("academia", "Academia", "🏋️", "#84cc16", "#0a0a0a", "#d9f99d", "Transforme seu corpo, eleve sua energia", "Estrutura completa, professores qualificados e planos que cabem no seu bolso.",
    [["Plano mensal", "Musculação com acompanhamento.", "R$ 99/mês"], ["Plano anual", "Economize com fidelidade.", "R$ 79/mês"], ["Aulas coletivas", "Funcional, spinning e dança.", "Incluso"], ["Avaliação física", "Bioimpedância e treino personalizado.", "R$ 50"]],
    ["Bruna C.", "Ambiente incrível e os professores estão sempre por perto. Em 3 meses já vi muita diferença!"], ["Segunda a sexta: 06:00 – 23:00", "Sábado: 08:00 – 14:00", "Domingo: 08:00 – 12:00"], ["Equipamentos novos", "Professores qualificados", "Aula experimental grátis"], "modern gym interior with weights and machines, athletic person training, neon accent lighting", "Agendar aula grátis"),
  n("imobiliaria", "Imobiliária", "🏠", "#1d4ed8", "#0b1530", "#93c5fd", "Encontre o imóvel dos seus sonhos", "Compra, venda e locação com segurança e atendimento personalizado.",
    [["Venda de imóveis", "Casas e apartamentos selecionados.", "Consultar"], ["Locação", "Aluguel sem burocracia.", "Consultar"], ["Avaliação gratuita", "Saiba quanto vale seu imóvel.", "Grátis"], ["Financiamento", "Assessoria completa com os bancos.", "Consultar"]],
    ["Renata e Diego", "Conseguimos nosso primeiro apartamento graças à equipe. Cuidaram de toda a documentação!"], H_COM, ["Creci ativo", "+500 imóveis negociados", "Atendimento personalizado"], "beautiful modern house exterior with garden at golden hour, real estate photography", "Falar com um corretor"),
  n("petshop", "Pet Shop", "🐾", "#f59e0b", "#1f2937", "#fde68a", "Carinho e cuidado para o seu melhor amigo", "Banho, tosa, produtos e muito amor pelo seu pet.",
    [["Banho", "Shampoo especial e secagem.", "R$ 50"], ["Banho e tosa", "Tosa higiênica ou na tesoura.", "R$ 80"], ["Leva e traz", "Buscamos e entregamos seu pet.", "R$ 15"], ["Ração e acessórios", "As melhores marcas.", "Consultar"]],
    ["Ana P.", "Meu cachorro volta sempre cheiroso e feliz! Equipe super carinhosa."], H_COM, ["Profissionais apaixonados por pets", "Produtos hipoalergênicos", "Leva e traz"], "happy groomed dog in a bright pet shop, cute, colorful and clean"),
  n("salao", "Salão de Beleza", "💇‍♀️", "#db2777", "#1f1020", "#fbcfe8", "Beleza que valoriza você", "Cabelo, unhas e maquiagem com profissionais que entendem o que você quer.",
    [["Corte feminino", "Corte com lavagem e finalização.", "R$ 80"], ["Coloração", "Cor, mechas e luzes.", "A partir de R$ 150"], ["Escova progressiva", "Cabelo liso e sem frizz.", "R$ 220"], ["Manicure e pedicure", "Esmaltação tradicional ou gel.", "R$ 60"]],
    ["Patrícia M.", "Amei o resultado das mechas! Ambiente lindo e todas as meninas são muito atenciosas."], H_COM, ["Profissionais especializadas", "Produtos profissionais", "Ambiente climatizado"], "elegant beauty salon interior, hairdresser styling woman hair, pink and gold tones"),
  n("restaurante", "Restaurante", "🍽️", "#b45309", "#1c1917", "#fcd34d", "Sabor que reúne pessoas", "Pratos preparados com carinho, ingredientes frescos e ambiente acolhedor.",
    [["Prato executivo", "Almoço completo com bebida.", "R$ 35"], ["Rodízio de massas", "À vontade, todas as noites.", "R$ 69"], ["Sobremesas", "Feitas na casa.", "R$ 18"], ["Eventos", "Reserve para aniversários e confraternizações.", "Consultar"]],
    ["Lucas F.", "Comida maravilhosa e atendimento impecável. Virou nosso lugar preferido!"], ["Segunda a sábado: 11:30 – 15:00 e 19:00 – 23:00", "Domingo: 11:30 – 16:00"], ["Ingredientes frescos", "Ambiente familiar", "Reservas pelo WhatsApp"], "cozy upscale restaurant interior with warm lights, beautifully plated dish on table", "Reservar mesa"),
  n("hamburgueria", "Hamburgueria", "🍔", "#ea580c", "#0c0a09", "#facc15", "O burger artesanal que você não esquece", "Blend da casa, pão brioche e muito sabor em cada mordida.",
    [["Classic Burger", "Blend 180g, queijo cheddar e molho da casa.", "R$ 32"], ["Bacon Supreme", "Duplo blend, bacon crocante e cebola caramelizada.", "R$ 42"], ["Combo + batata", "Burger, fritas e refri.", "R$ 49"], ["Milkshake", "Ovomaltine, Nutella ou morango.", "R$ 22"]],
    ["Gabriel T.", "Melhor hambúrguer que já comi! Suculento, bem servido e a entrega foi super rápida."], H_FOOD, ["Blend artesanal", "Delivery rápido", "Pão brioche da casa"], "juicy gourmet burger with melted cheese and bacon, fries, dark background food photography", "Pedir no WhatsApp"),
  n("solar", "Energia Solar", "☀️", "#eab308", "#0b2545", "#fde047", "Reduza sua conta de luz em até 95%", "Projetos de energia solar sob medida, com instalação rápida e garantia.",
    [["Projeto residencial", "Dimensionado para o seu consumo.", "Orçamento grátis"], ["Projeto empresarial", "Economia para o seu negócio.", "Orçamento grátis"], ["Financiamento solar", "Parcela menor que a conta de luz.", "Consultar"], ["Manutenção e limpeza", "Mantenha a máxima geração.", "Consultar"]],
    ["Sérgio D.", "Minha conta de luz caiu de R$ 680 para R$ 60. Instalação rápida e equipe muito profissional!"], H_COM, ["Até 25 anos de garantia", "Homologação inclusa", "Financiamento facilitado"], "solar panels on a modern house roof under bright blue sky, clean energy", "Simular economia"),
  n("clinica", "Clínica Médica", "🩺", "#0d9488", "#042f2e", "#99f6e4", "Cuidado completo para a sua saúde", "Consultas e exames com médicos especialistas e atendimento humanizado.",
    [["Clínico geral", "Consulta e check-up.", "R$ 180"], ["Cardiologia", "Consulta com especialista.", "R$ 250"], ["Exames laboratoriais", "Resultados rápidos.", "Consultar"], ["Telemedicina", "Atendimento online.", "R$ 120"]],
    ["Helena B.", "Fui muito bem atendida, sem demora e com muito cuidado. Recomendo a todos."], H_SAUDE, ["Especialistas qualificados", "Exames no local", "Telemedicina"], "modern bright medical clinic reception, doctor talking with patient, teal tones"),
  n("psicologia", "Psicologia", "🧠", "#7c3aed", "#1e1b3a", "#c4b5fd", "Um espaço seguro para você se cuidar", "Atendimento psicológico acolhedor, presencial e online.",
    [["Psicoterapia individual", "Sessões de 50 minutos.", "R$ 150"], ["Terapia de casal", "Comunicação e reconexão.", "R$ 220"], ["Atendimento online", "De qualquer lugar.", "R$ 130"], ["Avaliação", "Primeira conversa sem compromisso.", "Agendar"]],
    ["Paciente (identidade preservada)", "Encontrei acolhimento e ferramentas para lidar com a ansiedade. Mudou minha vida."], H_COM, ["CRP ativo", "Sigilo profissional", "Online e presencial"], "calm cozy therapy room with armchair and plants, soft natural light"),
  n("fisioterapia", "Fisioterapia", "🦵", "#2563eb", "#0b1b3f", "#bfdbfe", "Volte a se movimentar sem dor", "Reabilitação, pilates e tratamento personalizado.",
    [["Fisioterapia ortopédica", "Lesões, coluna e articulações.", "R$ 120"], ["Pilates", "Aulas individuais ou em dupla.", "R$ 280/mês"], ["RPG", "Correção postural.", "R$ 130"], ["Atendimento domiciliar", "No conforto da sua casa.", "Consultar"]],
    ["Cláudio N.", "Cheguei com muita dor na coluna e hoje treino normalmente. Profissionais excelentes!"], H_SAUDE, ["Atendimento individual", "Equipamentos modernos", "Planos mensais"], "physiotherapist treating patient in bright modern clinic"),
  n("nutricao", "Nutricionista", "🥗", "#16a34a", "#052e16", "#bbf7d0", "Alimentação saudável sem sofrimento", "Plano alimentar personalizado para você alcançar seus objetivos.",
    [["Consulta nutricional", "Avaliação e plano alimentar.", "R$ 200"], ["Retorno", "Ajustes e acompanhamento.", "R$ 120"], ["Consulta online", "De qualquer lugar.", "R$ 170"], ["Pacote 3 meses", "Acompanhamento completo.", "R$ 490"]],
    ["Mariana G.", "Perdi 12 kg comendo bem e sem passar fome. Atendimento incrível!"], H_SAUDE, ["Plano 100% personalizado", "Suporte no WhatsApp", "Bioimpedância"], "healthy colorful food bowl, fresh vegetables, nutritionist office bright"),
  n("contabilidade", "Contabilidade", "📊", "#0f766e", "#0b1f1d", "#5eead4", "Contabilidade que faz sua empresa crescer", "Abertura de empresa, impostos e gestão com quem entende do assunto.",
    [["Abertura de empresa", "CNPJ rápido e sem burocracia.", "Consultar"], ["Contabilidade mensal", "Para MEI, Simples e Lucro Presumido.", "A partir de R$ 199"], ["Imposto de Renda", "Declaração de pessoa física.", "R$ 150"], ["Consultoria tributária", "Pague menos impostos legalmente.", "Consultar"]],
    ["Roberto K.", "Economizei muito em impostos e finalmente tenho tudo organizado. Equipe nota 10."], H_COM, ["CRC ativo", "100% digital", "Atendimento consultivo"], "modern accounting office, professional analyzing financial charts on laptop"),
  n("construcao", "Construção e Reformas", "🏗️", "#f59e0b", "#1c1917", "#fcd34d", "Sua obra no prazo e sem dor de cabeça", "Construção, reformas e acabamentos com qualidade e garantia.",
    [["Reformas completas", "Do projeto à entrega.", "Orçamento"], ["Pintura", "Residencial e comercial.", "Orçamento"], ["Elétrica e hidráulica", "Instalações e reparos.", "Orçamento"], ["Acabamentos", "Pisos, gesso e drywall.", "Orçamento"]],
    ["Eduardo P.", "Entregaram a reforma no prazo e com acabamento impecável. Super recomendo."], H_COM, ["Orçamento grátis", "Equipe própria", "Garantia de obra"], "home renovation in progress, modern living room being finished, professional builder"),
  n("autoescola", "Autoescola", "🚗", "#2563eb", "#0f172a", "#fde047", "Sua CNH com quem mais aprova", "Aulas práticas e teóricas com instrutores pacientes e carros novos.",
    [["Categoria B", "Carro – pacote completo.", "Consultar"], ["Categoria A", "Moto – pacote completo.", "Consultar"], ["A + B", "Moto e carro juntos.", "Consultar"], ["Aulas avulsas", "Para habilitados.", "R$ 90"]],
    ["Larissa V.", "Passei de primeira! Instrutor muito paciente e didático."], H_COM, ["Alto índice de aprovação", "Carros novos", "Parcelamento"], "driving school car with instructor and student, sunny city street"),
  n("escola", "Escola e Cursos", "🎓", "#4f46e5", "#1e1b4b", "#a5b4fc", "Educação que transforma futuros", "Cursos e aulas com metodologia moderna e professores experientes.",
    [["Reforço escolar", "Todas as matérias.", "R$ 250/mês"], ["Inglês", "Do básico à fluência.", "R$ 220/mês"], ["Cursos profissionalizantes", "Certificado reconhecido.", "Consultar"], ["Aula experimental", "Conheça nossa metodologia.", "Grátis"]],
    ["Mãe de aluno", "Meu filho melhorou muito as notas e agora gosta de estudar. Obrigada!"], H_COM, ["Turmas reduzidas", "Material incluso", "Certificado"], "bright modern classroom with students learning, colorful and inspiring"),
  n("fotografia", "Fotografia", "📸", "#111827", "#0a0a0a", "#f472b6", "Momentos que viram memórias eternas", "Ensaios, eventos e casamentos com olhar artístico.",
    [["Ensaio individual", "1h de sessão + 20 fotos editadas.", "R$ 390"], ["Ensaio gestante/família", "Externo ou em estúdio.", "R$ 490"], ["Eventos", "Aniversários e corporativos.", "Consultar"], ["Casamentos", "Cobertura completa.", "Consultar"]],
    ["Aline e Pedro", "As fotos do nosso casamento ficaram perfeitas, choramos vendo o álbum!"], H_COM, ["Entrega rápida", "Edição profissional", "Estúdio próprio"], "professional photographer with camera at golden hour, artistic photography studio"),
  n("eventos", "Buffet e Eventos", "🎉", "#c026d3", "#1a0b1f", "#f0abfc", "Eventos inesquecíveis do início ao fim", "Buffet, decoração e organização para todas as ocasiões.",
    [["Aniversários", "Pacotes completos.", "Consultar"], ["Casamentos", "Do cardápio à decoração.", "Consultar"], ["Corporativo", "Coffee break e confraternizações.", "Consultar"], ["Decoração", "Temas personalizados.", "Consultar"]],
    ["Tatiane O.", "A festa da minha filha ficou um sonho! Comida deliciosa e organização impecável."], H_COM, ["Cardápio personalizado", "Equipe completa", "Espaço climatizado"], "elegant event hall decorated for a party, warm lights, banquet table"),
  n("moda", "Loja de Roupas", "👗", "#be123c", "#1a1a1a", "#fda4af", "Moda que combina com você", "Peças selecionadas, tendências da estação e atendimento personalizado.",
    [["Coleção feminina", "Novidades toda semana.", "A partir de R$ 59"], ["Coleção masculina", "Estilo e conforto.", "A partir de R$ 69"], ["Acessórios", "Bolsas, bijuterias e cintos.", "A partir de R$ 29"], ["Provador em casa", "Levamos as peças até você.", "Consultar"]],
    ["Camila R.", "Amo as peças, qualidade excelente e o atendimento pelo WhatsApp é super rápido!"], H_COM, ["Envio para todo o Brasil", "Troca fácil", "Parcelamento em 6x"], "stylish fashion boutique interior with clothes on racks, chic lighting", "Comprar no WhatsApp"),
  n("confeitaria", "Confeitaria", "🎂", "#ec4899", "#3b0a24", "#fbcfe8", "Doces que adoçam seus melhores momentos", "Bolos, doces e encomendas feitos com ingredientes de qualidade.",
    [["Bolo de festa", "Massa e recheio à escolha.", "A partir de R$ 120"], ["Docinhos", "Cento de brigadeiros gourmet.", "R$ 110"], ["Bolo no pote", "Vários sabores.", "R$ 15"], ["Cestas de presente", "Café da manhã e datas especiais.", "R$ 149"]],
    ["Vanessa L.", "O bolo estava lindo e delicioso, todos os convidados elogiaram!"], H_COM, ["Encomendas personalizadas", "Ingredientes nobres", "Entrega no dia"], "beautiful decorated cake with pastel colors in a bakery, sweets, soft light", "Encomendar no WhatsApp"),
  n("veterinaria", "Clínica Veterinária", "🐶", "#059669", "#022c22", "#a7f3d0", "Saúde e bem-estar para o seu pet", "Consultas, vacinas e exames com veterinários dedicados.",
    [["Consulta veterinária", "Clínico geral.", "R$ 150"], ["Vacinas", "V10, antirrábica e gripe.", "Consultar"], ["Exames", "Laboratório e imagem.", "Consultar"], ["Castração", "Com segurança e acompanhamento.", "Consultar"]],
    ["Felipe S.", "Salvaram meu gato! Atendimento rápido, carinhoso e muito competente."], H_SAUDE, ["Atendimento humanizado", "Exames no local", "Emergência"], "veterinarian examining a happy dog in a modern clinic"),
  n("limpeza", "Limpeza e Serviços", "🧽", "#0891b2", "#082f49", "#a5f3fc", "Ambientes limpos, vida mais leve", "Limpeza residencial e comercial com equipe treinada e de confiança.",
    [["Limpeza residencial", "Diarista ou faxina completa.", "A partir de R$ 180"], ["Pós-obra", "Remoção de sujeira pesada.", "Orçamento"], ["Comercial", "Escritórios e lojas.", "Orçamento"], ["Higienização de estofados", "Sofás e colchões.", "A partir de R$ 150"]],
    ["Sônia A.", "Equipe pontual e caprichosa, minha casa ficou brilhando!"], H_COM, ["Equipe verificada", "Produtos inclusos", "Agendamento flexível"], "professional cleaning team in a bright modern living room"),
  n("lanchonete", "Lanchonete e Pastelaria", "🥟", "#f59e0b", "#1a1206", "#fde68a", "Crocante por fora, recheado de verdade", "Pastéis, lanches e salgados feitos na hora, do jeito que você gosta.",
    [["Pastel de carne", "Massa crocante e recheio caprichado.", "R$ 12"], ["Pastel de queijo", "Muçarela que puxa a cada mordida.", "R$ 11"], ["Pastel especial", "Recheios da casa, bem servido.", "R$ 16"], ["Combo + bebida", "Pastel, caldo de cana ou refri.", "R$ 19"], ["Salgados e lanches", "Coxinha, esfiha e sanduíches.", "Consultar"]],
    ["Cliente", "Pastel sequinho e muito bem recheado."], H_FOOD, ["Feito na hora", "Recheio caprichado", "Delivery e retirada"], "crispy brazilian pastel snack with filling, golden fried, rustic counter"),
  n("japones", "Restaurante Japonês", "🍣", "#b91c1c", "#0a0a0a", "#fca5a5", "Sushi fresco, feito na hora", "Peças preparadas no momento do pedido, com peixe selecionado todos os dias.",
    [["Combinado 30 peças", "Sushis, sashimis e hots variados.", "R$ 79"], ["Temaki", "Salmão, skin ou camarão.", "R$ 28"], ["Hot roll", "Crocante e cremoso.", "R$ 32"], ["Sashimi de salmão", "10 fatias generosas.", "R$ 45"], ["Rodízio", "À vontade, com entradas.", "R$ 99"]],
    ["Marina K.", "O melhor sushi da cidade! Peixe fresquíssimo e entrega super rápida."], H_FOOD, ["Peixe fresco todo dia", "Delivery rápido", "Rodízio completo"], "fresh sushi platter, salmon nigiri and rolls, dark elegant table", "Pedir no WhatsApp"),
  n("acai", "Açaí e Sorvetes", "🍧", "#7e22ce", "#13081f", "#f0abfc", "O açaí mais cremoso da região", "Monte do seu jeito com frutas, cremes e coberturas à vontade.",
    [["Açaí 300 ml", "Com 3 acompanhamentos.", "R$ 16"], ["Açaí 500 ml", "Com 5 acompanhamentos.", "R$ 24"], ["Açaí 700 ml", "Para dividir (ou não).", "R$ 32"], ["Barca de açaí", "Para a família toda.", "R$ 59"], ["Milkshake", "Vários sabores.", "R$ 18"]],
    ["Bia S.", "Cremoso demais e com muita fruta! Viciei."], H_FOOD, ["Açaí puro e cremoso", "+30 acompanhamentos", "Delivery rápido"], "creamy acai bowl with fresh fruits and granola", "Pedir no WhatsApp"),
  n("padaria", "Padaria", "🥖", "#b45309", "#120c06", "#fcd34d", "Pão quentinho toda hora", "Pães artesanais, doces e salgados saindo do forno o dia inteiro.",
    [["Pão francês", "Crocante, toda hora.", "R$ 1,00 un."], ["Pão de fermentação natural", "Longa fermentação, casca crocante.", "R$ 22"], ["Café da manhã completo", "Pão, frios, café e suco.", "R$ 25"], ["Bolos e tortas", "Encomendas para festas.", "Consultar"], ["Salgados", "Coxinha, esfiha e enroladinho.", "R$ 7"]],
    ["Seu João", "Pão sempre quentinho e atendimento nota 10. Venho todo dia!"], ["Segunda a sábado: 06:00 – 20:00", "Domingo: 06:00 – 13:00"], ["Fornadas o dia todo", "Fermentação natural", "Encomendas"], "artisan bread loaves in a warm bakery", "Encomendar no WhatsApp"),
  n("cafeteria", "Cafeteria", "☕", "#78350f", "#0f0a07", "#fde68a", "O café que faz o seu dia", "Cafés especiais, doces da casa e um cantinho para trabalhar ou encontrar quem você gosta.",
    [["Espresso", "Grãos especiais torrados aqui.", "R$ 7"], ["Cappuccino", "Cremoso, com latte art.", "R$ 12"], ["Café gelado", "Refrescante e encorpado.", "R$ 14"], ["Pão de queijo", "Quentinho, feito na casa.", "R$ 6"], ["Bolo do dia", "Fatia generosa.", "R$ 10"]],
    ["Carol M.", "Melhor cappuccino da cidade e o ambiente é uma delícia."], ["Segunda a sexta: 07:00 – 19:00", "Sábado: 08:00 – 18:00", "Domingo: 08:00 – 14:00"], ["Cafés especiais", "Wi-Fi grátis", "Doces da casa"], "barista pouring latte art in a cozy cafe", "Pedir no WhatsApp"),
  n("churrascaria", "Churrascaria e Espetinhos", "🥩", "#991b1b", "#0c0706", "#fdba74", "O churrasco que você respeita", "Carnes nobres na brasa, no ponto certo, com aquele sabor de domingo.",
    [["Picanha na brasa", "Corte nobre, sal grosso.", "R$ 89"], ["Rodízio completo", "Carnes à vontade e buffet.", "R$ 79"], ["Espetinho", "Carne, frango ou linguiça.", "R$ 12"], ["Costela no bafo", "Desmanchando.", "R$ 69"], ["Kit churrasco", "Para levar para casa.", "Consultar"]],
    ["Rodrigo P.", "Picanha no ponto perfeito, atendimento excelente. Virou nosso lugar de domingo."], H_FOOD, ["Carnes selecionadas", "Na brasa de verdade", "Delivery e retirada"], "juicy picanha on skewers over charcoal grill", "Pedir no WhatsApp"),
  n("tatuagem", "Estúdio de Tatuagem", "🖋️", "#e11d48", "#0a0a0a", "#fda4af", "Arte na pele, para a vida toda", "Tatuagens autorais e personalizadas com biossegurança total.",
    [["Tatuagem fine line", "Traços finos e delicados.", "A partir de R$ 200"], ["Realismo", "Retratos e sombras.", "Orçamento"], ["Cobertura", "Transformamos a antiga em nova.", "Orçamento"], ["Piercing", "Material esterilizado.", "A partir de R$ 80"], ["Flash do mês", "Desenhos prontos com preço fixo.", "Consultar"]],
    ["Lucas T.", "Trabalho impecável e estúdio super limpo. Já marquei a próxima!"], ["Terça a sábado: 11:00 – 20:00", "Domingo e segunda: fechado"], ["Biossegurança total", "Arte autoral", "Orçamento sem compromisso"], "tattoo artist working with gloves in a dark studio", "Agendar no WhatsApp"),
  n("unhas", "Nail Designer e Manicure", "💅", "#be185d", "#14070f", "#fbcfe8", "Unhas impecáveis, do seu jeito", "Alongamento, esmaltação em gel e nail art com acabamento perfeito.",
    [["Manicure e pedicure", "Cutilagem e esmaltação.", "R$ 50"], ["Esmaltação em gel", "Dura até 3 semanas.", "R$ 70"], ["Alongamento em fibra", "Natural e resistente.", "R$ 150"], ["Manutenção", "A cada 15 a 21 dias.", "R$ 100"], ["Nail art", "Decoração personalizada.", "A partir de R$ 10"]],
    ["Paula R.", "Minhas unhas nunca ficaram tão lindas e duram muito!"], H_COM, ["Material esterilizado", "Gel de alta duração", "Hora marcada"], "manicure applying nail art in a beauty salon", "Agendar no WhatsApp"),
  n("pilates", "Estúdio de Pilates", "🧘", "#0f766e", "#06110f", "#99f6e4", "Mais força, postura e zero dor", "Aulas de pilates com aparelhos e turmas reduzidas, acompanhadas de perto.",
    [["Aula experimental", "Conheça o estúdio.", "Grátis"], ["Plano 2x por semana", "Turmas de até 3 alunos.", "R$ 280/mês"], ["Plano 3x por semana", "Resultado mais rápido.", "R$ 360/mês"], ["Aula individual", "100% personalizada.", "R$ 90"], ["Pilates para gestantes", "Com segurança.", "Consultar"]],
    ["Renata L.", "Minha dor nas costas sumiu em um mês. Professores atenciosos demais!"], H_COM, ["Turmas reduzidas", "Fisioterapeutas", "Aula experimental grátis"], "pilates reformer studio bright and modern", "Agendar aula grátis"),
  n("celular", "Assistência Técnica de Celular", "📱", "#2563eb", "#070b16", "#93c5fd", "Seu celular novo de novo, hoje", "Troca de tela, bateria e conector com peças de qualidade e garantia.",
    [["Troca de tela", "iPhone, Samsung, Motorola e mais.", "Orçamento"], ["Troca de bateria", "Volta a durar o dia todo.", "A partir de R$ 120"], ["Conector de carga", "Para de carregar? A gente resolve.", "A partir de R$ 90"], ["Desbloqueio e software", "Sem perder seus dados.", "Consultar"], ["Película e capinha", "Proteção completa.", "A partir de R$ 30"]],
    ["Diego F.", "Trocaram a tela do meu iPhone na hora e ficou perfeito. Preço justo!"], H_COM, ["Garantia no serviço", "Reparo no mesmo dia", "Peças de qualidade"], "technician repairing smartphone under microscope", "Pedir orçamento"),
  n("lavajato", "Lava-Jato e Estética Automotiva", "🚗", "#0369a1", "#06101a", "#7dd3fc", "Seu carro brilhando como novo", "Lavagem detalhada, polimento e higienização com produtos profissionais.",
    [["Lavagem completa", "Externa e interna.", "R$ 60"], ["Lavagem detalhada", "Rodas, motor e acabamentos.", "R$ 120"], ["Polimento", "Remove riscos e devolve o brilho.", "A partir de R$ 250"], ["Higienização interna", "Bancos e carpete.", "R$ 180"], ["Vitrificação", "Proteção por meses.", "Orçamento"]],
    ["André V.", "Carro ficou impecável, parecia saído da concessionária!"], ["Segunda a sábado: 08:00 – 18:00", "Domingo: 08:00 – 12:00"], ["Produtos profissionais", "Leva e traz", "Agendamento rápido"], "black car covered in snow foam at a car wash", "Agendar no WhatsApp"),
  n("outro", "Outro / Serviços em geral", "⭐", "#16a34a", "#0f172a", "#86efac", "Qualidade e confiança em cada atendimento", "Soluções sob medida com atendimento rápido pelo WhatsApp.",
    [["Atendimento personalizado", "Entendemos sua necessidade.", "Consultar"], ["Orçamento sem compromisso", "Rápido e transparente.", "Grátis"], ["Suporte pelo WhatsApp", "Resposta em minutos.", "Incluso"], ["Garantia de qualidade", "Sua satisfação em primeiro lugar.", "Incluso"]],
    ["Cliente satisfeito", "Atendimento excelente, rápido e muito profissional. Recomendo!"], H_COM, ["Atendimento rápido", "Preço justo", "Garantia"], "modern professional small business storefront, welcoming, bright"),
];

// Fotos profissionais por nicho (Pexels – licença gratuita para uso comercial). Usadas quando o cliente ainda não enviou fotos.
const PHOTOS: Record<string, number[]> = {"barbearia": [7518728, 13138476], "odontologia": [5355715, 6529119], "pizzaria": [1878346, 13946695], "estetica": [3985329, 4586741], "advocacia": [6077961, 8112185], "oficina": [8985455, 4116225], "academia": [9545914, 29224211], "imobiliaria": [7587880, 5177211], "petshop": [6131147], "salao": [3993290, 3065171], "restaurante": [34686219, 32738698], "hamburgueria": [28525209, 2454610], "solar": [6233727, 12943046], "clinica": [7579831, 4266939], "psicologia": [7579312, 7176028], "fisioterapia": [7339492, 5473182], "nutricao": [15795821, 1640770], "contabilidade": [8296970, 33175651], "construcao": [5493656, 5493654], "autoescola": [9518021, 9518015], "escola": [18931270], "fotografia": [15935628, 19222076], "eventos": [17206153, 17315458], "moda": [5424922, 4940756], "confeitaria": [32125167, 19310821], "veterinaria": [6234618, 7470754], "limpeza": [], "outro": [36729529, 36729522], "lanchonete": [34686219, 32738698], "japones": [2098143, 2323398, 670705, 343870], "acai": [8230020, 8230032, 12273052, 6637835], "padaria": [30826792, 27165965, 29307618, 29625638], "cafeteria": [30226594, 16466496, 30867857, 35059237], "churrascaria": [28893428, 40646906, 36570436, 8477355], "tatuagem": [7147781, 6024213, 15130381, 14408648], "unhas": [16363470, 5484948], "pilates": [25599821, 31509827, 33360053, 36833354], "celular": [6754839, 6755092, 6755056], "lavajato": [5693659, 29922284, 20051469, 5693651]};
export const pexels = (id: number, w = 1600) => `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=${w}`;
// Ramos com poucas fotos próprias recebem fotos de ramos parecidos (sem misturar assuntos diferentes)
const RELATED: Record<string, string[]> = {
  unhas: ["estetica"], japones: ["restaurante"], acai: ["confeitaria"], padaria: ["confeitaria"], cafeteria: ["confeitaria"],
  churrascaria: ["restaurante"], pilates: ["fisioterapia"], lavajato: ["oficina"], veterinaria: ["petshop"], lanchonete: ["hamburgueria"],
};
const EXTRA: Record<string, string[]> = { unhas: ["1632345031435-8727f6897d53"] }; // foto de unhas do banco do salão
function basePhotos(id: string, w: number): string[] {
  return STOCK[id]?.length ? STOCK[id].map((p) => unsplash(p, w)) : (PHOTOS[id] ?? []).map((p) => pexels(p, w));
}
// seed: número próprio de cada site → ordem diferente das fotos em cada site do mesmo ramo
export function nichePhotos(id: string, w = 1600, shift = 0, seed = 0): string[] {
  let l = [...(EXTRA[id] ?? []).map((p) => unsplash(p, w)), ...basePhotos(id, w)];
  if (l.length < 8) for (const r of RELATED[id] ?? []) l.push(...basePhotos(r, w));
  l = [...new Set(l)];
  if (seed) {
    let x = seed >>> 0;
    for (let i = l.length - 1; i > 0; i--) { x = (Math.imul(x, 1664525) + 1013904223) >>> 0; const j = x % (i + 1); [l[i], l[j]] = [l[j], l[i]]; }
  }
  const k = l.length ? ((Math.round(shift) % l.length) + l.length) % l.length : 0;
  return [...l.slice(k), ...l.slice(0, k)];
}

// Paletas alternativas: cada site gerado em lote sai com uma cor diferente (primária, fundo escuro, destaque)
export const VARIANT_PALETTES = [
  { primary: "#2563eb", secondary: "#0b1220", accent: "#93c5fd" }, { primary: "#16a34a", secondary: "#0b1f14", accent: "#86efac" },
  { primary: "#dc2626", secondary: "#1a0b0b", accent: "#fca5a5" }, { primary: "#7c3aed", secondary: "#140b24", accent: "#c4b5fd" },
  { primary: "#ea580c", secondary: "#1c1008", accent: "#fdba74" }, { primary: "#0d9488", secondary: "#071a19", accent: "#5eead4" },
  { primary: "#db2777", secondary: "#1f0a15", accent: "#f9a8d4" }, { primary: "#ca8a04", secondary: "#1c1505", accent: "#fde68a" },
  { primary: "#0284c7", secondary: "#06141f", accent: "#7dd3fc" }, { primary: "#4f46e5", secondary: "#0f0e24", accent: "#a5b4fc" },
];

// Variação visual de um site novo: paleta, foto de capa e título diferentes (o 1º sorteio mantém o padrão do nicho)
// Paletas "de luxo" por segmento: tons sóbrios e realistas (preto, madeira, vinho, conhaque, marinho, champanhe).
// Nada de neon nem cores que destoam do ramo. Formato: primária (botões/faixas), fundo escuro, destaque (títulos).
const P = (primary: string, secondary: string, accent: string) => ({ primary, secondary, accent });
const WOOD = P("#8b5a2b", "#0f0b08", "#d9b48a"), WINE = P("#7b1e2b", "#0e0a0a", "#e8c39e"), COGNAC = P("#9c6644", "#0d0a08", "#e6ccb2");
const WHISKY = P("#a0522d", "#100c09", "#f0cfa5"), NAVY = P("#1f3a5f", "#090d13", "#c9a96e"), COFFEE = P("#5d3a2a", "#0d0907", "#e3c9a8");
const BORDO = P("#6d2932", "#0f0a0b", "#e9c8b8"), CHAMPAGNE = P("#a88b5f", "#110f0c", "#eadcc0"), FOREST = P("#2f4f3e", "#0a0f0c", "#d6c7a1");
const ROSE = P("#b07d62", "#140f0d", "#ecd2c2"), PETROL = P("#1d4e5f", "#081013", "#b9d6d0"), RUST = P("#9a3412", "#110b08", "#f5d0a9");
export const LUXURY_PALETTES = [WOOD, WINE, COGNAC, WHISKY, NAVY, COFFEE, BORDO, CHAMPAGNE];
export const NICHE_PALETTES: Record<string, { primary: string; secondary: string; accent: string }[]> = {
  barbearia: [WOOD, WINE, COGNAC, WHISKY, COFFEE, BORDO],
  salao: [BORDO, ROSE, CHAMPAGNE, WINE], estetica: [ROSE, CHAMPAGNE, BORDO, COFFEE], moda: [BORDO, CHAMPAGNE, COFFEE, WINE],
  advocacia: [WINE, NAVY, COFFEE, FOREST], contabilidade: [NAVY, FOREST, PETROL, COFFEE], imobiliaria: [NAVY, WOOD, CHAMPAGNE, FOREST],
  odontologia: [PETROL, NAVY, CHAMPAGNE], clinica: [PETROL, NAVY, FOREST], fisioterapia: [PETROL, NAVY, FOREST], nutricao: [FOREST, PETROL, CHAMPAGNE],
  psicologia: [BORDO, FOREST, CHAMPAGNE, PETROL], veterinaria: [FOREST, PETROL, WOOD], petshop: [WOOD, FOREST, COGNAC],
  pizzaria: [WINE, RUST, WOOD, BORDO], restaurante: [WINE, WOOD, COFFEE, FOREST], hamburgueria: [RUST, WHISKY, WOOD, WINE],
  lanchonete: [RUST, WHISKY, WOOD, COGNAC], confeitaria: [COFFEE, ROSE, BORDO, CHAMPAGNE], eventos: [CHAMPAGNE, BORDO, WINE],
  academia: [RUST, WINE, P("#a16207", "#0b0a08", "#f2d27a"), COFFEE], oficina: [RUST, P("#a16207", "#0b0a08", "#f2d27a"), WINE, COFFEE],
  construcao: [WOOD, RUST, COFFEE, NAVY], solar: [NAVY, P("#a16207", "#0b0a08", "#f2d27a"), PETROL], autoescola: [NAVY, WINE, PETROL],
  escola: [NAVY, FOREST, WINE], fotografia: [COFFEE, CHAMPAGNE, BORDO], limpeza: [PETROL, NAVY, FOREST], outro: LUXURY_PALETTES,
  japones: [WINE, BORDO, P("#111827", "#050505", "#fca5a5")], acai: [P("#6b21a8", "#12061d", "#f0abfc"), BORDO, ROSE], padaria: [WOOD, COGNAC, COFFEE, WHISKY],
  cafeteria: [COFFEE, WOOD, COGNAC, CHAMPAGNE], churrascaria: [WINE, RUST, WHISKY, WOOD], tatuagem: [BORDO, WINE, P("#27272a", "#050505", "#e4e4e7")],
  unhas: [ROSE, BORDO, CHAMPAGNE], pilates: [PETROL, FOREST, CHAMPAGNE], celular: [NAVY, PETROL, P("#1e40af", "#050a18", "#93c5fd")], lavajato: [NAVY, PETROL, RUST],
};

export function siteVariant(niche: Niche, city = "") {
  const v = Math.floor(Math.random() * 1000);
  const own = NICHE_PALETTES[niche.id] ?? LUXURY_PALETTES;
  const palette = own[v % own.length];
  const l = niche.label.toLowerCase();
  const heads = [niche.headline, city ? `${niche.label} de confiança em ${city}` : `${niche.label} de confiança perto de você`, `O melhor de ${l} perto de você`, `Qualidade que você sente na primeira visita`, `Atendimento de primeira, do jeito que você merece`];
  return { variant: v, palette, photoShift: v % 7, headline: heads[v % heads.length] };
}

export const NICHE_BY_ID: Record<string, Niche> = Object.fromEntries(NICHES.map((x) => [x.id, x]));

// Descobre o nicho a partir da categoria do Google (ex.: "Pizzaria", "Dentista")
export function guessNiche(category: string): Niche {
  const c = category.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const rules: [RegExp, string][] = [
    [/sushi|japon|temaki|oriental/, "japones"], [/acai|sorvet|gelato/, "acai"], [/padaria|panifica/, "padaria"], [/cafeter|cafe especial|coffee/, "cafeteria"],
    [/churrasc|espetinh|steak|grill/, "churrascaria"], [/tatu|tattoo|piercing/, "tatuagem"], [/manicure|unha|nail|esmalt/, "unhas"], [/pilates/, "pilates"],
    [/celular|smartphone|assistencia tecnica|iphone/, "celular"], [/lava.?jato|lava.?rapido|lavagem de carro|estetica automotiva|car wash/, "lavajato"],
    [/barbear/, "barbearia"], [/odont|dentis/, "odontologia"], [/pizz/, "pizzaria"], [/estetic|harmoniz|depila/, "estetica"], [/advog|juridic/, "advocacia"],
    [/oficina|mecan|auto ?center|pneu|funilar/, "oficina"], [/academ|fitness|crossfit|gym/, "academia"], [/imobili|corretor/, "imobiliaria"], [/veterin/, "veterinaria"],
    [/pet/, "petshop"], [/salao|cabele|beleza|manicure|unha/, "salao"], [/pastel|salgad|esfih|coxinh|lanchon|lanches|acai|tapioc|cafeter|caldo de cana/, "lanchonete"], [/hamburg|burger/, "hamburgueria"], [/restaur|bistro|churrasc|sushi|comida/, "restaurante"],
    [/solar|fotovolt/, "solar"], [/psicolog/, "psicologia"], [/fisiot|pilates/, "fisioterapia"], [/nutri/, "nutricao"], [/contab|contador/, "contabilidade"],
    [/constru|reforma|pintor|eletric|encanad/, "construcao"], [/autoescola|auto escola|cfc/, "autoescola"], [/escola|curso|idioma|ingles/, "escola"], [/fotograf/, "fotografia"],
    [/buffet|evento|festa/, "eventos"], [/roupa|moda|boutique|vestu/, "moda"], [/confeit|doce|bolo|padaria/, "confeitaria"], [/limpeza|diarista/, "limpeza"],
    [/clinic|medic|saude|laborat/, "clinica"],
  ];
  // Só conta palavra que COMEÇA com o termo (evita "incomoda" virar moda, "competir" virar pet etc.)
  const hit = rules.find(([r]) => new RegExp(`(^|[^a-z])(?:${r.source})`).test(c));
  return NICHE_BY_ID[hit?.[1] ?? "outro"];
}

export const SITE_FORMATS = [
  { id: "site", label: "Site Completo", desc: "Página institucional com hero, serviços, avaliações, endereço e WhatsApp flutuante.", priceLabel: "R$ 79,90/mês · sem criação" },
  { id: "bio", label: "Link na Bio (Instagram)", desc: "Página mobile-first com logo, botões rápidos, serviços e pagamento.", priceLabel: "R$ 27,00/mês · sem criação" },
  { id: "vendas", label: "Página de Vendas", desc: "Oferta única, benefícios, garantia e botão direto para o checkout.", priceLabel: "R$ 47,00/mês · sem criação" },
] as const;

// Formatos mais simples (opção para quem achou o site caro): só mensalidade para manter no ar e atualizar, sem criação
export const FORMAT_MONTHLY: Record<string, number> = { vendas: 47, bio: 27 };
export const isLightFormat = (format?: string | null) => format === "vendas" || format === "bio";
export const formatMonthly = (format: string | null | undefined, sitePrice: number) => FORMAT_MONTHLY[String(format)] ?? sitePrice;

// ===== Preço sugerido da criação do site (pagamento único) por nicho + mensalidade de hospedagem =====
const SETUP: Record<string, [number, number]> = {
  barbearia: [350, 700], salao: [350, 700], estetica: [497, 997], odontologia: [697, 1497], clinica: [697, 1497], advocacia: [697, 1497],
  contabilidade: [597, 1197], imobiliaria: [697, 1497], pizzaria: [397, 797], restaurante: [397, 897], hamburgueria: [397, 797], lanchonete: [297, 597],
  confeitaria: [297, 597], academia: [497, 997], oficina: [397, 797], petshop: [350, 700], veterinaria: [497, 997], psicologia: [397, 797],
  fisioterapia: [397, 797], nutricao: [397, 797], solar: [697, 1497], construcao: [497, 997], autoescola: [497, 997], escola: [497, 997],
  fotografia: [397, 797], eventos: [497, 997], moda: [397, 797], limpeza: [297, 597], outro: [350, 700],
  japones: [397, 897], acai: [297, 597], padaria: [297, 597], cafeteria: [297, 597], churrascaria: [397, 897], tatuagem: [397, 797], unhas: [297, 597],
  pilates: [397, 797], celular: [297, 597], lavajato: [297, 597],
};
export const setupRange = (nicheId: string): [number, number] => SETUP[nicheId] ?? SETUP.outro;

// Sugestão dentro da faixa: negócio com mais avaliações e nota alta (mais movimento) → mais perto do teto. Termina em 7 (ex.: R$ 497).
export function suggestSetup(nicheId: string, o: { score?: number; rating?: number | null; ratingCount?: number | null } = {}) {
  const [min, max] = setupRange(nicheId);
  const reviews = Math.min(1, Math.log10(1 + (o.ratingCount ?? 0)) / 2.5);
  const stars = o.rating ? Math.max(0, (o.rating - 3.5) / 1.5) : 0.4;
  const f = Math.max(0, Math.min(1, 0.45 * reviews + 0.25 * stars + 0.3 * Math.min(1, (o.score ?? 50) / 100)));
  const raw = min + (max - min) * f;
  const v = Math.max(min, Math.min(max, Math.round((raw + 3) / 10) * 10 - 3));
  return v;
}
