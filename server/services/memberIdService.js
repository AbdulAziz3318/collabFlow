const Counter = require("../models/counterModel");

const MEMBER_ID_COUNTER = "collabflow_member_id";

const formatMemberId = (sequence) => {
  if (!Number.isSafeInteger(sequence) || sequence < 1) {
    throw new RangeError("Member ID sequence must be a positive safe integer");
  }

  return `CF-${String(sequence).padStart(3, "0")}`;
};

const generateMemberId = async (session, CounterModel = Counter) => {
  const options = {
    new: true,
    upsert: true,
    setDefaultsOnInsert: true,
  };

  if (session) {
    options.session = session;
  }

  const counter = await CounterModel.findOneAndUpdate(
    { _id: MEMBER_ID_COUNTER },
    {
      $inc: { sequence_value: 1 },
      $setOnInsert: { name: MEMBER_ID_COUNTER },
    },
    options
  );

  if (!counter) {
    throw new Error("Unable to allocate a CollabFlow Member ID");
  }

  return formatMemberId(counter.sequence_value);
};

module.exports = {
  MEMBER_ID_COUNTER,
  formatMemberId,
  generateMemberId,
};
