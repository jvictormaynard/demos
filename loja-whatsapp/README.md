# Loja no WhatsApp

A WhatsApp assistant for a shop that runs on PrestaShop. It answers in European Portuguese with the price and stock the shop has at that moment, looks up an order, and passes the talk to a person when it should.

[See five recorded conversations](https://jvictormaynard.github.io/demos/loja-whatsapp/). The shop, products and customers are invented.

## How it works

1. WhatsApp delivers a message. The signature is checked and the message is saved before anything else happens.
2. The model can do four things: search products, look up an order, answer, or call a person. It has no other way to reach the shop.
3. Code reads the answer before it goes out. A price that neither the shop nor the customer gave stops it. After two failed tries a person gets the talk.

An order needs its reference and its e-mail, both typed by the customer. If they don't belong together the answer is the same as for an order that doesn't exist.

The key PrestaShop gives the assistant can only read. `shop/seed.php` shows which six resources it needs.

PrestaShop's plain `price` field has no tax and no discount. `src/shop.ts` asks for the price the customer pays, and the price before the discount.

## Try it

```
npm ci
npm test            # conversation and WhatsApp, no network
./up.sh             # a real PrestaShop in Docker, takes a few minutes
npm run test:shop   # against that shop
```

To run it, set `SHOP_URL`, `SHOP_KEY`, `SHOP_NAME`, `SHOP_INFO` (a text file with address, hours and delivery), `ANTHROPIC_API_KEY`, `WHATSAPP_TOKEN`, `WHATSAPP_NUMBER_ID`, `WHATSAPP_APP_SECRET`, `WHATSAPP_VERIFY_TOKEN` and `STAFF_TOKEN`, then `npm start`. Node 22.18 or later.

`GET /pessoas` with the staff token lists who is waiting for a person. `DELETE /pessoas/NUMBER` gives the talk back to the assistant.

## What it doesn't do

- It hasn't been connected to a live WhatsApp number. The tests use WhatsApp's message format.
- Only prices are checked by code. The rules tell the model not to promise dates, discounts or refunds, but nothing blocks a sentence like that.
- If the server stops between sending an answer and noting it down, the customer gets that answer twice.
- Search reads the whole catalogue every five minutes. That suits a few thousand products.
- Products with sizes or colours show the total stock.
