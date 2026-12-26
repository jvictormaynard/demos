-- Invented companies and people.
insert into companies values (1, 'Harbour Lane Bakery'), (2, 'Kite & Oak Vets');
insert into people values (1, 'Ines (studio)', null), (2, 'Marta', 1), (3, 'Colm', 1), (4, 'Dr. Osei', 2);
insert into jobs (company_id, title) values (1, 'Window sign'), (1, 'Christmas hours card'), (2, 'Reminder text message');
insert into drafts (job_id, version, body) values
  (1, 1, E'Bread from 6.\nCoffee from 6.05.'),
  (1, 2, E'Bread from six.\nCoffee five minutes later.'),
  (2, 1, E'We close at noon on the 24th\nand open again on the 28th.\nOrders by the 21st, please.'),
  (3, 1, E'Hi {owner}, {pet} is due a check-up in {month}. Reply YES and we will call you to book.');
insert into answers (draft_id, person_id, approved, note) values (1, 2, false, 'Can we spell the time out? It looks like a bus timetable.');
