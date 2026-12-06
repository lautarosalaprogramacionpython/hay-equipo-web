drop policy posts_insert_self on public.posts;
create policy posts_insert_self on public.posts for insert to authenticated
with check (author_id = (select auth.uid()));
