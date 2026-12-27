# Kept Enquiries, a WordPress plugin

A contact form block that saves the message before it sends the email, and tries again when the email fails. [Try it in your browser](https://jvictormaynard.github.io/demos/wp-enquiries/).

It's a sample. The pottery and its customers are invented, and the plugin isn't in the WordPress directory.

| Where | What |
|---|---|
| `kept-enquiries/kept-enquiries.php` | The table, the block, saving, emailing and the retry every five minutes |
| `kept-enquiries/admin.php` | The Enquiries screen, settings and the CSV |
| `kept-enquiries/privacy.php` | Hooks for WordPress's export and erase tools |
| `kept-enquiries/editor.js` | The block in the editor, without a build step |
| `blueprint.json`, `demo-mail.php.txt` | The browser demo, with an email server you can switch off |

## Test it

You need Docker and Node 22.

    ./up.sh
    node --test test/kept.test.mjs

That starts WordPress 7.1 with PHP 8.3 and MariaDB on port 5698, and runs 14 tests against it with a stand-in for the mail server. `docker compose down -v` removes everything.

## Worth knowing

- WordPress runs scheduled work when someone visits the site. On a quiet site, call `wp-cron.php` from a real cron job, or a retry waits for the next visit.
- "Sent" means the site handed the email over. It can still land in spam.
- After six failed tries the site stops trying by itself. The message stays in the list with its button.
- `kept-enquiries.zip` is the folder `kept-enquiries`, ready for Plugins, Add New, Upload.
