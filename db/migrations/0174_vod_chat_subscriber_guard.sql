-- 0174: replay chat functions accept subscriber-only replays (auth_no 107) again.
--
-- 0156 opened the chat pipeline to 101 + 107. 0162/0163 rewrote vod_chat_commit_job and vod_chat_profile from an
-- older body and silently brought back "auth_no=101". The queue picker (vod_chat_pick_jobs) kept offering 107 rows,
-- so every 107 replay was collected, refused at commit, never got a later next_retry_at and returned to the head of
-- the queue on every 5-minute run. From 2026-11-13 five such rows held the four slots: gap retries never ran
-- (45 overdue on 2026-11-30), new replays shared their time budget with rows that could not be saved, and
-- subscriber-only replays had no reaction band.
--
-- Bodies below are the live definitions (pg_get_functiondef, 2026-11-30) with only that predicate changed.
-- Idempotent. Roll back: re-apply 0163 (commit) and the vod_chat_profile body of 0162.

-- vod_chat_commit_job(bigint,integer,jsonb,jsonb)
CREATE OR REPLACE FUNCTION public.vod_chat_commit_job(p_title_no bigint, p_revision integer, p_job jsonb, p_snapshot jsonb DEFAULT NULL::jsonb)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare current_revision integer;
begin
  if not exists(select 1 from public.vod_archive where title_no=p_title_no and auth_no in (101,107)) then return false; end if;
  insert into public.vod_chat_job(title_no) values(p_title_no) on conflict do nothing;
  select revision into current_revision from public.vod_chat_job where title_no=p_title_no for update;
  if current_revision <> p_revision then return false; end if;
  if p_snapshot is not null then
    -- Replace derived aggregates only for this VOD, atomically with its checkpoint.
    -- cnt=1 rows are never read (lowest reader threshold is 2) — keep them out of the table (0130).
    delete from public.vod_chat_terms where title_no=p_title_no;
    insert into public.vod_chat_terms(title_no,term,cnt,peak_bin,peak_cnt,bins)
      select p_title_no,x.term,x.cnt,x.peak_bin,x.peak_cnt,x.bins
      from jsonb_to_recordset(p_snapshot->'terms') as x(term text,cnt integer,peak_bin integer,peak_cnt integer,bins integer)
      where x.cnt >= 2;
    -- 30초 구간은 방송 1개 = 1행 묶음(0162).
    insert into public.vod_chat_bin_pack(title_no,bins,msgs,speakers,laugh,term_bin,term_text,n_bins,sum_msgs,sum_laugh,updated_at)
      with x as (
        select r.bin, r.msgs, r.speakers, r.laugh, coalesce(r.terms,'{}'::text[]) as terms
        from jsonb_to_recordset(p_snapshot->'bins') as r(bin integer,msgs integer,speakers integer,laugh integer,terms text[])
      )
      select p_title_no,
        coalesce((select array_agg(x.bin::smallint order by x.bin) from x),'{}'),
        coalesce((select array_agg(x.msgs order by x.bin) from x),'{}'),
        coalesce((select array_agg(x.speakers order by x.bin) from x),'{}'),
        coalesce((select array_agg(x.laugh order by x.bin) from x),'{}'),
        coalesce((select array_agg(x.bin::smallint order by x.bin, w.ord) from x cross join lateral unnest(x.terms) with ordinality as w(term,ord)),'{}'),
        coalesce((select array_agg(w.term order by x.bin, w.ord) from x cross join lateral unnest(x.terms) with ordinality as w(term,ord)),'{}'),
        (select count(*)::integer from x),
        (select coalesce(sum(x.msgs),0)::integer from x),
        (select coalesce(sum(x.laugh),0)::integer from x),
        now()
      on conflict (title_no) do update set bins=excluded.bins, msgs=excluded.msgs, speakers=excluded.speakers,
        laugh=excluded.laugh, term_bin=excluded.term_bin, term_text=excluded.term_text, n_bins=excluded.n_bins,
        sum_msgs=excluded.sum_msgs, sum_laugh=excluded.sum_laugh, updated_at=excluded.updated_at;
    delete from public.vod_chat_people where title_no=p_title_no;
    insert into public.vod_chat_people(title_no,name,greetings,mentions)
      select p_title_no,x.name,x.greetings,x.mentions
      from jsonb_to_recordset(p_snapshot->'people') as x(name text,greetings integer,mentions integer);
  end if;
  update public.vod_chat_job set revision=revision+1,
    state=nullif(p_job->'state','null'::jsonb), complete=(p_job->>'complete')::boolean,
    next_retry_at=(p_job->>'nextRetryAt')::timestamptz, updated_at=now()
    where title_no=p_title_no;
  insert into public.vod_chat_sync(title_no,chunks,messages,complete,synced_at)
    values(p_title_no,(p_job->>'chunks')::integer,(p_job->>'messages')::integer,(p_job->>'complete')::boolean,now())
    on conflict(title_no) do update set chunks=excluded.chunks,messages=excluded.messages,
      complete=excluded.complete,synced_at=excluded.synced_at;
  return true;
end;
$function$;

-- vod_chat_profile(bigint)
CREATE OR REPLACE FUNCTION public.vod_chat_profile(p_title_no bigint)
 RETURNS json
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  with p as (
    select * from public.vod_chat_bin_pack
    where title_no = p_title_no and exists(select 1 from public.vod_archive v where v.title_no=p_title_no and v.auth_no in (101,107))
  ),
  tb as (
    select w.bin::integer as bin, array_agg(w.term order by w.ord) as terms
    from p cross join lateral unnest(p.term_bin, p.term_text) with ordinality as w(bin,term,ord)
    group by w.bin
  ),
  b as (
    select u.bin::integer as bin, u.msgs, u.speakers, u.laugh, coalesce(tb.terms,'{}'::text[]) as terms
    from p cross join lateral unnest(p.bins, p.msgs, p.speakers, p.laugh) as u(bin,msgs,speakers,laugh)
    left join tb on tb.bin = u.bin
  ),
  mx as (
    select greatest(1, max(msgs)) as m, greatest(1, max(speakers)) as s, greatest(1, max(laugh)) as l from b
  ),
  mine as (
    select case when sum(msgs) > 0 then sum(laugh)::numeric / sum(msgs) else 0 end as lpm, count(*) as n from b
  ),
  others as (
    select k.title_no, k.sum_laugh::numeric / greatest(1, k.sum_msgs) as lpm
    from public.vod_chat_bin_pack k
    where exists(select 1 from public.vod_archive v where v.title_no=k.title_no and v.auth_no in (101,107))
      and k.n_bins >= 20 and k.sum_msgs >= 200
  ),
  tier as (
    -- 비교 대상 방송이 8개는 있어야 '상위 25%'가 뜻을 가진다(백필 초기엔 등급 없음).
    select case
      when (select n from mine) >= 20 and (select count(*) from others) >= 8
       and (select lpm from mine) >= coalesce((select percentile_cont(0.75) within group (order by lpm) from others), 1e9) then 'high'
      else null end as t
  )
  select json_build_object(
    'binSec', 30,
    'laughTier', (select t from tier),
    'bins', coalesce((
      select json_agg(json_build_object(
        'i', b.bin,
        'h', round(b.msgs::numeric / mx.m, 2),
        'd', round(b.speakers::numeric / mx.s, 2),
        'l', round(b.laugh::numeric / mx.l, 2),
        't', b.terms
      ) order by b.bin)
      from b, mx
    ), '[]'::json)
  );
$function$;

notify pgrst, 'reload schema';
