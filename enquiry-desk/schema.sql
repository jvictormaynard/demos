create table enquiries (
  id bigint generated always as identity primary key,
  key text not null unique,            -- same delivery twice = one row
  name text not null, contact text not null, message text not null,
  route text, reason text, facts jsonb, draft text,
  status text not null default 'received' check (status in ('received', 'waiting', 'sent')),
  received_at timestamptz not null default now(),
  sent_at timestamptz, sent_by text
);
create table outbox (
  enquiry_id bigint primary key references enquiries, -- one reply per enquiry, whatever happens
  contact text not null, body text not null, at timestamptz not null default now()
);
