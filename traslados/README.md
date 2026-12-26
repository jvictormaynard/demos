# Quem espera resposta

Oito conversas de WhatsApp de uma empresa de transfer. O sistema lê cada uma, diz quem precisa de resposta hoje e por quê, e deixa a mensagem pronta para uma pessoa revisar. [Abrir](https://jvictormaynard.github.io/demos/traslados/).

- O voo pousa tarde demais para a última lancha: avisa antes de vender
- O orçamento parou há mais de 48 horas: retoma, no idioma do cliente
- Falta o número do voo ou de pessoas: pergunta só isso
- O cliente aceitou: passa na frente e pede o link de pagamento
- O motorista não apareceu: não responde sozinho, chama uma pessoa
- A pessoa desistiu: ninguém escreve de novo

## Como funciona

[ler.mjs](ler.mjs) manda cada conversa para um modelo, que devolve só os dados: idioma, trajeto, dia, pessoas, voo e em que pé está. [regras.mjs](regras.mjs) decide o resto com contas e textos fixos, sem modelo. As leituras ficam em [leitura.json](leitura.json), então a página abre sem chave.

Com o Claude Haiku 5.5, a primeira rodada acertou os 64 campos conferidos à mão e a segunda acertou 63: o modelo deduziu que a viagem da Helena era hoje, embora a conversa não diga a data. Isso não mudou o que o sistema decide. A página usa a primeira rodada. São conversas inventadas e curtas; conversa de verdade vai errar mais, e por isso alguém lê antes de mandar.

```
node --test     # oito testes, sem instalar nada
node ler.mjs    # refaz a leitura; precisa do comando claude com login
```

Precisa do Node 22. Horários e preços são inventados. A página não está ligada ao WhatsApp. Feito com Claude Code.
