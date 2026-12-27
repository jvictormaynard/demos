# Trade quote

A commercial furniture maker's trade site. Buyers choose size, finish and quantity, and build one quote for a whole venue.

https://jvictormaynard.github.io/demos/trade-quote/

- Prices are sent only to an approved trade account. A visitor's answer has no price field at all.
- The same piece added twice joins one row, so the quantity discount isn't missed.
- The slowest line sets the lead time. A finish that is ordered in adds three weeks.
- Sizes, finishes and quantities the factory doesn't sell are refused with the reason.
- The drawing uses the real size, next to a person of 1.7 m.

Invented company and prices. There is no login, server or ERP behind the sample. `node --test` runs eight tests.
