import type { Consulta, Crianca, Familia } from "./regras.ts";
// Tudo inventado: nomes, telefones, dentes e valores.
export const HOJE = "2027-01-06";
export const familias: Familia[] = [
  { id: "f1", responsaveis: [{ nome: "Marta Falcão", telefone: "910 000 001" }, { nome: "Rui Falcão", telefone: "910 000 002" }] },
  { id: "f2", responsaveis: [{ nome: "Inês Valadas", telefone: "910 000 003" }] },
  { id: "f3", responsaveis: [{ nome: "Tiago Morgado", telefone: "910 000 004" }, { nome: "Sara Morgado", telefone: "910 000 005" }] },
  { id: "f4", responsaveis: [{ nome: "Helena Brito", telefone: "910 000 006" }] },
  { id: "f5", responsaveis: [{ nome: "Paulo Seabra", telefone: "910 000 007" }] },
  { id: "f6", responsaveis: [{ nome: "Joana Quintela", telefone: "910 000 008" }] },
  { id: "f7", responsaveis: [{ nome: "André Lousada", telefone: "910 000 009" }] },
  { id: "f8", responsaveis: [{ nome: "Cátia Rebelo", telefone: "910 000 010" }], contactoEm: "2027-01-04" },
];
export const criancas: Crianca[] = [
  { id: "c1", nome: "Leonor Falcão", nascimento: "2020-03-14", familia: "f1", risco: "alto", ultima: "2026-12-09", alergias: "Nenhuma conhecida", alergiasEm: "2026-12-09", peso: { kg: 21, em: "2026-12-09" },
    plano: [{ dente: 85, tratamento: "Restauração", anestesia: true, feito: "2026-12-09" }, { dente: 75, tratamento: "Restauração", anestesia: true }, { dente: 74, tratamento: "Restauração", anestesia: true }],
    planoEm: "2026-11-25", consentimento: { por: "Marta Falcão", em: "2026-11-25" }, orcamento: { valor: 165, aprovado: "2026-11-26" } },
  { id: "c2", nome: "Duarte Falcão", nascimento: "2017-08-02", familia: "f1", risco: "normal", ultima: "2026-05-20", alergias: "Nenhuma conhecida", alergiasEm: "2026-05-20", plano: [] },
  { id: "c3", nome: "Benedita Valadas", nascimento: "2021-10-30", familia: "f2", risco: "alto", ultima: "2026-12-16", alergias: "Penicilina", alergiasEm: "2026-06-11", peso: { kg: 17, em: "2026-08-19" },
    plano: [{ dente: 84, tratamento: "Pulpotomia", anestesia: true }, { dente: 84, tratamento: "Coroa", anestesia: true }, { dente: 54, tratamento: "Restauração", anestesia: true }],
    planoEm: "2026-12-16", consentimento: { por: "Inês Valadas", em: "2026-11-30" }, orcamento: { valor: 310 } },
  { id: "c4", nome: "Afonso Morgado", nascimento: "2019-06-21", familia: "f3", risco: "normal", ultima: "2026-07-01", alergias: "Látex", alergiasEm: "2026-07-01", plano: [] },
  { id: "c5", nome: "Clara Morgado", nascimento: "2018-01-08", familia: "f3", risco: "normal", ultima: "2026-11-18", alergias: "Nenhuma conhecida", alergiasEm: "2026-11-18",
    plano: [{ dente: 16, tratamento: "Selante" }, { dente: 26, tratamento: "Selante" }, { dente: 36, tratamento: "Selante" }, { dente: 46, tratamento: "Selante" }],
    planoEm: "2026-11-18", consentimento: { por: "Avó Lurdes", em: "2026-11-18" }, orcamento: { valor: 120, aprovado: "2026-11-18" } },
  { id: "c6", nome: "Simão Brito", nascimento: "2022-04-17", familia: "f4", risco: "normal", ultima: "2026-12-02", alergias: "Nenhuma conhecida", alergiasEm: "2026-12-02", plano: [] },
  { id: "c7", nome: "Matilde Seabra", nascimento: "2019-02-27", familia: "f5", risco: "alto", ultima: "2026-09-10", alergias: "Nenhuma conhecida", alergiasEm: "2026-09-10",
    plano: [{ dente: 55, tratamento: "Restauração", anestesia: true, feito: "2026-09-10" }, { dente: 64, tratamento: "Restauração", anestesia: true }, { dente: 65, tratamento: "Restauração", anestesia: true }], planoEm: "2026-08-27", consentimento: { por: "Paulo Seabra", em: "2026-08-27" } },
  { id: "c8", nome: "Vicente Quintela", nascimento: "2016-12-05", familia: "f6", risco: "alto", ultima: "2026-08-31", alergias: "Nenhuma conhecida", alergiasEm: "2026-08-31", plano: [] },
  { id: "c9", nome: "Rosa Quintela", nascimento: "2020-09-19", familia: "f6", risco: "normal", ultima: "2026-06-15", alergias: "Nenhuma conhecida", alergiasEm: "2026-06-15", plano: [] },
  { id: "c10", nome: "Gaspar Lousada", nascimento: "2021-05-11", familia: "f7", risco: "normal", ultima: "2026-06-03", alergias: "Ovo", alergiasEm: "2026-06-03", plano: [] },
  { id: "c11", nome: "Alice Rebelo", nascimento: "2018-07-23", familia: "f8", risco: "alto", ultima: "2026-07-14", alergias: "Nenhuma conhecida", alergiasEm: "2026-07-14", plano: [{ dente: 46, tratamento: "Restauração" }], planoEm: "2026-07-14" },
];
export const consultas: Consulta[] = [
  { id: "m1", crianca: "c1", dia: HOJE, hora: "09:30", sala: "Sala 1", com: "Dra. Teresa Noronha", motivo: "Restaurações", passos: [1, 2], estado: "marcada" },
  { id: "m2", crianca: "c6", dia: HOJE, hora: "10:00", sala: "Sala 3", com: "Terapeuta Nuno Vilar", motivo: "Terapia da fala", passos: [], estado: "marcada" },
  { id: "m3", crianca: "c3", dia: HOJE, hora: "10:30", sala: "Sala 1", com: "Dra. Teresa Noronha", motivo: "Pulpotomia e coroa", passos: [0, 1], estado: "marcada" },
  { id: "m4", crianca: "c5", dia: HOJE, hora: "11:15", sala: "Sala 2", com: "Dr. Miguel Sarmento", motivo: "Selantes", passos: [0, 1, 2, 3], estado: "marcada" },
  { id: "m5", crianca: "c4", dia: HOJE, hora: "11:45", sala: "Sala 2", com: "Dr. Miguel Sarmento", motivo: "Controlo", passos: [], estado: "marcada" },
  { id: "x1", crianca: "c7", dia: "2026-10-08", hora: "15:00", sala: "Sala 1", com: "Dra. Teresa Noronha", motivo: "Restauração", passos: [1], estado: "faltou" },
];
