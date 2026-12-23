# คำสั่งสำหรับ AI: deploy เกม Bang Rajan Slot บน Coolify

ทำตามลำดับ ตรวจผลของแต่ละขั้นก่อนไปขั้นถัดไป ชื่อเมนูที่เป็นภาษาอังกฤษคือชื่อในหน้า Coolify (อ้างอิงเอกสารเดือนธันวาคม 2026) ถ้าเวอร์ชันที่ใช้มีชื่อต่างไป ให้เลือกตัวที่ความหมายตรงกัน

## เป้าหมาย

เกมเปิดเล่นได้ที่ `https://<DOMAIN>` และผ่านทุกข้อในหัวข้อ "ตรวจผล"

## ข้อมูลของโปรเจกต์

| รายการ | ค่า |
|---|---|
| Repository | `Rabjob212/Bang-Rajan-slot` (private) |
| SSH URL | `git@github.com:Rabjob212/Bang-Rajan-slot.git` |
| Branch | `main` |
| ชนิด | เว็บ static: Vite 8, React 19, TypeScript |
| Base Directory | `/` |
| Install command | `npm ci` |
| Build command | `npm run build` |
| Publish Directory | `dist` |
| Port | `80` (Nginx ที่ Coolify สร้างให้) |
| Node | 22.12 ขึ้นไป |
| Backend, database, storage | ไม่มี |
| ตัวแปรที่เกมต้องใช้ | ไม่มี |

เกมมีหน้าเดียวและไม่มี client-side routing ข้อมูลผู้เล่นอยู่ใน localStorage ของเบราว์เซอร์ และเครดิตในเกมเป็นเครดิตทดลอง

## ถามผู้ใช้ก่อนเริ่ม

1. `<DOMAIN>` ที่จะใช้
2. Coolify server ตัวที่จะ deploy
3. ติดต่อเจ้าของ repo (GitHub: `Rabjob212`) ได้หรือไม่ เพราะขั้นที่ 1 ต้องให้เจ้าของ repo กดเอง

## ขั้นที่ 1: ให้ Coolify อ่าน repo ได้

ใช้ deploy key ซึ่งให้สิทธิ์อ่าน repo นี้ที่เดียว

1. ใน Coolify ไปที่ **Keys & Tokens > Private Keys > New private key** แล้วกด **Generate ED25519**
2. คัดลอกเฉพาะ **Public key** ห้ามส่งหรือแสดง private key ให้ใคร
3. ส่ง public key ให้เจ้าของ repo เพิ่มที่ GitHub: **Settings > Deploy keys > Add deploy key** โดยไม่ติ๊ก **Allow write access**
4. รอเจ้าของ repo ยืนยันว่าเพิ่มแล้ว

ทางเลือก: ใช้ GitHub App ถ้าเจ้าของ repo ติดตั้ง App ให้ได้ ข้อดีคือ auto deploy ใช้ได้โดยไม่ต้องตั้ง webhook เอง

## ขั้นที่ 2: สร้าง application

1. ใน project และ environment ที่ต้องการ กด **+ New** แล้วเลือก **Private Repository (with deploy key)**
2. เลือก server และ key จากขั้นที่ 1
3. ใส่ SSH URL จากตาราง ห้ามใช้ HTTPS URL
4. ตั้งค่า:
   - Branch: `main`
   - Build pack: **Nixpacks**
   - Output type หรือ Site type: **Static site** / **Static**
   - Base Directory: `/`
   - Publish Directory: `dist`
   - Port: `80`

ห้ามเลือก build pack ชื่อ **Static** เพราะตัวนั้นไม่รัน `npm run build` และ repo นี้ไม่มีโฟลเดอร์ `dist`

## ขั้นที่ 3: ตัวแปรตอน build

เพิ่มใน **Environment Variables** โดยให้ใช้ได้ตอน build:

```
NIXPACKS_NODE_VERSION=22
```

ห้ามตั้ง `NODE_ENV=production` ให้ใช้ตอน build เพราะ npm จะข้าม devDependencies ซึ่งมี Vite และ TypeScript อยู่ แล้ว build จะล้ม

## ขั้นที่ 4: โดเมนและ HTTPS

1. ตั้ง DNS record แบบ A ของ `<DOMAIN>` ให้ชี้ไปที่ IP ของ server
2. เปิด inbound TCP port 80 และ 443 ที่ server
3. ใน **Domains > Add domain** ใส่ Protocol `https` และ Domain `<DOMAIN>` เว้น Port กับ Path ว่างไว้

Coolify จะขอและต่ออายุใบรับรอง HTTPS เอง

## ขั้นที่ 5: deploy

กด **Deploy** แล้วดู log จนจบ ใน log ต้องมี:

- Node เวอร์ชัน 22.12 ขึ้นไป
- `npm ci` สำเร็จ
- `✓ built in` จาก Vite

## ตรวจผล

```bash
curl -sI https://<DOMAIN>/ | head -n 1
curl -s https://<DOMAIN>/ | grep -o "<title>.*</title>"
curl -sI https://<DOMAIN>/sounds/war.mp3
curl -sI https://<DOMAIN>/sprites/arenaWar.png
```

ผลที่ต้องได้:

- [ ] หน้าแรกตอบสถานะ 200
- [ ] title คือ `<title>บางระจัน</title>`
- [ ] `war.mp3` ตอบ 200 และ content-type เป็น `audio/mpeg`
- [ ] `arenaWar.png` ตอบ 200 และ content-type เป็น `image/png`
- [ ] เปิดในเบราว์เซอร์บนคอมพิวเตอร์แล้วเห็นวงล้อและสนามรบ กดหมุนแล้ววงล้อหมุนและมีเสียง
- [ ] Console ไม่มี error

เสียงจะเริ่มหลังผู้เล่นกดปุ่มครั้งแรกเท่านั้น เป็นข้อกำหนดของเบราว์เซอร์ ไม่ใช่ข้อผิดพลาด

## ขั้นที่ 6 (ไม่บังคับ): auto deploy เมื่อ push ขึ้น main

แบบ deploy key ต้องตั้ง webhook เอง:

1. เปิด **Advanced > Deployment > Auto deploy > Deploy on push (webhooks)**
2. ทำตาม https://coolify.io/docs/applications/deployments/manual-webhooks
3. ให้เจ้าของ repo เพิ่ม webhook ใน GitHub

## ถ้ามีปัญหา

| อาการ | วิธีแก้ |
|---|---|
| `Permission denied (publickey)` หรือ clone ไม่ได้ | ตรวจว่าเพิ่ม public key ใน repo แล้ว และใช้ SSH URL |
| Vite แจ้งว่า Node เวอร์ชันต่ำไป | ตรวจว่า `NIXPACKS_NODE_VERSION` ใช้ได้ตอน build ถ้าได้ 22 แต่ต่ำกว่า 22.12 ให้ลอง `24` |
| `tsc: not found` หรือ `vite: not found` | ลบ `NODE_ENV=production` ออกจากตอน build หรือใช้ install command `npm ci --include=dev` |
| หน้า 404 หรือหน้าเริ่มต้นของ Nginx | ตรวจว่า Site type เป็น Static และ Publish Directory เป็น `dist` |
| 502 หรือ 504 | ตรวจว่า port เป็น `80` |
| ใบรับรอง HTTPS ไม่ออก | ตรวจว่า DNS ชี้มาถึง server แล้ว และ port 80 กับ 443 เปิดจากภายนอก แล้ว deploy ใหม่ |

## ข้อห้าม

- ห้ามแก้โค้ดหรือ push ขึ้น repo ถ้า build ไม่ผ่านตามตารางด้านบน ให้หยุดแล้วส่ง log ให้ผู้ใช้
- ห้ามลบ `public/sounds/CREDITS.txt` เสียงสนามรบใช้สัญญาอนุญาต CC BY 4.0 ซึ่งต้องให้เครดิตเจ้าของ
- ห้ามแก้หรือลบ application อื่นใน Coolify
- ถ้าจะใช้ Coolify API แทนหน้าเว็บ ให้ตรวจชื่อ endpoint และ field จากเอกสาร API ของ Coolify เวอร์ชันนั้นก่อน อย่าเดา

## รายงานเมื่อเสร็จ

ส่งให้ผู้ใช้: URL ของเกม, commit ที่ deploy, ผลของแต่ละข้อใน "ตรวจผล" และข้อที่ยังไม่ได้ทำ
