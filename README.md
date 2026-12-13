# Material Flow & Hub Management

[Português (Brasil)](README.pt-BR.md) · [Automated checks](https://github.com/pedrodenadai29/material-flow-management/actions) · [Visual portfolio](https://github.com/pedrodenadai29/pedrodenadai29/blob/main/docs/portfolio-previews.md)

## Overview

Local web application for internal material flow monitoring, discrepancy reporting and operational hub management.

## Features

- Daily dashboard and cumulative management view.
- Material flow by sector and routing operation; discrepancy registration, adjustment and lookup.
- Audit records, XLSX import, report/history export, KPIs, charts and filters.

## Visual demonstration

![Hub dashboard — empty demonstration](https://raw.githubusercontent.com/pedrodenadai29/pedrodenadai29/f6f7206f326c75eed7453d5fefc416accbfad204/docs/previews/gestao-de-hub.jpg)

Reviewed dashboard with no production records.

## Technology stack

HTML, CSS, JavaScript, Chart.js and Highcharts; CDN resources; browser localStorage.

## Installation and usage

Use a modern browser and internet access for external assets. With Python 3 installed, run:

```bash
python -m http.server 8000
```

Open `http://localhost:8000`.

## Data, security and limitations

Local browser storage is limited to its origin and profile. There is no identified backend or shared database in this version. Do not use this demonstration as a multi-user operational system without server-side authorization, shared persistence, centralized audit and backup.

## Project documentation

[Project context](PROJECT_CONTEXT.md) · [Changelog](CHANGELOG.md) · [Security](SECURITY.md)

The original Portuguese documentation is preserved in [README.pt-BR.md](README.pt-BR.md), including additional configuration details and limitations.
