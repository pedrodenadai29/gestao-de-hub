# Gestão de HUB

Aplicação web para acompanhar o fluxo interno de materiais, registrar divergências e monitorar indicadores operacionais do HUB.

## Funcionalidades identificadas

- Painel diário e painel de gestão acumulada.
- Acompanhamento do fluxo por setores e operações do roteiro.
- Registro manual de erros e divergências.
- Gestão de registros e auditoria de operações.
- Importação de planilha XLSX.
- Exportação de relatórios e históricos para XLSX.
- Indicadores, gráficos e visualizações de fluxo.
- Ajuste de registros, filtros e visualização de históricos.

## Tecnologias

- HTML5, CSS3 e JavaScript.
- Chart.js e Highcharts (recursos externos carregados por CDN).
- Persistência local no navegador por meio de `localStorage`.
- Importação e exportação de planilhas XLSX conforme as bibliotecas carregadas pela página.

## Executar localmente

Na raiz do projeto, inicie um servidor estático:

```bash
python -m http.server 8000
```

Acesse `http://localhost:8000` no navegador. A primeira abertura requer conexão com a internet para carregar bibliotecas e fontes externas referenciadas por CDN.

## Persistência e limites

O código utiliza cache no navegador para manter setores, registros, fluxo de erros, horas de erro e lotes conferidos. Essa persistência é local à origem/perfil do navegador e não representa sincronização entre usuários ou dispositivos. Não foi identificado backend ou banco de dados centralizado nos três arquivos recebidos.

O projeto deve ser tratado como aplicação local. Antes de disponibilizar em rede, implementar autenticação, autorização no servidor, persistência compartilhada, backup e auditoria centralizada.

## Estrutura

- `index.html`: interface, modais, dashboards e carregamento das bibliotecas.
- `style.css`: identidade visual e responsividade.
- `script.js`: estado, cache, registros, indicadores, gráficos, importação/exportação e interações.

Consulte [PROJECT_CONTEXT.md](PROJECT_CONTEXT.md) e [CHANGELOG.md](CHANGELOG.md).
