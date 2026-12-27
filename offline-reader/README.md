# Offline reader

A learner asks a question about one chapter. The page lights up the sentence that answers it, or says the chapter doesn't cover it.

https://jvictormaynard.github.io/demos/offline-reader/

- Runs on the device. A service worker keeps the page, so it opens with no connection after the first visit.
- Finds the sentence with plain rules: word weights, a short list of other words for the same thing, and close spellings ("evapration").
- No language model writes the answer. It is always a sentence from the chapter.
- 36 test questions run in the page, 34 right. The other two get no answer; none gets a wrong one. Several were added while the rules were being adjusted, so a new chapter needs its own questions.
- The chapter was written for this sample and hasn't been checked by a teacher.

`node --test` runs seven tests.
