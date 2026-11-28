-- Vorrat: Dinge, die die Familie immer im Haus hat und die nicht auf die Einkaufsliste sollen
alter table public.families add column pantry text[] not null default array['salz','pfeffer','salz und pfeffer','wasser','öl','olivenöl','zucker','mehl'];
