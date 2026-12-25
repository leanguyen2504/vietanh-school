-- Hoàn tác 0028: tắt THPT, trả lại các hàm cũ. KHÔNG xóa cột, tổ, môn học hay chương trình đã tạo.
update public.school_levels set is_active = false where code in ('THPT', 'DH');
update public.exam_subjects set is_active = false where grade_from >= 10;
update public.exam_subjects set grade_to = 9 where grade_from < 10 and grade_to = 12;
create or replace function public.admission_public_options()
returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'grades', coalesce((select jsonb_agg(jsonb_build_object('id', g.id, 'name', g.name, 'level', sl.name) order by sl.sort_order, g.grade_number)
                        from public.grades g join public.school_levels sl on sl.id = g.level_id where sl.is_active), '[]'::jsonb),
    'programs', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'description', p.description, 'tuition_note', p.tuition_note) order by p.sort_order, p.name)
                          from public.admission_programs p where p.is_active), '[]'::jsonb)
  )
$$;
create or replace function app.exam_seed_year(p_year uuid) returns int
language plpgsql security definer set search_path = '' as $$
declare r record; v uuid; n int := 0;
begin
  insert into public.exam_year_plans(academic_year_id) values (p_year) on conflict do nothing;
  for r in select s.code, g.grade_number, s.strands -> case when g.grade_number <= 5 then 'TH' when g.grade_number <= 9 then 'THCS' else 'THPT' end st
           from public.exam_subjects s join (
             select distinct gr.grade_number from public.grades gr join public.school_levels l on l.id = gr.level_id where l.is_active) g
             on g.grade_number between s.grade_from and s.grade_to
           where s.is_active loop
    v := null;
    insert into public.exam_programs(academic_year_id, subject_code, grade_number) values (p_year, r.code, r.grade_number)
      on conflict (academic_year_id, subject_code, grade_number) do nothing returning id into v;
    if v is not null then
      n := n + 1;
      insert into public.exam_outcomes(program_id, title, position)
        select v, x.title, x.ord from jsonb_array_elements_text(coalesce(r.st, '[]'::jsonb)) with ordinality x(title, ord);
    end if;
  end loop;
  return n;
end $$;
create or replace function public.exam_init_year(p_year uuid, p_from uuid default null) returns int
language plpgsql security definer set search_path = '' as $$
declare r record; v uuid; n int := 0;
begin
  if not app.can_exam_manage() then raise exception 'Bạn không có quyền tạo chương trình năm học'; end if;
  if p_from is null then return app.exam_seed_year(p_year); end if;
  if p_from = p_year then raise exception 'Hãy chọn năm nguồn khác năm đích'; end if;
  insert into public.exam_year_plans(academic_year_id, legal_basis, requirements, kpi_mastery_pct, kpi_pass_rate, kpi_avg_pct)
    select p_year, legal_basis, requirements, kpi_mastery_pct, kpi_pass_rate, kpi_avg_pct from public.exam_year_plans where academic_year_id = p_from
    on conflict do nothing;
  for r in select * from public.exam_programs where academic_year_id = p_from loop
    v := null;
    insert into public.exam_programs(academic_year_id, subject_code, grade_number, requirements, kpi_mastery_pct, kpi_pass_rate, kpi_avg_pct)
      values (p_year, r.subject_code, r.grade_number, r.requirements, r.kpi_mastery_pct, r.kpi_pass_rate, r.kpi_avg_pct)
      on conflict (academic_year_id, subject_code, grade_number) do nothing returning id into v;
    if v is not null then
      n := n + 1;
      insert into public.exam_outcomes(program_id, title, detail, weight, position)
        select v, o.title, o.detail, o.weight, o.position from public.exam_outcomes o where o.program_id = r.id;
    end if;
  end loop;
  return n;
end $$;
drop function if exists app.exam_seed_year(uuid, boolean);
