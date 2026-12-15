# AnotoAI --- Guia de integração com OpenRouter

**Versão:** 1.0\
**Data:** 15/12/2026\
**Arquitetura considerada:** PWA + backend serverless\
**Provedor inicial:** OpenRouter\
**Estratégia:** começar com modelos gratuitos, manter abstração de
provedores e permitir troca de modelos por configuração.

------------------------------------------------------------------------

## 1. Objetivo

Este documento orienta a integração do AnotoAI ao Anoto, aproveitando a
arquitetura PWA existente e funções serverless como backend.

O AnotoAI deve transformar entradas do usuário --- principalmente
imagens de cardápios, encartes e catálogos --- em informações
estruturadas que possam ser revisadas e adicionadas à lista de compras.

A integração não deve acoplar a aplicação ao OpenRouter. O OpenRouter
será o primeiro provedor implementado por trás de uma camada interna
chamada **AI Gateway**.

### Princípios

1.  A chave do OpenRouter nunca pode chegar ao navegador.
2.  O PWA não chama o OpenRouter diretamente.
3.  Componentes de interface não conhecem IDs de modelos.
4.  Cada tarefa possui um modelo primário e uma alternativa configurada.
5.  Toda saída de IA é considerada não confiável até ser validada.
6.  A IA sugere dados; o usuário confirma antes de alterar a lista.
7.  Modelos gratuitos são adequados para desenvolvimento e testes, mas
    não garantem disponibilidade ou capacidade de produção.

------------------------------------------------------------------------

## 2. Arquitetura-alvo

``` text
┌───────────────────────────────┐
│           Anoto PWA           │
│                               │
│  Chat / Captura de imagem     │
│  Pré-visualização de produtos │
│  Confirmação e edição         │
└───────────────┬───────────────┘
                │ HTTPS
                ▼
┌───────────────────────────────┐
│       Funções Serverless      │
│                               │
│  Autenticação / validação     │
│  Limites e controle de uso    │
│  AI Gateway                   │
│   ├─ Model Registry           │
│   ├─ Task Router              │
│   ├─ Prompt Registry          │
│   ├─ OpenRouter Adapter       │
│   └─ Output Validation        │
└───────────────┬───────────────┘
                │ API compatível com OpenAI
                ▼
┌───────────────────────────────┐
│           OpenRouter          │
│                               │
│  Muse Ember 1.1               │
│  Nemotron 3.5 Super VL        │
│  Nemotron 3 Ultra             │
│  Gemma 4 26B A4B              │
│  openrouter/free              │
└───────────────────────────────┘
```

### Responsabilidades

**PWA** - Capturar ou selecionar imagens. - Validar formato e tamanho
antes do envio. - Exibir estado de processamento e erros. - Apresentar
os produtos extraídos para revisão. - Enviar ao backend apenas os dados
necessários.

**Serverless** - Proteger a API Key. - Validar entrada, autenticação e
limites. - Escolher o modelo conforme a tarefa. - Montar prompts e
chamadas ao OpenRouter. - Validar e normalizar respostas. - Retornar
contratos estáveis ao PWA.

**OpenRouter** - Encaminhar as requisições aos modelos selecionados. -
Disponibilizar modelos gratuitos e pagos através de uma API unificada.

> A pasta e os endpoints serverless devem seguir o provedor e o
> framework já adotados pelo projeto. A estrutura abaixo é lógica, não
> uma exigência de diretórios específica da Vercel, Cloudflare ou outro
> provedor.

------------------------------------------------------------------------

## 3. Catálogo de modelos pré-definido

Os IDs abaixo são os identificadores de API consultados no catálogo do
OpenRouter em 15/12/2026. Antes de publicar, confirmar disponibilidade,
modalidade, preço e limites na página de cada modelo.

### 3.1 Modelos principais

  ------------------------------------------------------------------------------------------------
  Papel no AnotoAI  Modelo            ID OpenRouter                              Uso recomendado
  ----------------- ----------------- ------------------------------------------ -----------------
  Visão principal   NVIDIA Nemotron   `nvidia/nemotron-3.5-super-vl:free`        Imagens de
                    3.5 Super VL                                                 encartes,
                    (free)                                                       cardápios,
                                                                                 documentos e
                                                                                 tabelas

  Chat e extração   Meta Muse Ember   `meta/muse-ember-1.1:free`                 Chat,
  textual           1.1 (free)                                                   interpretação de
                                                                                 texto,
                                                                                 normalização e
                                                                                 extração

  Raciocínio        NVIDIA Nemotron 3 `nvidia/nemotron-3-ultra-550b-a55b:free`   Casos ambíguos,
  textual           Ultra (free)                                                 planejamento e
                                                                                 análise textual
                                                                                 mais complexa

  Visão alternativa Google Gemma 4    `google/gemma-4-26b-a4b-it:free`           Segunda opção
                    26B A4B IT (free)                                            para imagem e
                                                                                 saída estruturada

  Roteador genérico OpenRouter Free   `openrouter/free`                          Fallback
                    Router                                                       experimental para
                                                                                 tarefas
                                                                                 compatíveis
  ------------------------------------------------------------------------------------------------

### 3.2 Distribuição recomendada por tarefa

  -------------------------------------------------------------------------------------------------------------
  Tarefa                  Primário                                   Alternativa
  ----------------------- ------------------------------------------ ------------------------------------------
  Analisar imagem         `nvidia/nemotron-3.5-super-vl:free`        `google/gemma-4-26b-a4b-it:free`

  Ler cardápio/encarte    `nvidia/nemotron-3.5-super-vl:free`        `meta/muse-ember-1.1:free`

  Extrair produtos de     `meta/muse-ember-1.1:free`                 `nvidia/nemotron-3-ultra-550b-a55b:free`
  texto OCR                                                          

  Normalizar nome,        `meta/muse-ember-1.1:free`                 `google/gemma-4-26b-a4b-it:free`
  unidade e categoria                                                

  Chat do AnotoAI         `meta/muse-ember-1.1:free`                 `nvidia/nemotron-3-ultra-550b-a55b:free`

  Análise textual         `nvidia/nemotron-3-ultra-550b-a55b:free`   `meta/muse-ember-1.1:free`
  complexa                                                           
  -------------------------------------------------------------------------------------------------------------

**Decisão importante:** Muse Ember 1.1 também aceita imagens, PDFs,
áudio e vídeo segundo sua ficha no OpenRouter. Mesmo assim, manter
Nemotron Super VL como modelo especializado inicial de visão facilita
medir e comparar a qualidade das extrações.

**Não usar Nemotron 3 Ultra como modelo de visão:** sua ficha informa
entrada e saída de texto. Ele deve ficar reservado a tarefas textuais.

### 3.3 Por que não usar apenas `openrouter/free`?

O roteador gratuito escolhe dinamicamente um modelo gratuito compatível
com os recursos da solicitação. Isso é útil como fallback, mas pode
mudar o comportamento e a qualidade entre chamadas.

Para extração de preços, queremos previsibilidade. Portanto: - usar IDs
específicos como padrão; - usar `openrouter/free` apenas como fallback
controlado ou em testes; - registrar o modelo efetivamente utilizado em
cada resposta; - validar a saída independentemente do modelo.

### 3.4 Modelos fora do escopo inicial

Não integrar embeddings, rerankers, modelos de áudio ou modelos de
decisão nesta primeira entrega. Eles podem ser úteis futuramente para
busca semântica, histórico de preços e classificação em escala, mas não
são necessários para o primeiro fluxo de imagem → produtos → lista.

------------------------------------------------------------------------

## 4. Configuração e segredo da API

Criar a variável de ambiente no ambiente serverless:

``` env
OPENROUTER_API_KEY=sk-or-v1-...
OPENROUTER_BASE_URL=https://openrouter.ai/api/v1
```

Regras: - Não adicionar a chave ao repositório. - Não usar prefixos de
variáveis públicas como `VITE_`, `NEXT_PUBLIC_` ou equivalentes. - Não
incluir a chave em respostas, logs, analytics ou mensagens de erro. -
Usar secrets do provedor serverless em desenvolvimento, homologação e
produção. - Se a chave já tiver sido exposta no frontend, histórico
público ou repositório, revogá-la e gerar outra. - Configurar limites de
gasto e permissões na página de chaves do OpenRouter, quando
disponíveis.

Endpoint de chat:

``` text
POST https://openrouter.ai/api/v1/chat/completions
```

Cabeçalhos mínimos:

``` http
Authorization: Bearer <OPENROUTER_API_KEY>
Content-Type: application/json
```

Pode-se incluir `HTTP-Referer` e `X-Title` para identificação da
aplicação no OpenRouter.

------------------------------------------------------------------------

## 5. Contratos internos do AnotoAI

O frontend deve chamar endpoints próprios do Anoto, não o endpoint do
OpenRouter.

### Endpoints sugeridos

  -----------------------------------------------------------------------------------
  Método                  Endpoint                     Responsabilidade
  ----------------------- ---------------------------- ------------------------------
  POST                    `/api/ai/analyze-image`      Interpretar imagem e
                                                       identificar conteúdo

  POST                    `/api/ai/extract-products`   Extrair e normalizar produtos
                                                       a partir de texto ou resultado
                                                       visual

  POST                    `/api/ai/chat`               Conversar com contexto
                                                       permitido da lista atual

  GET                     `/api/ai/status`             Verificar
                                                       disponibilidade/configuração
                                                       sem revelar segredos
  -----------------------------------------------------------------------------------

Ajustar os caminhos ao padrão de rotas já existente. Não criar endpoints
duplicados se o agente já tiver definido uma convenção equivalente.

### Resposta padrão

``` json
{
  "success": true,
  "data": {},
  "meta": {
    "task": "product_extraction",
    "model": "meta/muse-ember-1.1:free",
    "provider": "openrouter",
    "requestId": "id-da-requisicao"
  },
  "error": null
}
```

Em caso de erro:

``` json
{
  "success": false,
  "data": null,
  "meta": {
    "task": "product_extraction",
    "requestId": "id-da-requisicao"
  },
  "error": {
    "code": "MODEL_UNAVAILABLE",
    "message": "Não foi possível processar a solicitação agora."
  }
}
```

Nunca retornar detalhes internos, stack traces ou a API Key ao cliente.

------------------------------------------------------------------------

## 6. Schema de produto extraído

O contrato de dados deve ser independente do modelo utilizado.

Exemplo de estrutura:

``` json
{
  "items": [
    {
      "name": "Arroz",
      "brand": null,
      "price": 24.9,
      "currency": "BRL",
      "packageQuantity": 5,
      "packageUnit": "kg",
      "category": "Alimentos",
      "priceDescription": null,
      "confidence": 0.96,
      "needsReview": false,
      "sourceText": "Arroz 5kg — R$ 24,90"
    }
  ],
  "documentType": "supermarket_flyer",
  "warnings": []
}
```

### Regras de extração

-   `price` deve ser número decimal, nunca texto formatado.
-   `currency` deve ser `BRL` para valores em reais.
-   Separar quantidade da embalagem e unidade: `5` + `kg`.
-   Não confundir preço por quilo com preço da embalagem.
-   Não inventar marca, quantidade, unidade ou preço.
-   Se o preço não puder ser identificado, retornar `null` e marcar
    `needsReview`.
-   Preservar trecho de origem quando possível para facilitar
    conferência.
-   Não transformar preço promocional condicionado em preço normal:
    registrar a condição em `priceDescription`.
-   Não adicionar automaticamente os itens à lista sem confirmação do
    usuário.

A confiança retornada pelo modelo é apenas um sinal auxiliar, não uma
probabilidade calibrada. A aplicação deve aplicar suas próprias regras
de revisão.

------------------------------------------------------------------------

## 7. Prompts e responsabilidades

Manter prompts no backend, versionados e separados por tarefa.

### Prompt de visão

Objetivo: descrever o conteúdo visual relevante e localizar itens,
preços, unidades e condições promocionais.

Instruções essenciais: - analisar apenas o que está visível; - preservar
valores e unidades exatamente como aparecem; - não completar trechos
ilegíveis por suposição; - apontar ambiguidades; - retornar estrutura
compatível com o schema definido; - responder em português do Brasil.

### Prompt de extração

Objetivo: converter texto reconhecido em produtos normalizados.

Instruções essenciais: - não criar informações ausentes; - converter
vírgula decimal para número; - separar embalagem, quantidade e
unidade; - preservar condições de oferta; - retornar `null` quando um
campo não puder ser identificado.

### Prompt de chat

Objetivo: ajudar o usuário a organizar compras com base apenas no
contexto fornecido pelo backend.

Instruções essenciais: - responder em português do Brasil; - não afirmar
que alterou a lista sem uma ação confirmada pela aplicação; -
diferenciar fatos da lista de sugestões; - solicitar confirmação antes
de ações que modifiquem dados; - não inventar preços ou disponibilidade
de produtos.

------------------------------------------------------------------------

## 8. Fluxo principal: imagem para lista de compras

1.  Usuário seleciona ou fotografa um encarte/cardápio.
2.  PWA valida formato, tamanho e resolução.
3.  PWA envia a imagem para `/api/ai/analyze-image`.
4.  Função serverless valida autenticação, limites e conteúdo.
5.  AI Gateway seleciona `nvidia/nemotron-3.5-super-vl:free`.
6.  OpenRouter processa a imagem.
7.  Backend valida a resposta e, se necessário, executa a etapa de
    normalização com Muse Ember.
8.  Backend retorna os produtos no schema interno.
9.  PWA apresenta os itens em uma tela de revisão.
10. Usuário corrige, seleciona e confirma os produtos.
11. Apenas os itens confirmados são adicionados à lista local.

### Tratamento de imagens

-   Definir limite de bytes e dimensões no backend e frontend.
-   Aceitar somente tipos de imagem permitidos.
-   Remover metadados EXIF quando possível.
-   Redimensionar/comprimir no cliente sem tornar preços ilegíveis.
-   Para imagens grandes ou documentos multipágina, considerar
    armazenamento temporário e processamento por partes.
-   Não registrar o conteúdo da imagem em logs.
-   Excluir arquivos temporários após o processamento, conforme a
    infraestrutura permitir.

------------------------------------------------------------------------

## 9. AI Gateway e roteamento

Criar um registro central de modelos. Exemplo conceitual em TypeScript:

``` ts
export const AI_MODELS = {
  vision: {
    primary: "nvidia/nemotron-3.5-super-vl:free",
    fallback: "google/gemma-4-26b-a4b-it:free",
  },
  chat: {
    primary: "meta/muse-ember-1.1:free",
    fallback: "nvidia/nemotron-3-ultra-550b-a55b:free",
  },
  extraction: {
    primary: "meta/muse-ember-1.1:free",
    fallback: "google/gemma-4-26b-a4b-it:free",
  },
  reasoning: {
    primary: "nvidia/nemotron-3-ultra-550b-a55b:free",
    fallback: "meta/muse-ember-1.1:free",
  },
} as const;
```

A seleção deve ocorrer no backend por tipo de tarefa. Não aceitar um
`model` arbitrário enviado pelo PWA.

### Política de fallback

1.  Chamar o modelo primário.
2.  Em timeout, indisponibilidade ou erro transitório, tentar uma única
    alternativa.
3.  Não repetir automaticamente erros de validação ou entrada inválida.
4.  Limitar tentativas para não consumir a cota gratuita
    desnecessariamente.
5.  Se ambos falharem, retornar erro amigável e permitir nova tentativa
    manual.
6.  Registrar o modelo escolhido, duração, status e request ID, sem
    registrar chave, imagem ou conteúdo pessoal.

Não executar fallback quando a primeira resposta for válida, mas apenas
porque a aplicação prefere outro modelo. Para baixa confiança ou campos
ausentes, pode-se solicitar revisão ou uma segunda análise
explicitamente limitada.

------------------------------------------------------------------------

## 10. Limites, custos e privacidade

As variantes gratuitas `:free` possuem limites sujeitos às regras
vigentes do OpenRouter. A página oficial consultada informa 20
requisições por minuto e 50 por dia para essas variantes, com aumento
para 1.000 por dia após compra de pelo menos US\$ 10 em créditos.
Limites podem mudar; conferir a documentação antes de lançar.

Pontos de atenção: - chamadas malsucedidas também podem consumir cota; -
o roteador `openrouter/free` não elimina limites dos
modelos/provedores; - uma imagem pode gerar mais tokens e latência do
que uma mensagem textual; - disponibilidade de modelos gratuitos pode
mudar; - não prometer uso ilimitado ou disponibilidade contínua com
modelos gratuitos.

### Privacidade

-   Enviar apenas os dados necessários à tarefa.
-   Não enviar listas completas se a tarefa precisar de uma única
    imagem.
-   Evitar imagens com rostos, documentos pessoais, dados de pagamento
    ou informações sensíveis.
-   Conferir as políticas de retenção e treinamento de cada provedor.
-   A ficha do Nemotron 3 Ultra gratuito exibe aviso específico de que o
    endpoint pode registrar dados para segurança e melhoria de produtos
    NVIDIA e recomenda não enviar informações confidenciais ou dados
    pessoais. Não utilizar esse modelo para conteúdo sensível.
-   Não tratar o fato de a API Key ser própria como garantia de
    privacidade do conteúdo enviado aos provedores.

------------------------------------------------------------------------

## 11. Segurança do endpoint serverless

A API Key do OpenRouter protege a conta do projeto, mas não autentica
automaticamente os usuários do Anoto.

Implementar conforme a realidade atual do app: - autenticação, se já
existir; - rate limit por usuário ou sessão/dispositivo; - limite de
tamanho do corpo e da imagem; - validação de MIME type e conteúdo
real; - allowlist de tarefas e modelos; - timeout de chamadas
externas; - proteção contra abuso e repetição; - CORS restrito aos
domínios do Anoto; - logs sem segredos; - quotas diárias por usuário
quando aplicável.

Se o Anoto continuar sem contas, reconhecer que uma função serverless
publicamente acessível pode ser abusada. Um identificador local isolado
não é autenticação forte. Aplicar rate limit, proteção contra bots e
limites globais; avaliar autenticação antes de liberar uso amplo.

------------------------------------------------------------------------

## 12. Testes e critérios de aceite

Criar um conjunto fixo de imagens de teste, sem dados pessoais,
contendo: - encarte nítido; - encarte com texto pequeno; - cardápio; -
imagem inclinada; - imagem parcialmente cortada; - promoção com
condição; - preço por unidade e preço por peso; - imagem sem
produtos/preços; - imagem ilegível.

### Critérios mínimos

-   A chave não aparece no bundle do PWA nem nas ferramentas do
    navegador.
-   O backend consegue chamar cada modelo configurado.
-   O modelo de visão recebe imagem corretamente.
-   A resposta sempre passa pelo schema/validador.
-   Preços ausentes ou ilegíveis não são inventados.
-   Produtos duplicados são tratados de forma consistente.
-   O usuário revisa antes de adicionar itens.
-   Timeout e indisponibilidade geram mensagens tratadas.
-   Fallback é limitado e registrado.
-   A aplicação continua funcionando sem o AnotoAI.

Medir por modelo: - precisão de nome; - precisão de preço; - precisão de
unidade/embalagem; - taxa de campos ausentes; - taxa de alucinação; -
latência; - falhas; - consumo de cota.

Não escolher o modelo vencedor apenas pelo ranking de uso do OpenRouter.
Comparar os modelos com o mesmo conjunto de imagens reais do Anoto.

------------------------------------------------------------------------

## 13. Plano de implementação recomendado

### Etapa 0 --- Reconhecimento do projeto

-   Ler a arquitetura e convenções existentes.
-   Identificar provedor serverless, rotas, runtime e mecanismo de
    secrets.
-   Reaproveitar componentes e serviços já definidos pelo agente.
-   Não criar backend paralelo nem reestruturar o PWA sem necessidade.

### Etapa 1 --- Fundação

-   Configurar secrets.
-   Criar OpenRouter adapter.
-   Criar Model Registry.
-   Criar AI Gateway.
-   Implementar `/api/ai/status` e um teste textual.
-   Validar resposta e erros.

### Etapa 2 --- Visão

-   Implementar upload seguro.
-   Integrar Nemotron Super VL.
-   Testar imagens de referência.
-   Integrar fallback Gemma 4.

### Etapa 3 --- Extração

-   Definir schema definitivo conforme o modelo de dados do Anoto.
-   Criar prompts versionados.
-   Implementar validação e normalização.
-   Criar tela de revisão e confirmação.

### Etapa 4 --- Chat

-   Integrar Muse Ember.
-   Definir contexto mínimo da lista.
-   Implementar histórico conforme as decisões atuais de persistência.
-   Separar sugestões de ações reais na aplicação.

### Etapa 5 --- Estabilização

-   Medir qualidade dos modelos.
-   Testar limites e falhas.
-   Implementar rate limit.
-   Documentar custos, privacidade e operação.
-   Só então avaliar modelos pagos ou outros provedores.

------------------------------------------------------------------------

## 14. Instruções para o agente de desenvolvimento

Antes de alterar arquivos:

1.  Inspecione o repositório e leia a documentação existente.
2.  Identifique o que já foi implementado para o AnotoAI.
3.  Compare a arquitetura existente com este guia.
4.  Preserve decisões e componentes já aprovados.
5.  Apresente um plano de integração incremental e os arquivos que
    pretende alterar.
6.  Não sobrescreva serviços existentes sem justificar a necessidade.

Durante a implementação:

-   Use os IDs de modelo definidos neste guia como configuração inicial.
-   Mantenha os IDs centralizados no backend.
-   Nunca exponha `OPENROUTER_API_KEY` no PWA.
-   Não invente suporte a recursos sem conferir a ficha do modelo.
-   Trate a resposta do LLM como entrada não confiável.
-   Não adicione automaticamente produtos sem confirmação.
-   Não introduza banco de dados apenas para viabilizar a chamada de IA.
-   Siga o padrão de testes, lint e tipagem já utilizado no repositório.

Ao concluir cada etapa: - listar arquivos criados/alterados; - explicar
decisões; - informar variáveis de ambiente necessárias; - executar
testes; - registrar limitações conhecidas; - aguardar validação antes de
avançar para uma etapa de maior escopo.

------------------------------------------------------------------------

## 15. Referências oficiais

-   [Coleção de modelos
    gratuitos](https://openrouter.ai/collections/free-models)
-   [Nemotron 3.5 Super
    VL](https://openrouter.ai/nvidia/nemotron-3.5-super-vl:free)
-   [Muse Ember 1.1](https://openrouter.ai/meta/muse-ember-1.1:free)
-   [Nemotron 3
    Ultra](https://openrouter.ai/nvidia/nemotron-3-ultra-550b-a55b:free)
-   [Gemma 4 26B A4B
    IT](https://openrouter.ai/google/gemma-4-26b-a4b-it:free)
-   [OpenRouter Free Router](https://openrouter.ai/openrouter/free)
-   [Quickstart](https://openrouter.ai/docs/quickstart)
-   [Rate Limits](https://openrouter.ai/docs/api-reference/limits)

**Nota de manutenção:** catálogo, IDs, preços, limites e disponibilidade
de modelos mudam. Revisar esta seção antes de cada release relevante. Os
modelos listados são uma configuração inicial recomendada, não uma
garantia de disponibilidade permanente.
