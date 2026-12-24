const User = require("../models/userModel");
const Counter = require("../models/counterModel");
const {
  MEMBER_ID_COUNTER,
  formatMemberId,
} = require("./memberIdService");

const MEMBER_ID_PATTERN = /^CF-(\d{3,})$/;

const getMemberIdSequence = (memberId) => {
  const match = MEMBER_ID_PATTERN.exec(memberId || "");
  const sequence = match ? Number(match[1]) : null;
  return Number.isSafeInteger(sequence) && sequence > 0
    ? sequence
    : null;
};

const migrateExistingMemberIds = async ({
  UserModel = User,
  CounterModel = Counter,
} = {}) => {
  const users = await UserModel.find({})
    .select("memberId createdAt")
    .sort({ createdAt: 1, _id: 1 })
    .lean();

  const existingIds = new Map();
  let highestExistingSequence = 0;

  for (const user of users) {
    const sequence = getMemberIdSequence(user.memberId);
    if (sequence === null) {
      continue;
    }

    if (existingIds.has(user.memberId)) {
      throw new Error(`Duplicate existing Member ID found: ${user.memberId}`);
    }

    existingIds.set(user.memberId, true);
    highestExistingSequence = Math.max(highestExistingSequence, sequence);
  }

  const currentCounter = await CounterModel.findById(MEMBER_ID_COUNTER).lean();
  let sequence = Math.max(
    highestExistingSequence,
    Number(currentCounter?.sequence_value) || 0
  );

  await CounterModel.findOneAndUpdate(
    { _id: MEMBER_ID_COUNTER },
    {
      $max: { sequence_value: sequence },
      $setOnInsert: { name: MEMBER_ID_COUNTER },
    },
    { upsert: true, new: true }
  );

  let assigned = 0;
  for (const user of users) {
    if (getMemberIdSequence(user.memberId) !== null) {
      continue;
    }

    let memberId;
    do {
      sequence += 1;
      memberId = formatMemberId(sequence);
    } while (existingIds.has(memberId));

    const filter = { _id: user._id };
    if (user.memberId == null) {
      filter.memberId = null;
    } else {
      filter.memberId = user.memberId;
    }

    const result = await UserModel.collection.updateOne(
      filter,
      { $set: { memberId } }
    );

    if (result.matchedCount !== 1) {
      throw new Error(`Could not assign a Member ID to user ${user._id}`);
    }

    existingIds.set(memberId, true);
    assigned += 1;
  }

  await CounterModel.findOneAndUpdate(
    { _id: MEMBER_ID_COUNTER },
    {
      $max: { sequence_value: sequence },
      $setOnInsert: { name: MEMBER_ID_COUNTER },
    },
    { upsert: true, new: true }
  );

  return {
    assigned,
    sequenceValue: sequence,
  };
};

module.exports = {
  getMemberIdSequence,
  migrateExistingMemberIds,
};
