# Pagamento retido

[Abrir o exemplo](https://jvictormaynard.github.io/demos/pagamento-retido/)

O comprador paga, o dinheiro fica retido e só vai para o fornecedor quando o pagamento confere e os documentos valem. As empresas são inventadas e nenhum dinheiro se move.

- `regras.sql`: tabelas, regras e registro, em PL/pgSQL.
- `exemplo.sql`: os dois negócios da página.
- `test/`: oito testes. `npm ci` e `npm test` (Node 22).

O que as regras garantem:

- Aviso repetido do parceiro de pagamentos conta uma vez. O mesmo número com outro conteúdo vai para uma pessoa.
- A situação sai da hora em que cada coisa aconteceu, não da ordem de chegada. Um estorno continua valendo se o pagamento antigo chegar depois.
- Documento vencido, valor diferente do combinado ou falta de documento seguram o dinheiro.
- Dois pedidos ao mesmo tempo liberam uma vez só. Conferido em Postgres 16 com doze pedidos em paralelo.
- O registro guarda também as recusas e não aceita alteração nem exclusão.

Falta para um sistema real: conferir a assinatura dos avisos, usuários com permissões separadas e a ligação com um parceiro licenciado.

Exemplo feito com ajuda do Claude Code.
