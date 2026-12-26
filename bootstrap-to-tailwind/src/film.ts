export type Cue = { id: number; start: number; end: number; source: string; target: string; approved: boolean };

export const FILM = { title: "Low tide at Skerra", length: 42, from: "English", to: "Portuguese (Brazil)" };

/** Invented film. Four captions have a problem on purpose, so there is something to fix. */
export const CUES: Cue[] = [
  { id: 1, start: 1.2, end: 4.4, source: "Twice a day, the sea gives us the road back.", target: "Duas vezes por dia,\no mar nos devolve a estrada.", approved: true },
  { id: 2, start: 5.0, end: 8.1, source: "You learn the tide before you learn to read.", target: "Aqui se aprende a maré\nantes de aprender a ler.", approved: true },
  { id: 3, start: 8.6, end: 10.2, source: "My grandmother walked this in the dark, with no lamp.", target: "Minha avó fazia este caminho no escuro, sem levar lampião nenhum.", approved: false },
  { id: 4, start: 11.0, end: 14.6, source: "The oysters are ready when the shell stops growing.", target: "As ostras ficam prontas\nquando a concha para de crescer.", approved: false },
  { id: 5, start: 15.1, end: 18.9, source: "We turn every bag by hand. All nine hundred.", target: "Viramos cada saco à mão.\nTodos os novecentos.", approved: false },
  { id: 6, start: 18.4, end: 21.8, source: "If you hear the bell, you leave the bags and you walk.", target: "Se ouvir o sino,\nlargue os sacos e ande.", approved: false },
  { id: 7, start: 22.6, end: 25.4, source: "Not run. Walk.", target: "Sem correr. Andando.", approved: false },
  { id: 8, start: 26.2, end: 30.0, source: "The water comes from behind you first.", target: "", approved: false },
  { id: 9, start: 31.0, end: 35.2, source: "In forty years it has caught me once.", target: "Em quarenta anos,\nele me pegou uma vez.", approved: false },
  { id: 10, start: 36.0, end: 40.6, source: "I still say good morning to it, every single day.", target: "Eu ainda dou bom dia para ele, todos os santos dias.", approved: false },
];
