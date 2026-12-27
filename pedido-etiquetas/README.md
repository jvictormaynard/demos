# Pedido de etiquetas

Orçamento, estoque, produção e expedição de uma fábrica de etiquetas em uma tela. [Abrir](https://jvictormaynard.github.io/demos/pedido-etiquetas/).

- O preço sai da tabela por quantidade
- Aprovar reserva o material. Se faltar, o pedido para, nada fica reservado e a compra aparece com a quantidade certa
- Quando o material chega, o pedido mais antigo é liberado primeiro
- Peça com defeito não segue: o pedido volta para a impressão só com o que falta
- Cada pedido guarda o próprio histórico

As regras estão em [pedidos.mjs](pedidos.mjs), separadas da tela.

```
node --test     # 11 testes, sem instalar nada
```

Precisa do Node 22. Empresa, clientes, preços e consumos são inventados, e nada é salvo. Feito com Claude Code.
