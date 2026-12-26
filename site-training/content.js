// Invented site, people and course. The fall height is the OSHA construction rule (29 CFR 1926.501(b)(1)).
export const COURSES = [
  { id: "induction", name: "Site induction", months: 12 },
  { id: "height", name: "Work at height", months: 24 },
  { id: "hotwork", name: "Hot work", months: 12 },
];

export const PEOPLE = [
  { badge: "4417", name: "Rosa Delgado", trade: "Carpenter", needs: ["induction"] },
  { badge: "4102", name: "Marcus Hale", trade: "Scaffolder", needs: ["induction", "height"] },
  { badge: "4230", name: "Ana Whitlock", trade: "Welder", needs: ["induction", "hotwork"] },
  { badge: "4388", name: "Tomás Ibarra", trade: "Roofer", needs: ["induction", "height"] },
  { badge: "4391", name: "Dev Raman", trade: "Electrician", needs: ["induction"] },
];

const height = `<path class="s" d="M8 92H70V40H132"/><path class="s" d="M70 40V92H132" opacity=".25"/><circle class="f" cx="92" cy="9" r="6"/><path class="s" d="M92 16v12l-6 12M92 28l7 12M82 22l10-3 9 4"/><path class="t" d="M54 42V90M50 47l4-6 4 6M50 85l4 6 4-6"/><text x="12" y="71">6 ft</text>`;
const rail = `<path class="s" d="M4 84H136M12 84V30M44 84V30M96 84V30M128 84V30M12 32H44M12 54H44M96 32H128M96 54H128"/><path class="x" d="M58 36l24 26M82 36 58 62"/>`;
const meet = `<circle class="f" cx="58" cy="38" r="6"/><circle class="f" cx="82" cy="38" r="6"/><circle class="f" cx="70" cy="32" r="7"/><path class="f" d="M48 66c0-24 20-20 22-22 2 2 22-2 22 22z"/><path class="s" d="M8 12l20 13M132 12l-20 13M8 88l20-13M132 88l-20-13"/><path class="s" d="M19 26l9-1-3-9M121 26l-9-1 3-9M19 74l9 1-3 9M121 74l-9 1 3 9"/>`;
const hurt = `<circle class="f" cx="22" cy="70" r="8"/><path class="s" d="M33 74h44l18 10M50 74l10-12"/><path class="f" d="M100 14h12v12h12v12h-12v12h-12V38H88V26h12z"/><path class="s" d="M6 88H134"/>`;

export const LESSONS = [
  { art: rail,
    en: ["Missing guardrail", "Stop. Keep people away from the gap and tell your supervisor. Nobody works beside it until it's fixed."],
    es: ["Falta una baranda", "Pare. Aleje a la gente del hueco y avise a su supervisor. Nadie trabaja al lado hasta que esté reparada."] },
  { art: height,
    en: ["Six feet or more", "At 6 feet above a lower level you need fall protection: a guardrail, a net or a harness that is tied off."],
    es: ["Seis pies o más", "A 6 pies sobre un nivel inferior necesita protección contra caídas: baranda, red o un arnés enganchado."] },
  { art: meet,
    en: ["One long horn", "Leave your tools. Walk to the assembly point by Gate 4 and check in, so nobody goes back to look for you."],
    es: ["Una bocina larga", "Deje las herramientas. Camine al punto de reunión de la Puerta 4 y repórtese, para que nadie vuelva a buscarle."] },
  { art: hurt,
    en: ["Someone is hurt", "Check that the area is safe for you first. Then call 911 and the site office, and stay with the person."],
    es: ["Hay un herido", "Primero mire si el lugar es seguro para usted. Luego llame al 911 y a la oficina, y quédese con la persona."] },
];

export const QUESTIONS = [
  { answer: 1, critical: true,
    en: { ask: "A guardrail is missing on level 3. What do you do first?", options: ["Finish the task and report it later", "Stop, keep people away and tell the supervisor", "Tie a rope across and carry on"] },
    es: { ask: "Falta una baranda en el nivel 3. ¿Qué hace primero?", options: ["Termino la tarea y aviso después", "Paro, alejo a la gente y aviso al supervisor", "Pongo una cuerda y sigo"] } },
  { answer: 0, critical: true,
    en: { ask: "From what height do you need fall protection?", options: ["6 feet", "10 feet", "15 feet"] },
    es: { ask: "¿Desde qué altura necesita protección contra caídas?", options: ["6 pies", "10 pies", "15 pies"] } },
  { answer: 2,
    en: { ask: "You hear one long horn. Where do you go?", options: ["To my truck", "To the site office", "To the assembly point by Gate 4"] },
    es: { ask: "Suena una bocina larga. ¿A dónde va?", options: ["A mi camioneta", "A la oficina", "Al punto de reunión de la Puerta 4"] } },
  { answer: 1,
    en: { ask: "Someone falls near you. What comes first?", options: ["Lift them up", "Check the area is safe for me", "Take a photo for the report"] },
    es: { ask: "Alguien se cae cerca de usted. ¿Qué es lo primero?", options: ["Levantarlo", "Mirar si el lugar es seguro para mí", "Tomar una foto para el informe"] } },
];

export const WORDS = {
  en: { read: "Next", quiz: "Start the questions", of: "of", check: "Next question", last: "See my result", pass: "You passed", fail: "Not this time", score: (r, o) => `${r} of ${o} right.`,
        again: "Read it again", why: "One of the ones you missed can cost a life, so it has to be right.", low: "You need at least 3 of 4.",
        sign: (n) => `I'm ${n} and I answered these myself`, saved: "Saved on this phone. It will go out when there's signal.", sent: "The gate has your record." },
  es: { read: "Siguiente", quiz: "Empezar las preguntas", of: "de", check: "Siguiente pregunta", last: "Ver mi resultado", pass: "Aprobado", fail: "Esta vez no", score: (r, o) => `${r} de ${o} correctas.`,
        again: "Leer otra vez", why: "Una de las que falló puede costar una vida, así que tiene que estar bien.", low: "Necesita al menos 3 de 4.",
        sign: (n) => `Soy ${n} y contesté yo`, saved: "Guardado en este teléfono. Saldrá cuando haya señal.", sent: "La puerta ya tiene su registro." },
};
