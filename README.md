# ระบบประเมินตนเองและตรวจมาตรฐานคลินิกเวชกรรม ประจำปี (ต้นแบบ • เกณฑ์ R2)
**สำนักงานสาธารณสุขจังหวัดนครสวรรค์ (สสจ.นครสวรรค์)**

Full-stack TypeScript web application ออกแบบให้ทำงานบน **Cloudflare Free Tier** (Workers + D1 + Cron Triggers) + **Backblaze B2** (10 GB Free Tier, ไม่ต้องผูกบัตรเครดิต) และแยกชั้น Database Repository กับ Storage Abstraction อย่างชัดเจนเพื่อรองรับการย้ายขึ้น **On-Premise Linux / Docker** ในอนาคตโดยแทบไม่ต้องแก้ business logic

---

## สถาปัตยกรรมและเทคโนโลยี (Architecture & Portability)

- **Frontend:** React 19 + Vite + TypeScript + Tailwind CSS v4 (Thai-first UI แรงบันดาลใจจาก LINE MAN ใช้ฟอนต์ `LINE Seed Sans TH` / `IBM Plex Sans Thai` และใช้ `Sarabun` เฉพาะ `@media print` สำหรับพิมพ์รายงานราชการ A4)
- **Backend API:** Hono (`src/server/index.ts`) บน Cloudflare Workers (เสิร์ฟทั้ง `/api/*` และ Static Assets)
- **Database:** Drizzle ORM + Cloudflare D1 (`src/server/db/schema.ts`) โดยแยก query ทั้งหมดไว้ใน `src/server/repositories/` ผ่าน `AppDb` ทำให้สลับไปใช้ PostgreSQL / MySQL / SQLite (on-prem) ได้โดยแก้เฉพาะ driver ใน `src/server/db/index.ts`
- **Object Storage:** **Backblaze B2** (10 GB Free Tier, No Credit Card) ผ่าน S3-compatible API ด้วย `aws4fetch` ภายใต้ interface `StorageService` (`upload`, `getSignedUrl`, `delete`, `deleteMany`) ใน `src/server/services/storage.ts` — หากย้ายขึ้น On-Premise สามารถเปลี่ยนไปชี้ **MinIO** ได้ทันทีเพียงเปลี่ยน `B2_ENDPOINT` และ credentials
- **Client-Side Image Compression:** บีบอัดภาพด้วย HTML5 Canvas (`src/client/lib/imageCompression.ts` สูงสุด `1600px`, WebP/JPEG quality `0.78`) บนมือถือ/เบราว์เซอร์ก่อนอัปโหลด เพื่อประหยัดพื้นที่ใน 10 GB Free Tier
- **Security:** รหัสผ่านเจ้าหน้าที่เข้ารหัสด้วย Web Crypto PBKDF2-SHA256 + JWT (HMAC-SHA256) ใน `HttpOnly; SameSite=Lax` cookie พร้อม IP Rate Limiting บนระบบค้นหาคลินิกเดิม 3 ช่อง และหน้าเข้าสู่ระบบเจ้าหน้าที่
- **เกณฑ์การประเมิน R2:**
  - **ส่วนที่ 1:** ข้อมูลสถานพยาบาลครบ 12 หัวข้อ + ระบบเปิด-ปิดหมวดเฉพาะทางอัตโนมัติ (Smart Conditional Logic: เอกซเรย์ 1.10, Treatment 7, PV 8, ผ่าตัดเล็ก 9 & ข้อ 6.1(14))
  - **ส่วนที่ 2:** ฝั่งคลินิกเลือก `มีบริการ` / `ไม่มีบริการ` + ปุ่มแนบภาพประกอบรายหมวด (116 รายการ ครอบคลุมหมวดผู้ดำเนินการ และหมวด 1–9) ส่วนฝั่งเจ้าหน้าที่บันทึกผล `ถูกต้อง` / `ไม่ถูกต้อง` / `ไม่มีบริการ` เทียบกับผลปีก่อน (YoY)
  - **ส่วนที่ 3:** แบบประเมินความเสี่ยง **5×5 Matrix** (โอกาสที่จะเกิดความเสี่ยง 1–5 × ผลกระทบ 1–5) พร้อมตารางแปลผลและแผนเฝ้าระวังอัตโนมัติ (1–5 ตรวจประจำปี, 6–10 เฝ้าระวัง 3–6 เดือน, 12–15 เฝ้าระวัง 1–3 เดือน, 16–20 เฝ้าระวัง 1 เดือน, 25 จัดการทันที)
- **2-Year Data Retention:** เก็บข้อมูลปีงบประมาณปัจจุบันและปีก่อนหน้าไว้เทียบ YoY พร้อมระบบ Dry-Run Preview & Purge (เรียกผ่าน Cloudflare Cron Trigger `0 2 1 10 *` และปุ่มสำหรับ Admin) โดยคงทะเบียนคลินิกหลัก (`clinics`) ไว้ครบถ้วน

---

## การรันทดสอบในเครื่อง (Local Development)

```bash
npm install
cp .dev.vars.example .dev.vars   # (ทางเลือก) ใส่ Backblaze B2 key เพื่อเชื่อม B2 จริง ถ้าไม่ใส่ระบบจะใช้ dev memory fallback
npm run db:migrate:local
npm run db:seed:local
npm run dev
```

### บัญชีและข้อมูลทดสอบ (Seed Data)
- **Admin (มีแท็บจัดการ 2-Year Data Retention):** `admin` / `ssj2569!`
- **Inspector (พนักงานเจ้าหน้าที่):** `inspector1` / `ssj2569!`
- **ตัวอย่างคลินิกที่เคยประเมินแล้ว (3-Field Lookup):**
  - คลินิกเวชกรรมตาคลีเฮลท์แคร์: `60101000367` / `60102000367` / `0864400303`
  - คลินิกเวชกรรมปากน้ำโพการแพทย์: `60101000165` / `60102000165` / `0815330101`

---

## คู่มือสำหรับผู้ที่ Fork ไป Deploy ด้วยบัญชีของตัวเอง (GitHub + Cloudflare + Backblaze B2)

Repo นี้จัดเตรียมให้ **Fork-ready** (ไม่มี `database_id` หรือ secret ของเจ้าของเดิมผูกติดอยู่) สามารถทำตาม 4 ขั้นตอนนี้เพื่อขึ้นระบบด้วยบัญชีของตัวเองได้ทันที:

### ขั้นที่ 1: Fork และ Clone Repository
1. กด **Fork** จากหน้า GitHub Repository นี้ไปยังบัญชี GitHub ของคุณ
2. Clone ลงเครื่องและติดตั้ง dependencies:
   ```bash
   git clone https://github.com/<your-username>/nakhonsawan-clinic-inspection.git
   cd nakhonsawan-clinic-inspection
   npm install
   ```

### ขั้นที่ 2: ตั้งค่า Backblaze B2 (10 GB Free Tier, ไม่ต้องผูกบัตร)
1. สมัครและเข้าสู่ระบบ [Backblaze B2](https://www.backblaze.com/cloud-storage)
2. สร้าง Bucket แบบ **Private** (เช่น `nakhonsawan-clinic-photos`) และจดค่า **S3 Endpoint** ของ Bucket (เช่น `https://s3.us-west-004.backblazeb2.com`)
3. ไปที่ **Application Keys → Add a New Application Key**:
   - จำกัดสิทธิ์เฉพาะ Bucket ที่สร้าง (`Read and Write`)
   - จดค่า **`keyID`** (`B2_KEY_ID`) และ **`applicationKey`** (`B2_APPLICATION_KEY`)
4. ตั้งค่า **CORS Rules** ของ Bucket เพื่อให้เบราว์เซอร์แสดงภาพจาก Presigned URL ได้โดยตรง:
   - ในหน้า Buckets → กด **CORS Rules** → อนุญาต `s3_get` (และ `s3_head`) จากโดเมนเว็บของคุณ (เช่น `https://<your-worker>.workers.dev` หรือ Custom Domain)

### ขั้นที่ 3: สร้าง Cloudflare D1 และตั้งค่า `wrangler.jsonc`
1. ล็อกอิน Wrangler ด้วยบัญชี Cloudflare ของคุณ:
   ```bash
   npx wrangler login
   ```
2. สร้างฐานข้อมูล D1:
   ```bash
   npx wrangler d1 create clinic-inspection-db
   ```
3. นำค่า `database_id` ที่ได้ไปแทนที่ `"00000000-0000-0000-0000-000000000000"` ใน `wrangler.jsonc` พร้อมอัปเดต `B2_ENDPOINT`, `B2_REGION`, `B2_BUCKET_NAME` และเปลี่ยน `APP_ENV` เป็น `"production"` (ตอนขึ้นใช้งานจริง)
4. ตั้งค่า Secrets บน Cloudflare Workers (ห้ามใส่ secret ลงใน `wrangler.jsonc`):
   ```bash
   npx wrangler secret put B2_KEY_ID
   npx wrangler secret put B2_APPLICATION_KEY
   npx wrangler secret put JWT_SECRET
   ```

### ขั้นที่ 4: รัน Migration, Seed และ Deploy
```bash
npm run db:migrate:remote
npm run db:seed:remote    # (เลือกใช้เมื่อต้องการลงข้อมูลตัวอย่าง + บัญชี admin เริ่มต้น)
npm run deploy
```

> **หมายเหตุด้านความปลอดภัยก่อนใช้งานจริง:** หลัง seed ข้อมูลเริ่มต้น ควรเปลี่ยนรหัสผ่านบัญชี `admin` / `inspector` และลบข้อมูลคลินิกตัวอย่างออก หรือปรับแก้ไฟล์ `src/server/db/seed-sql.ts` ให้เหลือเฉพาะบัญชีเจ้าหน้าที่จริงและ Template `tpl_medical_clinic_r2`
