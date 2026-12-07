const { z } = require("zod");
const { StringArraySchema } = require("./common");

// Realtime Database omits empty arrays and can represent sparse arrays as maps.
const storedArray = (value) => {
  if (value === undefined || value === null) return [];
  if (Array.isArray(value)) return value.filter((item) => item != null);
  if (
    typeof value === "object" &&
    Object.keys(value).every((key) => /^\d+$/.test(key))
  )
    return Object.entries(value)
      .sort(([a], [b]) => Number(a) - Number(b))
      .map(([, item]) => item);
  return value;
};
const StoredStringArraySchema = z.preprocess(storedArray, StringArraySchema);

const ConversationSchema = z
  .object({
    prompts: StoredStringArraySchema,
    replies: z.preprocess(storedArray, StringArraySchema.min(1)),
    script: z.string().optional(),
  })
  .strict();

const ChatSchema = z
  .object({
    conversations: z.preprocess(storedArray, z.array(ConversationSchema)),
    alternatives: StoredStringArraySchema,
    system: z.string().default(""),
    aiEnabled: z.boolean().optional(),
  })
  .strict();

const createChat = (overrides = {}) =>
  ChatSchema.parse({
    conversations: [],
    alternatives: [],
    system: "",
    ...overrides,
  });

module.exports = { ChatSchema, ConversationSchema, createChat };
