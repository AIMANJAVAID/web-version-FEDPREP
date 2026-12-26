# FEDPREP AI — Firestore Security Specification

## 1. Data Invariants

1. **Strict Ownership Isolation**: Every document in `/users/{userId}` and its subcollections (`tutorSessions`, `messages`, `quizAttempts`, `flashcardDecks`, `cards`, `notes`, `studyTasks`, `gradedSubmissions`) can only be read, listed, created, updated, or deleted by the verified Google account whose `request.auth.uid == userId` and `resource.data.ownerId == request.auth.uid`.
2. **PII Isolation**: User email addresses exist only on `/users/{userId}`. Collection-level listing of `/users` is explicitly denied.
3. **Parent Integrity (Master Gate)**: Nested records (`messages` under `tutorSessions`, `cards` under `flashcardDecks`, and all top-level user subcollections under `/users/{userId}`) require the parent document to exist on create.
4. **Immutable Identity & Temporal Fields**: `ownerId`, `createdAt`, `sessionId`, and `deckId` cannot be changed after creation. `createdAt` must equal `request.time` on create, and `updatedAt` must equal `request.time` on create and update.
5. **Bounded Payload Sizes**: Every string and array is constrained with explicit `.size()` checks matching `firebase-blueprint.json`.

## 2. Dirty Dozen Attack Payloads (All Must Return `PERMISSION_DENIED`)

1. **Cross-user profile read**: User B attempts `get /users/userA`.
2. **Unverified email write**: User with `email_verified: false` attempts `create /users/uid/notes/n1`.
3. **Shadow field injection**: User creates a note with an extra field `isAdmin: true`.
4. **Owner ID spoofing**: User A attempts `create /users/userA/notes/n1` with `ownerId: "userB"`.
5. **Client timestamp forgery**: User creates a task with `createdAt: Timestamp(2020-01-01)` instead of `request.time`.
6. **Immutable field tampering**: User updates a note changing `ownerId` or `createdAt`.
7. **ID poisoning**: User writes to `/users/userA/notes/../../evil` or an ID exceeding 128 chars with spaces/symbols.
8. **Denial-of-wallet string overflow**: User creates a note with `content` length > 15,000 characters.
9. **Unbounded array overflow**: User creates a note with 50 tags (`tags.size() > 8`).
10. **Value poisoning on update**: User updates `studyTasks/{id}` setting `durationMinutes: 99999`.
11. **Orphaned subcollection write**: User creates a `flashcard` under a nonexistent `deckId`.
12. **User collection scraping**: Any user attempts `list /users`.
