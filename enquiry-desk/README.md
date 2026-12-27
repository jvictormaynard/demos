# Enquiry desk, in n8n

Three n8n workflows for a small company that gets enquiries through a form. A model reads each message, code checks what it says, and a person presses send. [See the desk](https://jvictormaynard.github.io/demos/enquiry-desk/).

The company, the people and the messages are invented. It hasn't been used on real enquiries.

| File in `workflows/` | What it does |
|---|---|
| `1-intake.json` | Saves the message once, tells the customer it arrived, asks the model, checks the answer, puts it on the desk |
| `2-send.json` | Sends a reply when a person presses the button, and only the first time |
| `3-left-behind.json` | Every minute, hands over anything a stopped run left without a decision |

"Send" writes to an `outbox` table. In a real setup an e-mail or WhatsApp node goes there.

## Try it

You need Docker and Node 22.

    ./up.sh
    node --test test/desk.test.mjs

That starts n8n 3.5.6 and Postgres 16, imports the workflows and runs 18 tests against them, with a stand-in for the model. `docker compose down -v` removes everything.

To use the workflows in your own n8n, run `schema.sql` in your Postgres, import the three files and pick your credentials: the database, a header called `x-api-key` with your Anthropic key, and a header with a secret for your staff.

The code nodes are in `code/`, so they can be read and compared like any other code. `node build.mjs` puts them into the workflow files.

## What the tests cover

- The same delivery ten times at once makes one enquiry and one call to the model.
- Ten people pressing send at once send one reply.
- The customer hears back before the model has answered.
- The model fails twice, stays down, or answers with something that isn't JSON.
- It quotes words that aren't in the message, invents a postcode, or drafts a price, a day or a phone number.
- A message about gas goes to a phone call without asking the model.
- Nobody sends without the staff key.
- A run that died halfway is picked up within a minute of its three-minute limit.

## With a real model

Expected routes were written before the runs. The runs used `claude-haiku-5-5`, through the Claude Code command line instead of the API.

| Messages | First version | Final version, twice |
|---|---|---|
| The twelve in `example/enquiries.json` | 11 | 12 and 10 |
| Eight written afterwards, in `example/new-enquiries.json` | | 6 and 7 |

The first run changed two things. A customer who wanted money back was treated as one more repair, so complaints now have their own kind and go to a person. And a draft in Polish told the customer to ring a gas emergency number that nobody had given the model, so a phone number that isn't in the message now throws the draft away.

What is still wrong: "no reply needed" sometimes catches a real person. Someone asking about a job for their son landed there both times. Those messages stay on the desk.

Prices, days and gas are recognised in English only. The Polish message was read and answered in Polish, and those rules would have missed a promise in it.
