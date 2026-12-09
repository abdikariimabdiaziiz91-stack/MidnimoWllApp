# MidnimoWllApp Security Specification

## 1. Data Invariants
1. **PII Isolation**: User email and phone number reside strictly inside `/users/{userId}/private/info` and are readable only by `isOwner(userId)` or `isSuperAdmin()`.
2. **No Self-Promoted Admin**: `isSuperAdmin()` requires `request.auth.token.email == 'abdikariimabdiaziiz91@gmail.com' && request.auth.token.email_verified == true`. Ordinary users can never assign themselves admin privileges or alter `accountStatus`.
3. **Username Uniqueness**: `/usernames/{username}` binds a lowercase handle to a single `uid` and cannot be hijacked by another user.
4. **Private Conversation Membership**: Only the 2 members listed in `/conversations/{conversationId}.memberUids` can read or send messages inside `/conversations/{conversationId}/messages/{messageId}`, and Super Admin has NO blanket read access to private conversations.
5. **Group & Channel Role Enforcement**: Group messages require active `/groups/{groupId}/members/{uid}` membership; channel posts require `/channels/{channelId}/admins/{uid}` role; meeting host actions require `meeting.hostUid == request.auth.uid`.
6. **Temporal & Identity Integrity**: Server timestamps (`request.time`) are enforced on `createdAt` and `updatedAt`, and author/sender UIDs must equal `request.auth.uid`.

## 2. Adversarial Payloads ("Dirty Dozen")
1. Spoofed Super Admin write with unverified email matching owner email (`email_verified: false`) -> `PERMISSION_DENIED`.
2. Non-owner reading `/users/{otherUid}/private/info` -> `PERMISSION_DENIED`.
3. User setting `accountStatus: "suspended"` or adding ghost field `isAdmin: true` on `/users/{uid}` -> `PERMISSION_DENIED`.
4. Overwriting another user's `/usernames/{handle}` document -> `PERMISSION_DENIED`.
5. Creating a friend request with `fromUid == toUid` (self-request) or `fromUid != request.auth.uid` -> `PERMISSION_DENIED`.
6. Non-member reading or writing `/conversations/{cid}/messages/{mid}` -> `PERMISSION_DENIED`.
7. Super Admin attempting to list/get private `/conversations/{cid}/messages/{mid}` without being a member -> `PERMISSION_DENIED`.
8. Oversized ID (> 128 chars) or oversized text (> 4000 chars) on message create -> `PERMISSION_DENIED`.
9. Group non-member posting to `/groups/{gid}/messages/{mid}` -> `PERMISSION_DENIED`.
10. Regular channel follower attempting to publish a post to `/channels/{cid}/posts/{pid}` -> `PERMISSION_DENIED`.
11. Ordinary user updating `/platformSettings/{id}` or writing `/auditLogs/{id}` -> `PERMISSION_DENIED`.
12. Deleting or tampering with another user's sent private message -> `PERMISSION_DENIED`.
