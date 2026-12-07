<div align="center">
  <img src="https://raw.githubusercontent.com/Maseshi/Shioru/main/assets/icons/apple-touch-icon.png" width="100" alt="Shioru" />
  <strong>
    <h1>Shioru</h1>
    <p>Personal assistants in Discord that will help make your guild a better place.</p>
  </strong>
  <p>
    <a title="Discord.js v14" href="https://discord.js.org/">
      <img src="https://img.shields.io/badge/discord.js-14-blue?logo=discord&logoColor=white&style=for-the-badge" alt="Discord.js v14" />
    </a>
    <a title="Last commit" href="https://github.com/Maseshi/Shioru/commits/">
      <img src="https://img.shields.io/github/last-commit/Maseshi/Shioru?logo=github&style=for-the-badge" alt="Last commit" />
    </a>
    <a title="Status" href="https://shioru.statuspage.io/">
      <img src="https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fq60yrzp0cbgg.statuspage.io%2Fapi%2Fv2%2Fstatus.json&query=status.indicator&logo=google-cloud&logoColor=white&label=status&style=for-the-badge" alt="Status" />
    </a>
    <br />
    <a title="Crowdin" href="https://crowdin.com/project/shioru">
      <img src="https://badges.crowdin.net/shioru/localized.svg" alt="Crowdin" />
    </a>
    <a title="CodeFactor" href="https://www.codefactor.io/repository/github/maseshi/shioru">
      <img src="https://www.codefactor.io/repository/github/maseshi/shioru/badge" alt="CodeFactor" />
    </a>
    <a title="Top.gg" href="https://top.gg/bot/704706906505347183">
      <img src="https://top.gg/api/widget/upvotes/704706906505347183.svg" alt="Top.gg" />
    </a>
  </p>
  <p>
    <a href="https://shiorus.web.app/invite">Add App</a>
    ·
    <a href="https://github.com/Maseshi/Shioru/tree/main/documents">Switch Languages</a>
    ·
    <a href="https://shioru.statuspage.io/">Status</a>
    ·
    <a href="https://crowdin.com/project/shioru">Improve Translation</a>
    ·
    <a href="https://top.gg/bot/704706906505347183">Rate It</a>
  </p>
</div>

Your best personal assistants will help your guild look more lively. She can do so many things that you can easily see detailed information on all commands by typing `/help`.

## ✨ Outstanding features

- [x] Worked on [Discord.js](https://discord.js.org/) v14
- [x] Easy to read, easy to use and highly effective
- [x] You can customize many things you want
- [x] Contains all commands including 100+ available subcommands
- [x] Can play music both from [YouTube](https://www.youtube.com/), [Spotify](https://www.spotify.com/), [SoundCloud](https://soundcloud.com/) and [900+ more Website](https://github.com/yt-dlp/yt-dlp/blob/master/supportedsites.md) along with an automatic music playback system
- [x] Supports multiple languages. You can check the supported languages ​​from the [Language File](https://github.com/Maseshi/Shioru/blob/main/source/configs/languages.json) of this repository.
- [x] Tier system (Level and experience)
- [x] Support for customizing server notifications
- [x] You can talk by typing `@Shioru` followed by the message you want to communicate
- [x] Supports working on Shards or supports working in various guilds
- [x] You can use application commands (`/`)
- [x] Simulate the database system for testing.

And many other interesting features...

## 🧩 Prerequisites

- [Node.js](https://nodejs.org/) v24.12.0 or higher
- [Firebase Tools](https://firebase.google.com/docs/cli) (requires [Java](https://www.oracle.com/java/technologies/downloads/) v11.0.0 or higher)
- [Build Tools](https://visualstudio.microsoft.com/downloads/#build-tools-for-visual-studio-2022) (requires [Python](https://www.python.org/downloads/) v3.12.0 or higher)
- [FFmpeg](https://ffmpeg.org/download.html)
- [Git](https://git-scm.com/downloads)

## ⌛ Installation

### 1. Clone the bot and install the components.

- Launch a terminal and run the following command.
  ```bat
  git clone https://github.com/Maseshi/Shioru.git
  cd Shioru
  npm install
  ```
- Change the file name `.env.example` to `.env` and enter all required values.
- Set `AI_ENABLED=false` to disable AI fallback globally, including DMs; restart the bot to apply the change. Configured conversations still work, and unmatched messages receive a general no-match response. Server chat settings cannot override the global setting. If the flag is omitted, AI remains enabled for compatibility.
- The production GitHub Actions workflow reads the repository variable `AI_ENABLED` and defaults to `false` when it is unset. Set the variable to `true` only when AI should be enabled for that deployment.
- The primary shard publishes AI availability to `information/features` every minute. The dashboard hides AI controls when the status is missing or stale.
- `/games fast-type` uses local sentences from `source/configs/sentance.json`; it does not require an external text API.

> [!NOTE]
> You can edit some data in **config** at [./source/configs/data.js](./source/configs/data.js).

### 2. Setup bot and invite to join.

- Go to [Discord Developer Portal](https://discord.com/developers/applications)
- Click **"New Application"** and name your bot and accept the Discord policy rules.
- Go to the **"Bot"** page and enable all options in the **Privileged Gateway Intent** section.
  ![](https://raw.githubusercontent.com/Maseshi/Shioru/main/assets/images/discord-developer-portal-privileged-gateway-intents.png)
- Invite your bot to the server by going to the **OAuth2 > URL Generator** page, selecting `bot` and `applications.commands`, selecting `Administrator`, then copy the link and paste it in the browser address bar. Your sir
  ![](https://raw.githubusercontent.com/Maseshi/Shioru/main/assets/images/discord-developer-portal-scopes.png)

### 3. Setup database

- Go to https://firebase.google.com/ and start setting up the project.
- Add a new project and follow the steps.
- Add your first application with **Website** Name your app without needing to select the **"Also set up Firebase Hosting for this app."** option and register the app.
  ![](https://raw.githubusercontent.com/Maseshi/Shioru/main/assets/images/firebase-setup-web-application.png)
- Firebase will provide you with information about its configuration. Apply these values to the file. `.env`
- Go to **Build > [Realtime Database](https://console.firebase.google.com/u/0/project/_/database/data)** to create a database for storing data.
- Enable the **Email/Password** provider in Firebase Authentication and create a dedicated account for the bot.
- Add the bot account's UID at `/access/<uid>` with the boolean value `true` in Realtime Database, then set `AUTH_EMAIL` and `AUTH_PASSWORD` in `.env`. Dashboard users authenticate through the separate API; bot admin access uses Discord user IDs configured in that API, not Firebase Auth UIDs in `/access`.
- Deploy the Realtime Database rules from `firebase/database.rules.json` to the shared project. The API owns `sessions`, `admin/access`, and `admin/auditLogs`; these nodes are not client-accessible.
- Firebase traffic metrics are logged locally every five minutes by default. Set `METRICS_LABEL` (for example, `before-cache` or `after-cache`) and compare equal-duration windows with similar workloads. Payload byte counts are estimates and do not include protocol overhead.

`/forget me` removes the saved user record and its server leaderboard entries. `/forget guild` removes the server record, leaderboard and legacy server leveling entries, then asks the bot to leave. Reports, sessions, admin logs, data saved by other users, and backups are separate. These operations currently scan collections and can race with concurrent writes; they do not guarantee deletion of entries written during the operation.

## Tests

Run `npm test` for unit tests or `npm run test:integration` for Realtime Database rules tests using the Firebase emulator. `npm run test:all` runs both.

## 🔥 Get started

There are several options available. If you are using [Visual Studio Code](https://code.visualstudio.com/), you can choose your method directly via the Run and Debug tab (<kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>D</kbd>). For other operations, see Tasks (<kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>B</kbd> and <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>P</kbd> type `>Tasks: Run Task`)

### 🪛 Development

- Open a terminal and run the command `npm run dev`.

### ☕ Serve

Test the actual use by performing tasks similar to real use. The system will automatically calculate the split of the work fraction according to the number of guilds.

- Open the terminal and add all the necessary environmental variables.
  - For Windows, use commands `set variable=example`
  - For Linux or MacOS, use the command `export variable=example`
- Run the command `npm run serve`.

> [!NOTE]
> You will enter automatic development mode because it is a real use. All data will not be recorded.

### 🍵 Production

For actual use, the prepared command or set of commands can be used normally as follows:

- On Linux or MacOS

  ```sh
  sh start.sh || sudo sh start.sh

  # or

  npm run start
  ```

- On Windows

  ```bat
  ./start.bat

  @REM or

  npm run start
  ```

### 🐳 Running on Docker

This operation requires [Docker](https://www.docker.com/products/docker-desktop/)

- Copy `.env.example` to `.env` and replace the placeholders with your configuration.
- Build and start the bot with `npm run docker:up`.
- Follow its output with `npm run docker:logs`.
- Stop and remove the container with `npm run docker:down`.

The health endpoint is available locally at `http://127.0.0.1:3000/health` by default. Set `SHIORU_PORT` in `.env` to use another host port.

[Learn more about commands Docker](https://docs.docker.com/reference/)

## 🌐 Improve Translate

You can help us translate existing languages or languages that are not currently available on [Crowdin](https://crowdin.com/project/shioru).

## ⚠️ Found a problem

If you encounter any problems from your current job You can let us know through the tab. [issue](https://github.com/Maseshi/Shioru/issues) of this repository.
