create index posts_author_created_idx on public.posts(author_id, created_at desc);
create index matches_creator_idx on public.matches(creator_id);
create index match_participants_player_idx on public.match_participants(player_id);
create index teams_owner_idx on public.teams(owner_id);
create index tournaments_organizer_idx on public.tournaments(organizer_id);
create index tournament_entries_requester_idx on public.tournament_entries(requested_by);
create index post_reactions_user_idx on public.post_reactions(user_id);
create index post_comments_user_idx on public.post_comments(user_id);
create index stories_user_idx on public.stories(user_id);
create index direct_conversations_participant_high_idx on public.direct_conversations(participant_high);
create index direct_messages_sender_idx on public.direct_messages(sender_id);
create index notifications_actor_idx on public.notifications(actor_id);

drop policy profiles_update_self on public.profiles;
create policy profiles_update_self on public.profiles for update to authenticated
using (id = (select auth.uid()))
with check (id = (select auth.uid()));

drop policy player_sports_manage_self on public.player_sports;
create policy player_sports_insert_self on public.player_sports for insert to authenticated
with check (player_id = (select auth.uid()));
create policy player_sports_update_self on public.player_sports for update to authenticated
using (player_id = (select auth.uid()))
with check (player_id = (select auth.uid()));
create policy player_sports_delete_self on public.player_sports for delete to authenticated
using (player_id = (select auth.uid()));

drop policy posts_update_delete_self on public.posts;
create policy posts_update_self on public.posts for update to authenticated
using (author_id = (select auth.uid()))
with check (author_id = (select auth.uid()));
create policy posts_delete_self on public.posts for delete to authenticated
using (author_id = (select auth.uid()));
