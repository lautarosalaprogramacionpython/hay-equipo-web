create or replace function public.guard_social_media_owner()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner_id uuid;
begin
  if tg_table_name = 'posts' then
    v_owner_id := new.author_id;
  else
    v_owner_id := new.user_id;
  end if;

  if new.media_path is not null then
    if (storage.foldername(new.media_path))[1] <> v_owner_id::text then
      raise exception using errcode = '42501', message = 'MEDIA_OWNER_MISMATCH';
    end if;
    if not exists (
      select 1 from storage.objects
      where bucket_id = 'community-media' and name = new.media_path
    ) then
      raise exception using errcode = '23503', message = 'MEDIA_OBJECT_NOT_FOUND';
    end if;
  end if;
  return new;
end;
$$;
revoke execute on function public.guard_social_media_owner() from public, anon, authenticated;

create trigger posts_guard_media_owner before insert or update of media_path, author_id
on public.posts for each row execute function public.guard_social_media_owner();
create trigger stories_guard_media_owner before insert or update of media_path, user_id
on public.stories for each row execute function public.guard_social_media_owner();
