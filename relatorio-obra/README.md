# Relatório de obra

[Abrir o exemplo](https://jvictormaynard.github.io/demos/relatorio-obra/)

Seis mensagens de uma obra inventada viram o relatório da semana, com um arquivo Word no fim. Cada número aponta para a frase de onde saiu.

- `extrair.mjs`: um modelo lê cada mensagem uma vez. A resposta fica em `leitura.json`.
- `regras.js`: decide o que entra na medição e o que espera uma pessoa. Não usa IA.
- `regras.test.js`: nove testes. `npm test` (Node 22, sem instalar nada).

O que as regras seguram:

- Trecho que não está na mensagem, ou número que não está no trecho.
- Serviço sem ficha de verificação aprovada, ou refeito depois de uma ficha reprovada.
- "Metros" num item que o contrato mede em m².
- Quantidade acima do saldo do contrato.
- Concreto sem slump ou sem corpos de prova.
- Dia sem mensagem: vira pergunta, não vira dia parado.

Falta para uso real: receber as mensagens e fotos do celular, ligar com a planilha de medição da empresa e definir as regras com a engenharia.

Exemplo feito com ajuda do Claude Code.
