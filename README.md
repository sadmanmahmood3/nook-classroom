# Nook classroom

A live 3D classroom in the browser. A teacher shares a link, students sit down as characters, and their webcams show on the characters' heads. Without a camera they get a cartoon face.

Features: walking teacher, live board, voice and video, raise hand, class chat, screen sharing on a projector. Up to 12 students per class.

## How it is built

- `public/index.html`: the whole page. 3D is drawn with Three.js; voice, video and messages travel through LiveKit.
- `functions/api/class.js`: small server code on Cloudflare. It checks the teacher password and the class link, then gives each person a temporary entry pass.

## Settings (Cloudflare Pages > Settings > Variables and Secrets)

| Name | Value |
|---|---|
| `LIVEKIT_URL` | your LiveKit project URL, starting with `wss://` |
| `LIVEKIT_API_KEY` | from LiveKit > Settings > Keys |
| `LIVEKIT_API_SECRET` | same place. Private: add it as a Secret |
| `TEACHER_PASSWORD` | a long password you choose. Only people who know it can start a class. Add it as a Secret |

Build command: none. Build output directory: `public`.

**Never put the secret or the password in these files.** This repository can be public only because they are not in it.
