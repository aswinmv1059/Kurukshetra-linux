KURUKSHETRA LINUX TRIAL NOTES

1. PURPOSE
This copy is prepared for offline trials on two interconnected PCs.

2. PC1 CONTROLLER MODE
- Start the Kurukshetra desktop app.
- In the left panel open LAN MIRROR.
- Set ROLE to CONTROLLER PC1.
- Keep the default port 18455 unless your network needs a different one.
- Press START SHARE.
- Note the controller address shown in the LAN status box.
- Enter and execute signals on PC1 as normal.

3. PC2 DISPLAY MODE
- Open the same Kurukshetra copy.
- In the left panel open LAN MIRROR.
- Set ROLE to DISPLAY PC2.
- Enter the controller address from PC1, for example:
  http://192.168.1.10:18455
- Press CONNECT DISPLAY.
- PC2 will mirror the active board state from PC1.

4. AUDIO ON LINUX
- Desktop voice fallback is coded for Linux using:
  espeak
  or
  spd-say
- If browser speech is unavailable and neither of the above tools is installed on the Linux PC, voice output will not be available.

5. OFFLINE USE
- Internet is not required.
- Both PCs only need to be on the same LAN and reachable by IP.

6. DISPLAY MODE BEHAVIOUR
- PC2 display mode hides the left panel and bottom command input.
- Signals should be entered only on PC1.

