# Atendente de balcão

Um atendente de WhatsApp para uma distribuidora de ferramentas, em português e espanhol. [Abrir](https://jvictormaynard.github.io/demos/balcao/).

- Preço, estoque, prazo e garantia saem só do [catálogo](catalogo.json), e a resposta mostra de onde veio
- "3 furadeiras e 2 máscaras" vira pedido, com o total e quanto falta para o mínimo
- Desconto, defeito, falta de estoque e cidade fora da tabela vão para uma pessoa, com o motivo
- Depois que a pessoa assume, o atendente fica quieto
- O que ele não acha, ele diz que não achou

As regras estão em [balcao.mjs](balcao.mjs). Não há modelo de linguagem aqui: ele entende menos jeitos de falar do que um projeto real, em que o modelo lê a mensagem e estas regras decidem o que pode ser dito.

```
node --test     # 12 testes, sem instalar nada
```

Precisa do Node 22. Empresa, preços e prazos são inventados, e a página não está ligada ao WhatsApp. Feito com Claude Code.
