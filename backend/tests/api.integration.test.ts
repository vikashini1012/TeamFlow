import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { app, prisma } from "../src/app";

let server: Server;
let baseUrl = "";
const emailPrefix = `teamflow-ci-${Date.now()}`;
const emails = ["owner", "admin", "member", "outsider"].map((name) => `${emailPrefix}-${name}@example.test`);
const userIds: string[] = [];
let teamName = "";

async function api(path: string, options: {
  method?: string;
  body?: unknown;
  token?: string;
} = {}) {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) headers["Content-Type"] = "application/json";
  if (options.token) headers.Authorization = `Bearer ${options.token}`;
  const response = await fetch(`${baseUrl}${path}`, {
    method: options.method || "GET",
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  const text = await response.text();
  return { status: response.status, body: text ? JSON.parse(text) : null };
}

async function registerAndLogin(email: string) {
  const registration = await api("/api/auth/register", {
    method: "POST",
    body: { name: email.split("@")[0], email, password: "teamflow-test-password-42" },
  });
  assert.equal(registration.status, 201);
  assert.equal("passwordHash" in registration.body.user, false);
  userIds.push(registration.body.user.id);

  const login = await api("/api/auth/login", {
    method: "POST",
    body: { email, password: "teamflow-test-password-42" },
  });
  assert.equal(login.status, 200);
  assert.equal("passwordHash" in login.body.user, false);
  return { id: login.body.user.id as string, token: login.body.token as string };
}

before(async () => {
  await prisma.$connect();
  await prisma.$queryRaw`SELECT 1`;
  server = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolve, reject) => {
    server.once("listening", resolve);
    server.once("error", reject);
  });
  const address = server.address() as AddressInfo;
  baseUrl = `http://127.0.0.1:${address.port}`;
});

after(async () => {
  if (teamName) await prisma.team.deleteMany({ where: { name: teamName } });
  if (userIds.length) await prisma.user.deleteMany({ where: { id: { in: userIds } } });
  if (server) await new Promise<void>((resolve) => server.close(() => resolve()));
  await prisma.$disconnect();
});

test("authentication, team roles, project tasks and access boundaries work against PostgreSQL", async () => {
  const [ownerEmail, adminEmail, memberEmail, outsiderEmail] = emails;
  const owner = await registerAndLogin(ownerEmail);
  const admin = await registerAndLogin(adminEmail);
  const member = await registerAndLogin(memberEmail);
  const outsider = await registerAndLogin(outsiderEmail);

  const me = await api("/api/auth/me", { token: owner.token });
  assert.equal(me.status, 200);
  assert.equal(me.body.user.id, owner.id);
  assert.equal("passwordHash" in me.body.user, false);

  teamName = `TeamFlow CI ${Date.now()}`;
  const createdTeam = await api("/api/teams", {
    method: "POST",
    token: owner.token,
    body: { name: teamName, description: "Integration test workspace" },
  });
  assert.equal(createdTeam.status, 201);
  const teamId = createdTeam.body.team.id as string;

  const adminAdded = await api(`/api/teams/${teamId}/members`, {
    method: "POST", token: owner.token, body: { email: adminEmail, role: "ADMIN" },
  });
  assert.equal(adminAdded.status, 201);
  assert.equal(adminAdded.body.member.role, "ADMIN");

  const memberAddedByAdmin = await api(`/api/teams/${teamId}/members`, {
    method: "POST", token: admin.token, body: { email: memberEmail, role: "ADMIN" },
  });
  assert.equal(memberAddedByAdmin.status, 201);
  assert.equal(memberAddedByAdmin.body.member.role, "MEMBER");
  assert.equal("passwordHash" in memberAddedByAdmin.body.member.user, false);

  const escalationAttempt = await api(
    `/api/teams/${teamId}/members/${memberAddedByAdmin.body.member.id}`,
    { method: "PUT", token: admin.token, body: { role: "ADMIN" } },
  );
  assert.equal(escalationAttempt.status, 403);

  const outsiderAccess = await api(`/api/teams/${teamId}`, { token: outsider.token });
  assert.equal(outsiderAccess.status, 403);

  const projectResponse = await api(`/api/teams/${teamId}/projects`, {
    method: "POST", token: owner.token,
    body: { name: "Release planning", description: "Integration-test project" },
  });
  assert.equal(projectResponse.status, 201);
  const projectId = projectResponse.body.project.id as string;

  const invalidPriority = await api(`/api/projects/${projectId}/tasks`, {
    method: "POST", token: owner.token,
    body: { title: "Invalid task", priority: "CRITICAL" },
  });
  assert.equal(invalidPriority.status, 400);

  const invalidDueDate = await api(`/api/projects/${projectId}/tasks`, {
    method: "POST", token: owner.token,
    body: { title: "Invalid date", dueDate: "not-a-date" },
  });
  assert.equal(invalidDueDate.status, 400);

  const dueDate = "2026-12-31T12:00:00.000Z";
  const taskResponse = await api(`/api/projects/${projectId}/tasks`, {
    method: "POST", token: owner.token,
    body: {
      title: "Verify release checklist",
      description: "Check task workflow and due date persistence",
      priority: "HIGH",
      dueDate,
      assigneeId: member.id,
    },
  });
  assert.equal(taskResponse.status, 201);
  const taskId = taskResponse.body.task.id as string;
  assert.equal(taskResponse.body.task.priority, "HIGH");
  assert.equal(new Date(taskResponse.body.task.dueDate).toISOString(), dueDate);

  const statusUpdate = await api(`/api/tasks/${taskId}/status`, {
    method: "PATCH", token: member.token, body: { status: "IN_PROGRESS" },
  });
  assert.equal(statusUpdate.status, 200);
  assert.equal(statusUpdate.body.task.status, "IN_PROGRESS");

  const tasksForMember = await api(`/api/projects/${projectId}/tasks`, { token: member.token });
  assert.equal(tasksForMember.status, 200);
  assert.equal(tasksForMember.body.tasks.length, 1);

  const tasksForOutsider = await api(`/api/projects/${projectId}/tasks`, { token: outsider.token });
  assert.equal(tasksForOutsider.status, 403);

  const exposedDirectory = await api("/api/users");
  assert.equal(exposedDirectory.status, 404);
});
