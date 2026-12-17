const assert = require("node:assert/strict");
const Module = require("node:module");
const test = require("node:test");

const memberIdServicePath = require.resolve("../services/memberIdService");

test("Member ID formatting pads to three digits without truncating larger values", () => {
  const { formatMemberId } = require("../services/memberIdService");

  assert.equal(formatMemberId(1), "CF-001");
  assert.equal(formatMemberId(9), "CF-009");
  assert.equal(formatMemberId(10), "CF-010");
  assert.equal(formatMemberId(99), "CF-099");
  assert.equal(formatMemberId(100), "CF-100");
  assert.equal(formatMemberId(1000), "CF-1000");
  assert.throws(() => formatMemberId(0), RangeError);
});

test("concurrent ID generation uses atomic increments and returns unique values", async () => {
  const { generateMemberId, MEMBER_ID_COUNTER } = require("../services/memberIdService");
  let sequence = 0;
  const counterModel = {
    async findOneAndUpdate(filter, update, options) {
      assert.equal(filter._id, MEMBER_ID_COUNTER);
      assert.equal(update.$inc.sequence_value, 1);
      assert.equal(update.$setOnInsert.name, MEMBER_ID_COUNTER);
      assert.equal(options.upsert, true);
      const allocated = ++sequence;
      await new Promise((resolve) => setImmediate(resolve));
      return { sequence_value: allocated };
    },
  };

  const ids = await Promise.all(
    Array.from({ length: 60 }, () => generateMemberId(undefined, counterModel))
  );

  assert.equal(new Set(ids).size, 60);
  assert.equal(ids[0], "CF-001");
  assert.equal(ids[59], "CF-060");
});

test("migration sorts missing users, preserves valid IDs, and is idempotent", async () => {
  const users = [
    { _id: "b", createdAt: new Date("2025-01-02"), memberId: null },
    { _id: "a", createdAt: new Date("2025-01-01"), memberId: "CF-002" },
    { _id: "d", createdAt: new Date("2025-01-02"), memberId: undefined },
    { _id: "c", createdAt: new Date("2025-01-02"), memberId: undefined },
  ];
  let counter = { _id: "collabflow_member_id", name: "collabflow_member_id", sequence_value: 5 };
  const userModel = {
    find() {
      return {
        select() { return this; },
        sort() {
          users.sort((left, right) =>
            left.createdAt - right.createdAt || left._id.localeCompare(right._id)
          );
          return this;
        },
        async lean() { return users; },
      };
    },
    collection: {
      async updateOne(filter, update) {
        const user = users.find((item) =>
          item._id === filter._id &&
          (filter.memberId === null
            ? item.memberId == null
            : item.memberId === filter.memberId)
        );
        if (!user) return { matchedCount: 0 };
        user.memberId = update.$set.memberId;
        return { matchedCount: 1 };
      },
    },
  };
  const counterModel = {
    findById() {
      return { lean: async () => counter };
    },
    async findOneAndUpdate(filter, update) {
      assert.equal(filter._id, "collabflow_member_id");
      counter = {
        ...counter,
        ...update.$setOnInsert,
        sequence_value: Math.max(
          counter?.sequence_value || 0,
          update.$max.sequence_value
        ),
      };
      return counter;
    },
  };
  const { migrateExistingMemberIds } = require("../services/memberIdMigration");

  const firstRun = await migrateExistingMemberIds({
    UserModel: userModel,
    CounterModel: counterModel,
  });
  assert.equal(users.find((user) => user._id === "a").memberId, "CF-002");
  assert.equal(users.find((user) => user._id === "b").memberId, "CF-006");
  assert.equal(users.find((user) => user._id === "c").memberId, "CF-007");
  assert.equal(users.find((user) => user._id === "d").memberId, "CF-008");
  assert.equal(firstRun.assigned, 3);
  assert.equal(counter.sequence_value, 8);

  const secondRun = await migrateExistingMemberIds({
    UserModel: userModel,
    CounterModel: counterModel,
  });
  assert.equal(secondRun.assigned, 0);
  assert.equal(counter.sequence_value, 8);

  const { generateMemberId } = require("../services/memberIdService");
  const nextId = await generateMemberId(undefined, {
    async findOneAndUpdate() {
      counter.sequence_value += 1;
      return { sequence_value: counter.sequence_value };
    },
  });
  assert.equal(nextId, "CF-009");
});

test("registration validates and checks duplicate email before allocating an ID", async () => {
  const mongoose = require("mongoose");
  const bcrypt = require("bcrypt");
  const jwt = require("jsonwebtoken");
  const userModelPath = require.resolve("../models/userModel");
  const previousUserModel = require.cache[userModelPath];
  const previousMemberIdService = require.cache[memberIdServicePath];
  const previousController = require.cache[require.resolve("../controllers/authController")];
  const originalStartSession = mongoose.startSession;
  const originalHash = bcrypt.hash;
  const originalCompare = bcrypt.compare;
  const originalJwtSign = jwt.sign;
  const originalJwtSecret = process.env.JWT_SECRET;
  let allocations = 0;
  let existing = null;
  let duplicateDuringTransaction = false;
  let userLookups = 0;
  let created;
  let sessionEnded = false;

  const userModule = new Module(userModelPath, module);
  userModule.filename = userModelPath;
  userModule.loaded = true;
  userModule.exports = {
    findOne() {
      userLookups += 1;
      const value = duplicateDuringTransaction && userLookups === 2
        ? { email: "taken@example.com" }
        : existing;
      const query = Promise.resolve(value);
      query.session = () => query;
      return query;
    },
    async create(documents, options) {
      assert.equal(options.session, session);
      created = documents[0];
      return [{ toJSON: () => ({ ...created }) }];
    },
    async findById() {
      return existing;
    },
  };

  const memberIdModule = new Module(memberIdServicePath, module);
  memberIdModule.filename = memberIdServicePath;
  memberIdModule.loaded = true;
  memberIdModule.exports = {
    generateMemberId: async (transactionSession) => {
      assert.equal(transactionSession, session);
      allocations += 1;
      return `CF-${String(allocations).padStart(3, "0")}`;
    },
  };

  const session = {
    async withTransaction(callback) {
      return callback();
    },
    async endSession() {
      sessionEnded = true;
    },
  };

  try {
    require.cache[userModelPath] = userModule;
    require.cache[memberIdServicePath] = memberIdModule;
    delete require.cache[require.resolve("../controllers/authController")];
    mongoose.startSession = async () => session;
    bcrypt.hash = async () => "hashed-password";
    bcrypt.compare = async () => true;
    jwt.sign = () => "test-token";
    process.env.JWT_SECRET = "test-jwt-secret";
    const { register } = require("../controllers/authController");
    const { login, me } = require("../controllers/authController");
    const responseFor = () => ({
      statusCode: 200,
      status(code) { this.statusCode = code; return this; },
      json(body) { this.body = body; return this; },
    });

    const invalid = responseFor();
    await register({ body: { full_name: "New User", email: "bad", password: "password" } }, invalid);
    assert.equal(invalid.statusCode, 400);
    assert.equal(allocations, 0);

    existing = { email: "taken@example.com" };
    const duplicate = responseFor();
    await register({
      body: { full_name: "New User", email: "taken@example.com", password: "password" },
    }, duplicate);
    assert.equal(duplicate.statusCode, 409);
    assert.equal(allocations, 0);

    existing = null;
    duplicateDuringTransaction = true;
    userLookups = 0;
    const duplicateRace = responseFor();
    await register({
      body: { full_name: "New User", email: "taken@example.com", password: "password" },
    }, duplicateRace);
    assert.equal(duplicateRace.statusCode, 409);
    assert.equal(allocations, 0);
    duplicateDuringTransaction = false;
    userLookups = 0;

    const success = responseFor();
    await register({
      body: {
        full_name: "New User",
        email: "new@example.com",
        password: "password",
        memberId: "CF-999",
      },
    }, success);
    assert.equal(success.statusCode, 201);
    assert.equal(success.body.user.memberId, "CF-001");
    assert.equal(created.memberId, "CF-001");
    assert.equal(created.role, "Member");
    assert.equal(sessionEnded, true);

    existing = {
      id: "507f1f77bcf86cd799439011",
      email: "new@example.com",
      password: "hashed-password",
      role: "Member",
      toJSON: () => ({ id: "507f1f77bcf86cd799439011", memberId: "CF-001" }),
    };
    const loginResponse = responseFor();
    await login({ body: { email: "new@example.com", password: "password" } }, loginResponse);
    assert.equal(loginResponse.body.user.memberId, "CF-001");
    assert.equal(loginResponse.body.token, "test-token");

    const memberIdLoginResponse = responseFor();
    await login({ body: { identifier: " cf-001 ", password: "password" } }, memberIdLoginResponse);
    assert.equal(memberIdLoginResponse.statusCode, 200);
    assert.equal(memberIdLoginResponse.body.user.memberId, "CF-001");
    assert.equal(memberIdLoginResponse.body.token, "test-token");

    const profileResponse = responseFor();
    await me({ user: { id: "507f1f77bcf86cd799439011" } }, profileResponse);
    assert.equal(profileResponse.body.memberId, "CF-001");
  } finally {
    mongoose.startSession = originalStartSession;
    bcrypt.hash = originalHash;
    bcrypt.compare = originalCompare;
    jwt.sign = originalJwtSign;
    if (originalJwtSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalJwtSecret;
    delete require.cache[require.resolve("../controllers/authController")];
    delete require.cache[userModelPath];
    delete require.cache[memberIdServicePath];
    if (previousUserModel) require.cache[userModelPath] = previousUserModel;
    if (previousMemberIdService) require.cache[memberIdServicePath] = previousMemberIdService;
    if (previousController) {
      require.cache[require.resolve("../controllers/authController")] = previousController;
    }
  }
});
