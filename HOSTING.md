# Run on a PC

Install Node.js 24 and use a current WebGL 2 browser with hardware acceleration. Use a keyboard and mouse. The server provides the 3D engine and the other assets locally after installation.

On Windows, extract the entire archive and double-click Play-Parallel-Worlds.cmd. Keep the terminal open. If the browser opens before the server is ready, refresh it.

For PowerShell, open the folder containing package.json in VS Code and run

```powershell
npm.cmd ci
npm.cmd test
npm.cmd start
```

Visit [localhost](http://localhost:3000). Press Ctrl+C to stop. For a local check you can use a shared code and a window per player, with two for The Hollow Choir, four for Four Realities and two to six for Haunted Mansion. Two concurrent 3D views on one GPU can slow the preview. Use a second computer for a realistic performance test. A localhost invite only works on the computer running the server.

# Publish from your own GitHub

For an existing Parallel Worlds repository, keep your .git folder and local settings. Start with a clean working tree. Copy the contents of the extracted ParallelWorlds-3.2 folder into the repository root, replacing the earlier game files. Run the install and test commands above, then review the changed files before committing.

```powershell
git status
git add README.md HOSTING.md CREDITS.md package.json package-lock.json server.js modes.js adventure.test.js public
git diff --cached --stat
git commit -m "Rebuild haunted floor plans and add stairs"
git push
```

If your service already tracks this branch, deploy the latest commit there. For a first deployment, push the extracted files to your own GitHub repository and configure one service as follows.

Open the [Render dashboard](https://dashboard.render.com/) and choose **New → Web Service**. Connect the repository. Use a region near your group.

| Setting | Value |
| --- | --- |
| Runtime | Node |
| Branch | main |
| Root directory | Leave empty when package.json is at the repository root |
| Build command | npm ci --omit=dev |
| Start command | npm start |
| Health check path | /health |
| Environment variable | NODE_VERSION set to 24 |
| Running instances | 1 |

The Node server serves both the website and Socket.IO. It reads PORT from the host. A static file host alone cannot run the multiplayer server. MongoDB and API keys are unnecessary.

After deployment open the public HTTPS address. Create a room there and use Copy invite to send the link to your team. The link opens the join screen with the code filled in. A new room gets a new code. Treat the code as private.

All active rooms are in memory. Server restarts and deployments end live sessions. Redeploy between games. This build is designed for friends. A public matchmaking service would need additional authentication, moderation and load testing.

## Performance

Use Auto first. It adjusts rendering resolution and can disable shadows if the frame rate drops. Lite starts with a smaller pixel budget and no directional shadows. High targets a larger frame buffer. Select High before opening a room for hardware antialiasing. Local movement is drawn immediately. Four Realities and Haunted Mansion send position snapshots about 15 times per second and smooth other players between updates. The Hollow Choir sends up to about 20 updates per second. Interaction and progression require a server response.

## Reference

- [Render web services](https://render.com/docs/web-services)
- [Render WebSockets](https://render.com/docs/websocket)
