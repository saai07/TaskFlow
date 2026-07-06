# TaskFlow — Collaborative Workspace

TaskFlow is a high-fidelity collaborative task management application (Trello/Jira-style) built to demonstrate real-time updates, secure authentication flows, and role-based access controls.

---

## Tech Stack

- **Backend**: NestJS (TypeScript), Prisma ORM, PostgreSQL (hosted on Render), Socket.io
- **Frontend**: Next.js 14 App Router (TypeScript), TanStack Query, Zustand, Socket.io Client, Vanilla CSS

### Why these choices?
- **NestJS**: Provides module-based dependency injection, standard validation pipes, and middleware Guards which are ideal for role-based access control and DTO validation.
- **PostgreSQL**: Relational database is the ideal fit for this application's relational requirements, such as many-to-many project memberships, foreign keys for task assignees, and cascading deletes.
- **Prisma**: Serves as a type-safe ORM, allowing database migrations and database schema generation to remain in sync with application interfaces.
- **Socket.io**: Native room partitioning fits the requirement to scope real-time updates to project boundaries easily.
- **TanStack Query**: Manages client-side server state, allowing the application to patch the cache directly during WebSocket broadcasts instead of making duplicate HTTP calls.

---

## Local Installation and Running

### Prerequisites
- Node.js (v18+)
- npm

### 1. Setup Backend
1. Open a terminal and navigate to the backend directory:
   ```bash
   cd backend
   ```
2. Install backend dependencies:
   ```bash
   npm install
   ```
3. Copy .env.example to .env:
   ```bash
   copy .env.example .env
   ```
4. Edit the .env file and replace the DATABASE_URL with your PostgreSQL connection string.
5. Generate Prisma files, run migrations, and seed the database:
   ```bash
   npx prisma generate
   npx prisma migrate dev --name init
   npx prisma db seed
   ```
6. Start the NestJS API:
   ```bash
   npm run start:dev
   ```
   The backend will run on http://localhost:4000.

### 2. Setup Frontend
1. Open a new terminal and navigate to the frontend directory:
   ```bash
   cd ../frontend
   ```
2. Install frontend dependencies:
   ```bash
   npm install
   ```
3. Copy .env.example to .env:
   ```bash
   copy .env.example .env
   ```
4. Start the Next.js development server:
   ```bash
   npm run dev
   ```
   The client will run on http://localhost:3001.

---

## Seed Credentials

For evaluation, use the pre-seeded accounts:
- **Alice Johnson (Project Owner)**: alice@example.com / Alice123!
- **Bob Smith (Project Member)**: bob@example.com / Bob12345!

---

## Data Model

The database is built on PostgreSQL. Below is a representation of the schema and its relationships:

```
+--------------------+            +--------------------+
|        User        |            |    RefreshToken    |
+--------------------+            +--------------------+
| id (UUID)          |-----------<| id (UUID)          |
| name               |            | userId             |
| email (Unique)     |            | tokenHash (Unique) |
| passwordHash       |            | familyId           |
| createdAt          |            | expiresAt          |
+--------------------+            | revokedAt          |
    |           |                 +--------------------+
    |           |
    |           +----------------------------------------+
    |                                                    |
    | owns                                               |
    v                                                    v
+--------------------+                            +--------------------+
|      Project       |                            |   ProjectMember    |
+--------------------+                            +--------------------+
| id (UUID)          |---------------------------<| id (UUID)          |
| name               |                            | projectId          |
| description        |                            | userId             |
| ownerId            |                            | role (OWNER/MEMBER)|
| createdAt          |                            +--------------------+
+--------------------+                                       |
    |                                                        |
    | has                                                    |
    v                                                        v
+--------------------+                                       |
|        Task        |                                       |
+--------------------+                                       |
| id (UUID)          |<--------------------------------------+
| projectId          |
| title              |
| description        |
| status (Enum)      |
| priority (Enum)    |
| dueDate            |
| completedAt        |
| creatorId          |
| assigneeId         |
+--------------------+
    |           ^
    | has       |
    v           | writes
+--------------------+
|      Comment       |
+--------------------+
| id (UUID)          |
| taskId             |
| authorId           |
| body               |
| createdAt          |
+--------------------+

+--------------------+
|    ActivityLog     |
+--------------------+
| id (UUID)          |
| projectId          |
| actorId            |
| type (Enum)        |
| metadata (JSON)    |
| createdAt          |
+--------------------+
```

### Relationship Rules
- **Cascade Deletion**: When a project is deleted, Prisma automatically cascades deletion to memberships, tasks, comments, and activity logs.
- **Member Removal Access Revocation**: Removing a member deletes the ProjectMember join record. The user's tasks are unassigned (assigneeId is set to null) inside a database transaction, but the tasks and comments they authored remain, preventing orphaned references.

---

## Refresh Token Flow

### Storage Strategy
- **Access Tokens**: Short-lived JWTs (15 minutes) stored in-memory in the client application (Zustand state). They are sent as a Bearer token in the Authorization header.
- **Refresh Tokens**: Long-lived opaque strings (7 days) stored in an httpOnly, Secure (in production), SameSite=Lax cookie scoped to the `/auth` path. This prevents JavaScript from accessing the token, protecting it from XSS exfiltration.

### Rotation & Expiration
- When the client's access token expires, the client calls POST `/auth/refresh`. 
- The server checks the refresh token against the database:
  - If valid and not expired, a new access token is returned and a new refresh token is set in the cookie. The old refresh token is marked as revoked.
  - **Token Reuse Detection**: If a revoked refresh token is presented, the server flags this as a replay attack and revokes the entire token family (familyId) in the database, forcing all sessions to log out.
  - If expired, the session is cleared, and the client redirects the user to the login screen.

---

## WebSocket Real-Time Setup

### Connection Authentication
Sockets authenticate during the connection handshake. The client passes the active access token in the `auth` handshake data. The gateway verifies this token against the JWT service. If missing or invalid, the socket connection is rejected immediately.

### Event Scoping and Rooms
To prevent global broadcasting, events are partitioned into two room structures:
- `user:{userId}`: Joined automatically for every connected socket. Used for user-specific actions (e.g., "Assigned to me" status shifts).
- `project:{projectId}`: Joined only when a user navigates to a specific project board, after the server queries the database to verify the user's active membership in that project. Sockets leave the project room when navigating away.

### Disconnects & Reconnects
- **Resilience**: The client uses Socket.io auto-reconnection parameters (exponential backoff). 
- **State Recovery**: On a successful reconnection, the client automatically re-sends a `project:join` event for the current workspace and invalidates active TanStack queries, triggering a REST fetch to sync any mutations missed during the downtime.

---

## Spec Decisions & Ambiguities Resolved

- **Done-Boundary Rule**: Only the task assignee or the project owner can transition a task to or from the DONE status. This check is enforced in NestJS Services to protect data integrity.
- **Auto-Unassign**: Removing a member unassigns their tasks rather than blocking membership removal.
- **Due Date Validation**: Rejects due dates in the past during task creation, but allows edits to bypass this check (e.g., if updating details on an already overdue task).

---

## Known Issues & What is Incomplete

- **Ownership Transfer**: The project owner cannot leave the project or transfer ownership. They can only delete the project.
- **WebSocket Re-authentication**: If the user's tab remains open for more than 15 minutes without making REST requests, the socket continues running on the old token until a disconnect occurs, at which point the handshake checks the rotated token.

---

## Future Improvements

- Add drag-and-drop features to the board columns.
- Implement optimistic UI updates with state rollbacks for task movements.
- Support file attachments on tasks.

---

## AI Usage and Learning

AI tools were used during the development phase to model the database constraints and secure token rotation schemes. The refresh token family revocation algorithm and the client-side axios concurrent refresh queue were refined using AI recommendations.