# Database migrations

Paste these into the Supabase SQL editor (Dashboard → SQL Editor) in filename
order, and track here what is applied. `test/db/policies.test.ts` runs all of them
against a Postgres inside the tests, so try a change there first.

## Apply order and status

| #   | File                                                | Status         | Notes                                         |
| --- | --------------------------------------------------- | -------------- | --------------------------------------------- |
| 1   | `20260827000001_enable_rls_and_policies.sql`        | ✅ **Applied** | RLS on all nine tables, owner-scoped policies |
| 2   | `20260827000002_add_missing_indexes.sql`            | ✅ **Applied** | Ten indexes + `pg_trgm`                       |
| 3   | `20260827000003_messages_identity_and_realtime.sql` | ✅ **Applied** | Room chat identity + Realtime publication     |
| 4   | `20260827000004_songs_not_null.sql`                 | ✅ **Applied** | Verified zero backfill needed                 |
| 5   | `20260827000005_subscription_status_paused.sql`     | ✅ **Applied** | Adds Stripe's `paused` status to the enum     |
| 6   | `20260827000006_playlist_songs_join_table.sql`      | ✅ **Applied** | Membership moved off the `song_ids` array     |
| 7   | `20260827000007_play_events.sql`                    | ✅ **Applied** | Listening history for "Recently played"       |
| 8   | `20260827000008_artists_and_follows.sql`            | ✅ **Applied** | Artists as entities + following               |
| 9   | `20261223000009_reset_policies.sql`                 | ✅ **Applied** | Replaces every policy with a known set        |
| 10  | `20261223000010_room_chat_members_only.sql`         | ✅ **Applied** | Run only after the matching code is live      |
| 11  | `20261223000011_advisor_fixes.sql`                  | ✅ **Applied** | Function lockdown and two indexes             |
| 12  | `20261223000012_song_details.sql`                   | ✅ **Applied** | Song details, credits, an artist per new song |
| 13  | `20261223000013_hidden_songs.sql`                   | ✅ **Applied** | Hides the 17 original commercial songs        |
| 14  | `20261224000014_sharing_uploads_accounts.sql`       | ✅ **Applied** | Run before the matching code is live          |
| 15  | `20261224000015_rate_limits_and_retention.sql`      | ⏳ Not yet     | Limits spam, deletes room chat after a day    |

## Known gotchas

**`CREATE INDEX CONCURRENTLY` does not work in the SQL editor.** The editor
wraps whatever you paste in a transaction, and `CONCURRENTLY` is illegal
inside one:

```
ERROR: 25001: CREATE INDEX CONCURRENTLY cannot run inside a transaction block
```

Migration 2 uses plain `CREATE INDEX` for this reason. At current table sizes
(17 songs) the build is single-digit milliseconds, so the lock is irrelevant.
If these tables ever get large, rebuild with `CONCURRENTLY` from `psql` or
`supabase db push`, sending statements one at a time.
