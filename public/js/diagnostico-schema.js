// Formulário de diagnóstico financeiro (preenchido pelo cliente, sem login).
// Campos e rótulos vieram do schema do módulo Lovable (src/lib/diagnosis-schema.ts), com as mesmas chaves,
// para que os dados antigos possam ser importados depois sem conversão.
// Este arquivo não usa Firebase: a gravação fica em views/diagnostico-publico.js e as regras em firestore.rules.

export const SECOES = [
  {
    "id": "pessoais",
    "title": "Informações Pessoais",
    "description": "Vamos começar pelo básico — quem é você.",
    "fields": [
      {
        "key": "full_name",
        "label": "Nome completo",
        "placeholder": "Como você assina documentos"
      },
      {
        "key": "birth_date",
        "label": "Data de nascimento",
        "type": "date"
      },
      {
        "key": "age",
        "label": "Idade"
      },
      {
        "key": "cpf",
        "label": "CPF"
      },
      {
        "key": "phone",
        "label": "Telefone celular"
      },
      {
        "key": "email",
        "label": "E-mail",
        "type": "email"
      },
      {
        "key": "profession",
        "label": "Profissão"
      },
      {
        "key": "company",
        "label": "Empresa onde trabalha"
      },
      {
        "key": "category",
        "label": "Categoria profissional",
        "type": "select",
        "options": [
          "Autônomo(a)",
          "Empresário(a)",
          "CLT",
          "Estudante",
          "Funcionário(a) público(a)",
          "Do lar"
        ]
      },
      {
        "key": "education",
        "label": "Grau de escolaridade",
        "type": "select",
        "options": [
          "Superior incompleto",
          "Superior completo",
          "Pós-graduação",
          "Mestrado/Doutorado"
        ]
      }
    ]
  },
  {
    "id": "moradia",
    "title": "Moradia & Família",
    "description": "Estrutura familiar e situação de moradia.",
    "fields": [
      {
        "key": "address",
        "label": "Endereço completo",
        "type": "textarea"
      },
      {
        "key": "cep",
        "label": "CEP"
      },
      {
        "key": "housing",
        "label": "Situação de moradia",
        "type": "select",
        "options": [
          "Imóvel dos pais",
          "Imóvel alugado",
          "Imóvel próprio quitado",
          "Imóvel próprio financiado"
        ]
      },
      {
        "key": "assets",
        "label": "Liste seus bens (imóveis, carros etc.)",
        "type": "textarea"
      },
      {
        "key": "marital_status",
        "label": "Estado civil",
        "type": "select",
        "options": [
          "Solteiro(a)",
          "Casado(a)/União estável",
          "Separado(a)/Divorciado(a)",
          "Viúvo(a)"
        ]
      },
      {
        "key": "marriage_regime",
        "label": "Regime de união (se aplicável)"
      },
      {
        "key": "spouse_name",
        "label": "Nome do cônjuge"
      },
      {
        "key": "spouse_birth",
        "label": "Data de nascimento do cônjuge",
        "type": "date"
      },
      {
        "key": "spouse_cpf",
        "label": "CPF do cônjuge"
      },
      {
        "key": "spouse_profession",
        "label": "Atividade profissional do cônjuge"
      },
      {
        "key": "dependents",
        "label": "Filhos ou dependentes financeiros (nome, data nasc., parentesco)",
        "type": "textarea"
      }
    ]
  },
  {
    "id": "planejamento",
    "title": "Planejamento de Vida",
    "description": "Onde você quer chegar e o que precisa enfrentar para isso.",
    "fields": [
      {
        "key": "biggest_challenge",
        "label": "Quais são seus maiores desafios financeiros?",
        "type": "textarea"
      },
      {
        "key": "biggest_fear",
        "label": "Qual seu maior medo financeiro?",
        "type": "textarea"
      },
      {
        "key": "biggest_desire",
        "label": "Qual seu maior desejo financeiro?",
        "type": "textarea"
      },
      {
        "key": "retire_age",
        "label": "Pretende se aposentar financeiramente com quantos anos?"
      },
      {
        "key": "inss_contribution",
        "label": "Sob qual valor contribui para o INSS?"
      },
      {
        "key": "retire_income",
        "label": "Com qual renda pretende se aposentar?",
        "type": "money"
      },
      {
        "key": "retire_preparation",
        "label": "Está se preparando? Como?",
        "type": "textarea"
      },
      {
        "key": "upcoming_asset",
        "label": "Pretende adquirir algum bem nos próximos 36 meses? Qual?",
        "type": "textarea"
      },
      {
        "key": "upcoming_asset_value",
        "label": "Valor total estimado do bem",
        "type": "money"
      },
      {
        "key": "upcoming_asset_date",
        "label": "Mês/Ano da aquisição"
      },
      {
        "key": "upcoming_asset_payment",
        "label": "Forma de pagamento",
        "type": "select",
        "options": [
          "À vista",
          "Financiamento",
          "Consórcio"
        ]
      },
      {
        "key": "life_projects",
        "label": "Projetos de vida (prazo + valor estimado)",
        "type": "textarea"
      }
    ]
  },
  {
    "id": "orcamento",
    "title": "Orçamento Mensal",
    "description": "Quanto mais próximo do real, melhor a projeção. Use sua fatura como referência.",
    "fields": [
      {
        "key": "monthly_income",
        "label": "Renda líquida mensal (salário, férias, 13º, pró-labore, bônus)",
        "type": "textarea"
      },
      {
        "key": "exp_food",
        "label": "Alimentação (mercado, feira)",
        "type": "money"
      },
      {
        "key": "exp_transport",
        "label": "Transporte e combustível",
        "type": "money"
      },
      {
        "key": "exp_home",
        "label": "Contas residenciais (aluguel, condomínio, IPTU, luz, água, gás, internet)",
        "type": "money"
      },
      {
        "key": "exp_education",
        "label": "Educação",
        "type": "money"
      },
      {
        "key": "exp_taxes",
        "label": "Impostos e seguros (indicar se anual ou mensal)",
        "type": "money"
      },
      {
        "key": "exp_pensions",
        "label": "Pensões",
        "type": "money"
      },
      {
        "key": "exp_health",
        "label": "Saúde e medicamentos",
        "type": "money"
      },
      {
        "key": "exp_pets",
        "label": "Animais domésticos",
        "type": "money"
      },
      {
        "key": "exp_family",
        "label": "Família e filhos",
        "type": "money"
      },
      {
        "key": "exp_leisure",
        "label": "Lazer e feriados",
        "type": "money"
      },
      {
        "key": "exp_personal",
        "label": "Cuidados pessoais",
        "type": "money"
      },
      {
        "key": "exp_clothing",
        "label": "Vestuário",
        "type": "money"
      },
      {
        "key": "exp_donations",
        "label": "Doações",
        "type": "money"
      },
      {
        "key": "exp_domestic",
        "label": "Empregados domésticos",
        "type": "money"
      },
      {
        "key": "exp_maintenance",
        "label": "Manutenção de veículos e casa",
        "type": "money"
      },
      {
        "key": "exp_subscriptions",
        "label": "Assinaturas (streamings, apps, jornais)",
        "type": "money"
      },
      {
        "key": "exp_trips",
        "label": "Viagens rápidas (finais de semana)",
        "type": "money"
      },
      {
        "key": "exp_gifts",
        "label": "Presentes (familiares e amigos)",
        "type": "textarea"
      },
      {
        "key": "exp_holidays",
        "label": "Viagens de feriados/projetadas",
        "type": "textarea"
      },
      {
        "key": "exp_other",
        "label": "Outras despesas relevantes não citadas",
        "type": "textarea"
      }
    ]
  },
  {
    "id": "dividas",
    "title": "Dívidas & Compras Futuras",
    "description": "Projetaremos para os próximos meses. Detalhe ao máximo.",
    "fields": [
      {
        "key": "past_purchases",
        "label": "Valor total da fatura de cada cartão de crédito para os próximos meses (descreva valor e mês)",
        "type": "textarea"
      },
      {
        "key": "debts",
        "label": "Dívidas existentes (descrição, instituição, valor total, taxa de juros, garantia)",
        "type": "textarea"
      },
      {
        "key": "debt_installments",
        "label": "Valor mensal das parcelas das dívidas listadas",
        "type": "textarea"
      },
      {
        "key": "upcoming_invoices",
        "label": "Compras passadas que vencerão (mês + valor total)",
        "type": "textarea"
      }
    ]
  },
  {
    "id": "saude",
    "title": "Saúde & Seguros",
    "description": "Informações sobre proteção patrimonial e pessoal.",
    "fields": [
      {
        "key": "weight_height",
        "label": "Peso e altura"
      },
      {
        "key": "smokes",
        "label": "Fuma?",
        "type": "select",
        "options": [
          "Não",
          "Sim"
        ]
      },
      {
        "key": "drinks",
        "label": "Bebe álcool?",
        "type": "select",
        "options": [
          "Não",
          "Sim",
          "Socialmente"
        ]
      },
      {
        "key": "pre_existing",
        "label": "Doenças pré-existentes",
        "type": "textarea"
      },
      {
        "key": "continuous_meds",
        "label": "Remédios de uso contínuo",
        "type": "textarea"
      },
      {
        "key": "physical_activity",
        "label": "Pratica atividade física ou esporte radical? Qual e com que frequência?",
        "type": "textarea"
      },
      {
        "key": "insurances",
        "label": "Seguros contratados (veicular, vida, residencial etc.)",
        "type": "textarea"
      },
      {
        "key": "employer_benefits",
        "label": "Seguros e benefícios do empregador (plano, fundo, etc.)",
        "type": "textarea"
      },
      {
        "key": "fgts_balance",
        "label": "Saldo atual do FGTS",
        "type": "money"
      },
      {
        "key": "spouse_health",
        "label": "Saúde do cônjuge (peso/altura, doenças, medicamentos)",
        "type": "textarea"
      }
    ]
  },
  {
    "id": "previdencia",
    "title": "Previdência",
    "fields": [
      {
        "key": "has_private_pension",
        "label": "Possui previdência privada?",
        "type": "select",
        "options": [
          "Não",
          "Sim"
        ]
      },
      {
        "key": "pension_cnpj",
        "label": "CNPJ do fundo de previdência"
      },
      {
        "key": "pension_type",
        "label": "Tipo",
        "type": "select",
        "options": [
          "VGBL",
          "PGBL",
          "Fundo de Pensão"
        ]
      },
      {
        "key": "pension_amount",
        "label": "Quanto já possui investido em previdência?",
        "type": "money"
      },
      {
        "key": "pension_contrib_frequency",
        "label": "Faz aportes na previdência?",
        "type": "select",
        "options": [
          "Mensais",
          "Anuais",
          "Não faço aportes"
        ]
      },
      {
        "key": "pension_contrib_amount",
        "label": "Valor médio dos aportes",
        "type": "money"
      }
    ]
  },
  {
    "id": "investimentos",
    "title": "Investimentos",
    "fields": [
      {
        "key": "estimated_patrimony",
        "label": "Patrimônio estimado",
        "type": "money"
      },
      {
        "key": "financial_overview",
        "label": "Descrição das informações financeiras mais relevantes",
        "type": "textarea"
      },
      {
        "key": "investment_locations",
        "label": "Seus investimentos estão alocados em",
        "type": "select",
        "options": [
          "Ainda não invisto",
          "Bancos tradicionais",
          "Bancos digitais",
          "Corretora",
          "Gestora"
        ]
      },
      {
        "key": "brokerage",
        "label": "Em qual corretora você investe atualmente?"
      },
      {
        "key": "fixed_income",
        "label": "Investimentos em renda fixa (descrição, valor, CNPJ)",
        "type": "textarea"
      },
      {
        "key": "variable_income",
        "label": "Investimentos em renda variável (descrição, valor, CNPJ)",
        "type": "textarea"
      },
      {
        "key": "private_pension_details",
        "label": "Detalhes da previdência privada (tipo, fundo, CNPJ, valor)",
        "type": "textarea"
      },
      {
        "key": "contribution_frequency",
        "label": "Frequência dos aportes em investimentos",
        "type": "select",
        "options": [
          "Mensais",
          "Anuais",
          "Quero começar a fazer aportes",
          "Não faço aportes"
        ]
      },
      {
        "key": "contribution_amount",
        "label": "Valor médio dos aportes",
        "type": "money"
      },
      {
        "key": "investment_strategy",
        "label": "Sua estratégia de investimentos",
        "type": "textarea"
      },
      {
        "key": "decision_process",
        "label": "Como decide selecionar ativos para investir?",
        "type": "textarea"
      },
      {
        "key": "redemption_criteria",
        "label": "Qual seu critério para resgate de aplicações?",
        "type": "textarea"
      }
    ]
  },
  {
    "id": "perfil",
    "title": "Perfil de Risco",
    "description": "Como você se relaciona com risco e investimento.",
    "fields": [
      {
        "key": "knowledge_level",
        "label": "Nível de conhecimento e interesse sobre finanças",
        "type": "select",
        "options": [
          "Não entendo nada e não me interesso muito",
          "Conhecimentos básicos, já comecei a investir",
          "Intermediário, invisto há um tempo",
          "Cuido das finanças de perto, quero ativamente investir",
          "Quero investir melhor, mas sem acompanhar tão de perto"
        ]
      },
      {
        "key": "liquidity_need",
        "label": "Necessidade de liquidez antecipada",
        "type": "select",
        "options": [
          "Sim, preciso ter parte do dinheiro disponível",
          "Não, pode ficar bom tempo aplicado"
        ]
      },
      {
        "key": "risk_perception",
        "label": "O que pensa sobre um investimento 'arriscado'?",
        "type": "select",
        "options": [
          "Excelente, oportunidade de valorização",
          "Prefiro algo certeiro, sem arriscar",
          "Uma pitada de risco em parte do meu dinheiro tudo bem"
        ]
      },
      {
        "key": "investment_types",
        "label": "Já investiu ou investiria em (cite os tipos)",
        "type": "textarea",
        "placeholder": "Ex: Poupança, CDB/LCI/LCA, Tesouro, Debêntures, Previdência, Fundos, Ações, ETFs, FIIs, Cripto..."
      }
    ]
  }
];

export const CHAVES = SECOES.flatMap((s) => s.fields.map((f) => f.key));

export const TAMANHO_MAX_TEXTO = 4000;
export const REGEX_EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const REGEX_DATA = /^\d{4}-\d{2}-\d{2}$/;

const limpo = (v) => (typeof v === "string" ? v.trim() : "");

// Valida as respostas e devolve o que deve ser gravado. Chaves fora do formulário são descartadas.
// Retorna { ok, erros: [{ campo, mensagem }], dados }. "campo" é a chave do campo com erro.
export function validarDiagnostico(respostas) {
  const erros = [];
  const dados = {};
  const origem = respostas && typeof respostas === "object" ? respostas : {};

  for (const campo of SECOES.flatMap((s) => s.fields)) {
    const valor = limpo(origem[campo.key]);
    if (valor.length > TAMANHO_MAX_TEXTO) {
      erros.push({ campo: campo.key, mensagem: campo.label + ": texto longo demais." });
    }
    if (campo.type === "email" && valor && (!REGEX_EMAIL.test(valor) || valor.length > 200)) {
      erros.push({ campo: campo.key, mensagem: "Informe um e-mail válido." });
    }
    if (campo.type === "date" && valor && !REGEX_DATA.test(valor)) {
      erros.push({ campo: campo.key, mensagem: campo.label + ": data inválida." });
    }
    if (campo.type === "select" && valor && campo.options && !campo.options.includes(valor)) {
      erros.push({ campo: campo.key, mensagem: campo.label + ": escolha uma das opções." });
    }
    dados[campo.key] = valor.slice(0, TAMANHO_MAX_TEXTO);
  }

  const nome = dados.full_name;
  if (nome.length < 2 || nome.length > 200) {
    erros.push({ campo: "full_name", mensagem: "Informe seu nome completo (de 2 a 200 caracteres)." });
  }

  return { ok: erros.length === 0, erros, dados };
}

// Campos de uma etapa (índice começa em 0) que têm erro, para mostrar ao cliente onde corrigir.
export function errosDaEtapa(erros, etapa) {
  const chaves = new Set(SECOES[etapa].fields.map((f) => f.key));
  return erros.filter((e) => chaves.has(e.campo));
}
