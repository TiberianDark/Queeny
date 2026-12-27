# Queeny online

The Render service runs Queeny v2.2.5 multiplayer for one family table with 2–8 players. The original index.html at the repository root remains available for standalone play. Both versions use the existing avatars directory.

## Deploy on Render

1. In the [Render Dashboard](https://dashboard.render.com/), choose **New → Blueprint** and connect this repository on main.
2. Name the Blueprint, review the free web service and select **Deploy Blueprint**.
3. Open the service address. Anyone can create a table when the lobby is empty. Share the six-digit room code privately with the players you want to invite. Returning players can resume with their saved seat in the same browser.

The lobby and built-in portraits are public. Old family URLs redirect to the lobby. The service no longer reads FAMILY_KEY.

The server keeps tables, chat and uploaded profile pictures in memory. Restarting, redeploying or sleeping clears the current table. Use a single service instance. Render handles HTTPS. No home PC or tunnel is required.
