# JANGAL - Open World Survival (Multiplayer)

Browser mein chalne wala real open-world survival game. Ped kaato, patthar todo,
craft karo, ghar banao, tasks poore karo, raat ke monsters se lado. Dosto ke
saath ek hi duniya mein khelo aur chat karo.

**Live (solo):** https://amongkatra-del.github.io/jangal-survival/

## Kaise khele

### Solo (bina server ke)
`index.html` ko seedha browser mein kholo, naam likho, **SOLO KHELO** dabao.
Progress apne aap browser mein save hota hai (**SAVE CONTINUE** se wapas aao).

### Multiplayer (dosto ke saath)
1. Node.js 18+ install karo.
2. Terminal mein:
   ```bash
   npm install
   node server.js
   ```
3. Browser mein kholo: `http://localhost:8080`
4. Naam likho, **MULTIPLAYER JOIN** dabao (address apne aap bhar jata hai).
5. Dosto ko apna address do, jaise `http://<aapka-IP>:8080` (same Wi-Fi) ya
   koi tunnel / hosted URL. Sab ek hi world mein honge.

Internet par khelne ke liye server ko kisi bhi Node host (Render, Railway,
Fly.io, VPS) par deploy karo, ya `ngrok http 8080` / `cloudflared tunnel` se
temporary public URL banao. GitHub Pages sirf solo mode chala sakta hai
(kyunki wahan Node server nahi chal sakta).

## Multiplayer mein kya sync hota hai
- Players ki position, health, naam (real-time)
- Chat (`T` dabao) aur quick emotes
- Kaate gaye ped / toote patthar (sab ke liye gayab)
- Banayi hui buildings, darwaze ka khulna / band hona, tooti buildings
- World seed aur din ka time (sab ke liye same)

Monsters har player ke apne system par simulate hote hain (co-op lite): wo
aapke aur aapke dosto dono ko dekh kar hamla karte hain, lekin unki health
har client par alag hoti hai.

## Controls
| Key | Kaam |
|---|---|
| WASD / arrows | Chalna |
| Shift | Daudna (bhook tez girti hai) |
| Mouse click / Space | Maarna, todna, building lagana |
| 1-8 | Hotbar (haath, kulhadi, pickaxe, talwar, deewar, farsh, darwaza, aag) |
| C | Crafting menu |
| E | Darwaza kholna / campfire par gosht pakana |
| F | Khana khana (paka gosht > berries > kachha gosht) |
| T | Chat (multiplayer) |
| M | Sound on/off |
| Esc | Menu / pause |

Mobile: left side drag = joystick, right side buttons = actions.

## Gameplay
- **Din-raat cycle** 4 minute ka. Raat mein bhediye (wolf) aur rakshas
  (brute) aate hain. Subah wo jal kar mar jaate hain.
- **Bhook** girti rehti hai. 0 par health girne lagti hai. Berries, gosht
  khao. Campfire ke paas `E` se gosht pakao (paka gosht best hai).
- **Campfire** roshni deta hai aur bhediye uske paas nahi aate.
- **Buildings** ki health hoti hai, monsters deewar tod sakte hain.
- **Tasks** left panel mein hain, poora karne par reward milta hai.
- Marne par 25% resources girte hain, respawn spawn point par hota hai.

## Tests
```bash
node server.js        # ek terminal mein
npm test              # doosre terminal mein: multiplayer protocol tests
```

## Files
- `index.html` - poora game (single file, koi external dependency nahi)
- `server.js` - multiplayer server (sirf `ws` package chahiye)
- `test-protocol.js` - multiplayer protocol tests
- `.github/workflows/deploy.yml` - GitHub Pages auto-deploy (solo mode)
