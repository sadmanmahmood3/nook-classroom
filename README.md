# Nook classroom

A live 3D classroom in the browser. A teacher shares a link; students join as characters, sit at desks and talk. Up to 40 students per class.

**In class:** voice with characters whose mouths move, 8 expressions, looking around the room, live board, screen sharing on a projector, a full-size board view, chat, raise hand, a class wall everyone can write on, a notice board, mute and remove, recording.
**Quizzes:** multiple choice, written by hand or read from a PDF, Word (.docx) or text file; pictures, a drawing pad with graph paper, maths symbols; live answers, automatic marking, results per student and per question, download for Excel.

## How it is built

| File | What it does |
|---|---|
| `public/index.html`, `style.css` | The page and how it looks |
| `public/js/room.js` | The 3D room (Three.js) |
| `public/js/people.js` | Characters, faces, walking |
| `public/js/board.js` | Board, class wall, notice board, full-size view |
| `public/js/live.js` | The live connection (LiveKit): people, voice, messages, chat |
| `public/js/quiz.js`, `import.js` | Quizzes, and reading questions from files |
| `public/js/pics.js` | Pictures in quizzes, and the drawing pad |
| `public/js/record.js` | Recording to the teacher's computer |
| `public/js/main.js`, `util.js` | Camera, keyboard, join screen; small helpers |
| `functions/api/class.js` | Server: checks who may come in, saves class data, mutes and removes |
| `worker.js`, `wrangler.jsonc` | Tell Cloudflare how to run it, and the storage for each class |

**What is stored:** each class has its own storage on Cloudflare (a Durable Object) holding the notice, the class wall, quizzes with their pictures, and quiz results. It is deleted after 6 months without use. The board is kept in the teacher's browser. Recordings go straight to the teacher's computer. Voices are never stored by this site.

## Settings

In Cloudflare, open the project, then Settings > Variables and Secrets. Add these three as type **Secret**:

| Name | Value |
|---|---|
| `LIVEKIT_API_KEY` | from LiveKit > Settings > Keys |
| `LIVEKIT_API_SECRET` | same place. Private |
| `TEACHER_PASSWORD` | a long password you choose. Only people who know it can start a class |

The LiveKit URL is public, so it is already in `wrangler.jsonc`. Build command: none. Deploy command: `npx wrangler deploy`.

**Never put the secret or the password in these files.** This repository can be public only because they are not in it.
