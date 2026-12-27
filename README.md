# Queeny online

The Render service runs Queeny v2.2.5 multiplayer for one family table with 2–8 players. The original index.html at the repository root remains available for standalone play. Both versions use the existing avatars directory.

## Deploy on Render

1. In the [Render Dashboard](https://dashboard.render.com/), choose **New → Blueprint** and connect this repository on main.
2. Name the Blueprint, review the free web service and select **Deploy Blueprint**.
3. Once the service is live, open its **Environment** settings and copy the generated FAMILY_KEY.
4. Visit the assigned onrender.com address and paste the key into **Open lobby**. Bookmark the full lobby URL and share it privately. Anyone with that link can create a table when the lobby is empty. Share the six-digit room code with players joining a table.

Keep the key and full family URL out of GitHub, screenshots and public messages. The built-in portraits in this public repository are visible independently of the game. If the family link is disclosed, change FAMILY_KEY in Render to a new random 64-character hexadecimal string and share the new link privately.

The server keeps tables, chat and uploaded profile pictures in memory. Restarting, redeploying or sleeping clears the current table. The family link stays valid while the hostname and key remain the same. Use a single service instance. Render handles HTTPS. No home PC or tunnel is required.
