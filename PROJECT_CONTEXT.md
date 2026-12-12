# PROJECT_CONTEXT — Gestão de HUB

## Baseline

- Fonte: pasta `facchini-gestao-de-hub` do Google Drive.
- Arquivos recebidos: `index.html`, `style.css`, `script.js`.
- Repositório de destino: `pedrodenadai29/gestao-de-hub`.

## Finalidade

Aplicação web de apoio à gestão do HUB, com acompanhamento de fluxo por setores, operações do roteiro, erros/divergências e indicadores diários e acumulados.

## Arquitetura

Aplicação frontend sem backend identificado nos arquivos recebidos:
- `index.html`: estrutura de navegação, painéis, formulários e modais.
- `style.css`: apresentação visual.
- `script.js`: estado da aplicação, cache local, registro de erros, movimentações, gráficos e operações de planilha.

## Fluxos funcionais identificados

- Navegação entre painéis diário, acumulado, erros, roteiro e auditoria.
- Registro manual e ajuste de erros por setor.
- Consulta e remoção de registros.
- Importação de XLSX.
- Exportação de visões diária, geral e histórica.
- Atualização de indicadores e gráficos.

## Dados e persistência

O JavaScript mantém estado de setores, registros, fluxo de erros, horas de erro e lotes conferidos. A persistência identificada é baseada em `localStorage`, sem sincronização entre navegadores.

## Dependências externas

A página carrega Chart.js, Highcharts e fontes web por CDN. A disponibilidade visual completa depende da rede, salvo recursos que o navegador já tenha armazenado em cache.

## Limitações e segurança

- Não foi identificado backend ou autenticação centralizada.
- `localStorage` não fornece segregação de acesso nem persistência multiusuário.
- Não publicar dados reais de operação no repositório.
- Não expor a aplicação em rede antes de implementar controles de autenticação, autorização e persistência no servidor.
