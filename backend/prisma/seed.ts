import { PrismaClient, ProjectRole, TaskStatus, Priority, ActivityType } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database...');

  // Clean existing data (order matters for FK constraints)
  await prisma.activityLog.deleteMany();
  await prisma.comment.deleteMany();
  await prisma.task.deleteMany();
  await prisma.projectMember.deleteMany();
  await prisma.refreshToken.deleteMany();
  await prisma.project.deleteMany();
  await prisma.user.deleteMany();

  // Create users
  const passwordAlice = await bcrypt.hash('Alice123!', 12);
  const passwordBob = await bcrypt.hash('Bob12345!', 12);

  const alice = await prisma.user.create({
    data: {
      name: 'Alice Johnson',
      email: 'alice@example.com',
      passwordHash: passwordAlice,
    },
  });

  const bob = await prisma.user.create({
    data: {
      name: 'Bob Smith',
      email: 'bob@example.com',
      passwordHash: passwordBob,
    },
  });

  console.log(`✅ Created users: ${alice.name}, ${bob.name}`);

  // Create project owned by Alice
  const project = await prisma.project.create({
    data: {
      name: 'TaskFlow Demo',
      description: 'A demo project to showcase TaskFlow features — collaborative task management with real-time updates.',
      ownerId: alice.id,
    },
  });

  // Add Alice as OWNER member
  await prisma.projectMember.create({
    data: {
      projectId: project.id,
      userId: alice.id,
      role: ProjectRole.OWNER,
    },
  });

  // Add Bob as MEMBER
  await prisma.projectMember.create({
    data: {
      projectId: project.id,
      userId: bob.id,
      role: ProjectRole.MEMBER,
    },
  });

  console.log(`✅ Created project "${project.name}" with Alice (owner) and Bob (member)`);

  // Create tasks spread across statuses
  const task1 = await prisma.task.create({
    data: {
      projectId: project.id,
      title: 'Set up project repository',
      description: 'Initialize the monorepo with backend and frontend scaffolding.',
      status: TaskStatus.DONE,
      priority: Priority.HIGH,
      creatorId: alice.id,
      assigneeId: alice.id,
      completedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000), // 2 days ago
    },
  });

  const task2 = await prisma.task.create({
    data: {
      projectId: project.id,
      title: 'Design database schema',
      description: 'Create the Prisma schema with all models, relations, and indexes.',
      status: TaskStatus.DONE,
      priority: Priority.HIGH,
      creatorId: alice.id,
      assigneeId: bob.id,
      completedAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000), // 1 day ago
    },
  });

  const task3 = await prisma.task.create({
    data: {
      projectId: project.id,
      title: 'Implement authentication flow',
      description: 'JWT access tokens, refresh token rotation, password hashing with bcrypt.',
      status: TaskStatus.IN_PROGRESS,
      priority: Priority.HIGH,
      creatorId: alice.id,
      assigneeId: alice.id,
      dueDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000), // 3 days from now
    },
  });

  const task4 = await prisma.task.create({
    data: {
      projectId: project.id,
      title: 'Build real-time WebSocket gateway',
      description: 'Socket.io gateway with project rooms, auth handshake, and event catalog.',
      status: TaskStatus.TODO,
      priority: Priority.MEDIUM,
      creatorId: bob.id,
      assigneeId: bob.id,
      dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days from now
    },
  });

  const task5 = await prisma.task.create({
    data: {
      projectId: project.id,
      title: 'Write comprehensive API tests',
      description: 'Adversarial curl tests for auth, RBAC, and edge cases per the submission checklist.',
      status: TaskStatus.TODO,
      priority: Priority.LOW,
      creatorId: alice.id,
      dueDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000), // 14 days from now
    },
  });

  console.log(`✅ Created ${5} tasks across TODO/IN_PROGRESS/DONE`);

  // Create comments
  await prisma.comment.create({
    data: {
      taskId: task3.id,
      authorId: bob.id,
      body: 'Should we use argon2 instead of bcrypt? Both are fine per the spec.',
    },
  });

  await prisma.comment.create({
    data: {
      taskId: task3.id,
      authorId: alice.id,
      body: 'bcrypt is more common in the Node ecosystem. Let\'s stick with bcrypt cost factor 12.',
    },
  });

  await prisma.comment.create({
    data: {
      taskId: task4.id,
      authorId: alice.id,
      body: 'Make sure to re-check membership on project:join — never trust the client-supplied projectId.',
    },
  });

  console.log('✅ Created 3 comments');

  // Create activity log entries
  await prisma.activityLog.create({
    data: {
      projectId: project.id,
      actorId: alice.id,
      type: ActivityType.MEMBER_INVITED,
      metadata: { invitedUserName: bob.name, invitedUserEmail: bob.email },
    },
  });

  await prisma.activityLog.create({
    data: {
      projectId: project.id,
      actorId: alice.id,
      type: ActivityType.TASK_CREATED,
      metadata: { taskTitle: task1.title },
    },
  });

  await prisma.activityLog.create({
    data: {
      projectId: project.id,
      actorId: alice.id,
      type: ActivityType.TASK_ASSIGNED,
      metadata: { taskTitle: task4.title, assigneeName: bob.name },
    },
  });

  await prisma.activityLog.create({
    data: {
      projectId: project.id,
      actorId: bob.id,
      type: ActivityType.TASK_MOVED,
      metadata: { taskTitle: task2.title, fromStatus: 'IN_PROGRESS', toStatus: 'DONE' },
    },
  });

  console.log('✅ Created 4 activity log entries');

  console.log('\n🎉 Seed complete!');
  console.log('────────────────────────────────────');
  console.log('Test credentials:');
  console.log('  alice@example.com / Alice123!');
  console.log('  bob@example.com   / Bob12345!');
  console.log('────────────────────────────────────');
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
