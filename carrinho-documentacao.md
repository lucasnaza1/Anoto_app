# Guia de OCR e extração com IA para o Anoto

Este guia propõe uma evolução do Anoto para importar produtos de cardápios, encartes, catálogos e listas fotografadas. A primeira versão deve transformar uma imagem em sugestões revisáveis; a pessoa confirma o que entra na lista.

## 1. Ponto de partida do projeto

O app atual é React 18 + TypeScript + Vite, com PWA via `vite-plugin-pwa`. As listas, itens e compras arquivadas são salvos localmente no `localStorage` (`carrinho:v2`). O frontend não tem backend, autenticação, upload de arquivo ou chamada a serviço de OCR/IA.

O item atual contém `name`, `unit` (`un` ou `kg`), `price`, `qty` e `done`. `price` representa preço por unidade ou por kg; `qty` representa quantidade comprada ou peso em kg. Não há categoria nem procedência/confiança dos dados. O formulário e a conversão para item existente ficam em `src/components/Sheet.tsx` e `src/App.tsx`; persistência e migração estão em `src/lib/storage.ts`.

O build atual gera arquivos estáticos. Para chamar serviços externos sem expor credenciais, será necessário adicionar uma API hospedada no servidor. A configuração PWA pode continuar servindo a lista offline; a importação de documentos precisa de conexão.

## 2. Experiência desejada

1. Na tela de planejamento, a pessoa escolhe **Importar foto** (e, numa etapa posterior, PDF).
2. O app mostra prévia, nome do arquivo, progresso e opção para cancelar.
3. A API extrai o texto e organiza possíveis produtos.
4. Uma tela de revisão permite corrigir nome, preço, categoria, unidade e quantidade; valores duvidosos ficam destacados.
5. Só os itens confirmados são adicionados à lista ativa. Cada sugestão também pode ser descartada.

Nunca inserir resultados automaticamente na lista sem uma confirmação explícita. Se o processamento falhar ou não houver produtos legíveis, preservar a lista e explicar o problema.

## 3. Stack recomendada

| Camada | Recomendação inicial | Motivo |
|---|---|---|
| Aplicativo | Manter React + TypeScript + Vite | Reaproveita a arquitetura e o fluxo atual. |
| Captura | `<input type="file" accept="image/*" capture="environment">` e seletor de galeria | Funciona no navegador móvel e não exige SDK nativo. A captura pode variar por dispositivo. |
| API | Node.js + TypeScript + Fastify, como serviço separado | Mantém a linguagem do frontend e recebe arquivos com validação e limites. O servidor atual não existe; Fastify é uma nova escolha, não uma dependência já presente. |
| Validação | Zod ou Valibot nos limites da API | Validar o arquivo recebido e a resposta da IA em tempo de execução, além dos tipos TypeScript. |
| OCR para piloto | Google Cloud Vision `DOCUMENT_TEXT_DETECTION` para imagens densas | Retorna texto com hierarquia e posições, úteis para relacionar nome, preço e localização na página. Manter a integração atrás de uma interface de provedor. |
| Extração semântica | Serviço de IA chamado apenas pelo backend, com saída JSON estruturada e validada | Converte o texto em registros previsíveis e permite trocar o provedor sem refazer a interface. Escolher o provedor após comparar exemplos reais, custo e qualidade. |
| Hospedagem | Frontend estático e API no mesmo domínio, com `/api/*` encaminhado ao serviço Node | Evita CORS amplo e combina com a intenção documentada de hospedar via Coolify/reverse proxy. A configuração de deploy ainda precisa ser criada. |

O Cloud Vision distingue `TEXT_DETECTION` (texto esparso em imagens) de `DOCUMENT_TEXT_DETECTION` (texto denso/documentos) e retorna estrutura de blocos, palavras e posições. A documentação recomenda avaliar Document AI para documentos digitalizados e extração estruturada. Para o piloto de fotos de encartes, o Vision é um ponto inicial simples; se o produto passar a depender de PDFs e documentos longos, comparar Document AI. Fontes: [OCR do Cloud Vision](https://docs.cloud.google.com/vision/docs/ocr) e [comparação de OCR para documentos](https://docs.cloud.google.com/document-ai/docs/enterprise-document-ocr).

### Alternativas a manter em vista

- **Tesseract.js no navegador:** pode servir para um protótipo local ou fallback sem rede, mas não é a escolha principal para encartes com várias colunas, fontes decorativas e preços pequenos. O projeto informa que não oferece suporte direto a PDF. Fonte: [escopo do Tesseract.js](https://github.com/naptha/tesseract.js#project-scope).
- **Modelo multimodal lendo a imagem diretamente:** vale comparar como alternativa ao OCR separado. Pode interpretar o contexto visual, mas a saída ainda precisa ser validada e revisada. Separar OCR e extração deixa o texto reconhecido disponível para auditoria e substituição de provedores.
- **PDF:** deixar fora do primeiro corte. PDFs escaneados podem exigir renderização por página e processamento assíncrono; o fluxo de arquivo do Vision usa armazenamento em nuvem em certos modos. Ao incluir PDF, avaliar Document AI ou uma pipeline própria de renderização e OCR, com limites de páginas/tamanho e limpeza dos arquivos temporários.

## 4. Desenho do processamento

```text
React/Vite (imagem e revisão)
          │ POST /api/extractions (multipart)
          ▼
API Node/Fastify ── valida tamanho, MIME e conteúdo
          │
          ├── OCR provider ── texto + páginas/blocos/posições
          │
          └── AI extraction provider ── JSON estruturado
                         │
                         ▼
               validação de schema
                         │
                         ▼
          rascunho temporário → revisão → confirmar
                                      │
                                      ▼
                       itens na lista/localStorage
```

Sugestão de endpoint inicial: `POST /api/extractions`, recebendo uma imagem por requisição. A resposta pode ser síncrona para uma imagem pequena. Se medições mostrarem demora ou se entrarem PDFs/múltiplas páginas, mudar para operação assíncrona (`202 Accepted`, identificador e consulta de status) sem mudar o modelo de revisão do frontend.

Separar o código do servidor em módulos como `routes/extractions`, `services/ocr`, `services/product-extractor` e `schemas/extraction`. A rota não deve conhecer detalhes específicos do provedor: usar adaptadores com métodos equivalentes a `recognize(file)` e `extractProducts(ocrResult)`.

## 5. Formato dos resultados e revisão

Manter o rascunho de extração separado de `Item`. Uma sugestão de contrato:

```ts
type ReviewStatus = "pending" | "accepted" | "rejected";
type PriceBasis = "per_unit" | "per_kg" | "per_g" | "per_liter" | "per_package" | "total" | "unknown";
type MeasureUnit = "un" | "kg" | "g" | "l" | "ml" | "package" | "unknown";

interface ExtractedProductDraft {
  id: string;
  name: string | null;
  category: string | null;
  measureUnit: MeasureUnit;
  price: number | null;
  priceBasis: PriceBasis;
  packageAmount: number | null;
  suggestedListQty: number | null;
  confidence: {
    name: number | null;
    category: number | null;
    unit: number | null;
    price: number | null;
  };
  source: { page: number | null; text: string; box?: number[] };
  reviewStatus: ReviewStatus;
}
```

Confiança é uma indicação para priorizar revisão, não uma garantia de acerto. Guardar confiança separada por campo: o nome pode estar claro enquanto o preço está ilegível. Conservar o trecho de origem e, se o OCR fornecer, a posição na imagem para ajudar a conferir. Não inventar preço, unidade ou categoria: usar `null`/`unknown` quando o documento não sustentar uma resposta.

Há duas quantidades diferentes: o tamanho da embalagem identificado no documento (por exemplo, pacote de 500 g) e quanto a pessoa quer comprar. Não copiar uma para a outra automaticamente. Para manter compatibilidade inicial, só mapear a `Item` existente quando a unidade e a base de preço forem representáveis: `un` com preço por unidade ou `kg` com preço por kg. Os demais casos podem ser confirmados como item simples após conversão explícita ou ficar indisponíveis até o modelo aceitar mais unidades.

Na confirmação, criar novos IDs no cliente e gravar `done: false`. Não persistir a imagem nem o rascunho após concluir a revisão na primeira versão. Se no futuro houver histórico de importações, definir retenção e consentimento antes de armazenar originais ou resultados.

## 6. Evolução do modelo do Anoto

O campo atual `unit` combina tipo de venda e unidade de medida. OCR de catálogo traz unidades como litro, grama e embalagem; ampliar o `Unit` sem distinguir preço por medida pode gerar totais errados. Evoluir o domínio com cuidado:

- adicionar `category?: string | null` ao item, com categorias controladas no app ou nomes livres normalizados;
- separar unidade de medida (`un`, `kg`, `g`, `l`, `ml`, `package`) da base do preço (`por unidade`, `por kg`, `por litro`, etc.);
- definir como `qty` se relaciona à unidade e à base de preço, antes de suportar unidades além de `un`/`kg`;
- atualizar `subtotal`, `qtyLabel`, `priceLabel`, formulário e migração `carrinho:v2` para uma nova versão de storage;
- manter a leitura dos estados antigos, preenchendo valores padrão sem perder listas nem arquivos.

Para o MVP, não é necessário persistir metadados de confiança nos itens finais. Eles pertencem ao rascunho de importação e deixam de ser relevantes após a conferência. Se houver necessidade de auditoria, acrescentar procedência opcional ao item numa migração posterior.

## 7. Segurança, privacidade e operação

- Nunca colocar chave de OCR ou IA em `VITE_*`, no bundle do navegador ou no `localStorage`.
- Validar MIME real, extensão, tamanho máximo, quantidade de páginas (quando houver PDF) e tempo de processamento no servidor.
- Aplicar limite de requisições e um limite de custo por usuário/dispositivo; não aceitar URL arbitrária para o servidor baixar arquivos.
- Processar em memória ou armazenamento temporário privado e apagar arquivo temporário após o processamento/expiração.
- Informar na interface que a imagem será enviada para processamento online. Não enviar documentos de forma automática.
- Usar HTTPS e restringir CORS ao domínio do app. Adicionar autenticação ou mecanismo de cota antes de abrir a API publicamente; o app atual não tem identidade de usuário.
- Registrar métricas de latência, falha e consumo sem gravar imagem ou texto integral por padrão.

## 8. Plano de entrega

### Etapa 0 — exemplos e critérios

Reunir exemplos autorizados de cardápios, encartes e fotos de celular, incluindo casos difíceis: brilho, baixa resolução, duas colunas, ofertas, preço por kg e promoções do tipo “leve 3”. Definir um conjunto pequeno de referência e medir separadamente acerto de nome, preço, base de preço, unidade e categoria.

### Etapa 1 — MVP com imagens

- ação de importação e prévia no modo planejamento;
- backend Node/TypeScript com limite de upload e endpoint de imagem;
- OCR via adaptador e extração IA em JSON validado;
- tela de revisão que permite editar, aceitar e descartar cada sugestão;
- inserir apenas campos compatíveis com o modelo atual ou pedir correção/conversão explícita;
- tratar estados de carregamento, erro, arquivo ilegível e ausência de conexão;
- manter os rascunhos em memória enquanto a tela está aberta.

### Etapa 2 — confiabilidade e modelo

- expandir categorias e unidades com migração de storage;
- suportar preço por kg/litro, tamanho de embalagem e promoções de maneira inequívoca;
- calibrar limiares de confiança com exemplos reais e definir quais campos exigem sempre confirmação;
- comparar provedor de OCR e provedor de extração com custo/qualidade registrados.

### Etapa 3 — PDFs e refinamentos

- PDF multipágina, processamento assíncrono, cancelamento e limite de páginas;
- seleção/corte de área, correção de rotação e reprocessamento;
- histórico opcional de importações somente após definir retenção e benefício para a pessoa usuária.

## 9. Decisões recomendadas agora

1. Preservar React + TypeScript + Vite no cliente.
2. Criar um serviço Node + TypeScript separado em vez de chamar fornecedores pelo navegador.
3. Iniciar com foto/imagem; deixar PDF para a etapa seguinte.
4. Usar OCR denso de documento como referência inicial e comparar com leitura multimodal direta em um conjunto de exemplos do Anoto.
5. Tratar categoria e confiança como sugestões, nunca como fatos confirmados.
6. Criar uma tela de revisão antes de incorporar dados à lista.
7. Adiar a ampliação das unidades até definir uma fórmula de subtotal consistente para cada base de preço.

## 10. Referências técnicas

- [Cloud Vision: reconhecimento de texto em imagens](https://docs.cloud.google.com/vision/docs/ocr)
- [Cloud Vision: recursos e diferenças entre detecção de texto e documento](https://docs.cloud.google.com/vision/docs/features-list)
- [Google Document AI: escolha de OCR para documentos](https://docs.cloud.google.com/document-ai/docs/enterprise-document-ocr)
- [Tesseract.js: escopo e limitações](https://github.com/naptha/tesseract.js#project-scope)
