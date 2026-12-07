const { getDatabase, ref } = require("firebase/database");
const {
  trackedGet: get,
  trackedUpdate: update,
} = require("../utils/metricsUtils");

const userDeletionPaths = (userId, leaderboards = {}) => {
  const paths = { [`users/${userId}`]: null };
  for (const [guildId, entries] of Object.entries(leaderboards)) {
    if (
      entries &&
      typeof entries === "object" &&
      Object.hasOwn(entries, userId)
    )
      paths[`leaderboards/${guildId}/${userId}`] = null;
  }
  return paths;
};

const guildDeletionPaths = (guildId, users = {}) => {
  const paths = {
    [`guilds/${guildId}`]: null,
    [`leaderboards/${guildId}`]: null,
  };
  for (const [userId, user] of Object.entries(users)) {
    if (user?.guildLeveling && Object.hasOwn(user.guildLeveling, guildId))
      paths[`users/${userId}/guildLeveling/${guildId}`] = null;
  }
  return paths;
};

const deleteUserData = async (userId) => {
  const database = getDatabase();
  const leaderboards = (await get(ref(database, "leaderboards"))).val();
  await update(ref(database), userDeletionPaths(userId, leaderboards ?? {}));
};

const deleteGuildData = async (guildId) => {
  const database = getDatabase();
  const users = (await get(ref(database, "users"))).val();
  await update(ref(database), guildDeletionPaths(guildId, users ?? {}));
};

module.exports = {
  deleteUserData,
  deleteGuildData,
  userDeletionPaths,
  guildDeletionPaths,
};
