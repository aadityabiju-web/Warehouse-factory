# Warehouse PO & Packaging Hub

A free-to-run white-label warehousing, PO intake, factory packaging, calendar, and lump-sum payment tracker designed for **GitHub + Vercel + Supabase**.

## Step-by-Step Setup (10 Minutes, ₹0 Cost)

### Step 1: Set up Supabase (Database + PDF Storage)
1. Go to [supabase.com](https://supabase.com) and click **New Project** (Free plan).
2. Once the project is ready, open **SQL Editor** in the left menu and click **New Query**.
3. Open `supabase/schema.sql` from this folder, copy everything inside it, paste it into the SQL Editor, and click **Run**.
   - This automatically creates your tables, adds your starter partners (**Kyari**, **TrustBasket**, **Blinkit**), adds your pack sizes (`250 ml`, `450 gm`, `1 kg`, `2 kg`, `5 kg`, `10 kg`, `25 kg`, `Pieces / Box`), sets the Factory PIN to `4321`, and creates the `po-pdfs` storage folder.
4. Go to **Project Settings → API** and copy these two values (keep them handy for Step 3):
   - **Project URL**
   - **anon public** key

### Step 2: Upload Code to GitHub
1. Create a new private repository on [github.com](https://github.com) (for example, `warehouse-po-hub`).
2. Unzip `warehouse-po-hub.zip` on your computer and upload all files inside `warehouse-po-hub/` to that GitHub repository (either via GitHub Desktop, `git push`, or "uploading an existing file" on GitHub).

### Step 3: Deploy Live on Vercel
1. Go to [vercel.com](https://vercel.com), click **Add New → Project**, and import your `warehouse-po-hub` GitHub repository.
2. Open the **Environment Variables** section and add these two variables using the values from Step 1:
   - `VITE_SUPABASE_URL` = your Supabase Project URL
   - `VITE_SUPABASE_ANON_KEY` = your Supabase anon public key
3. Click **Deploy**.
4. In about 60 seconds, Vercel gives you your live link (e.g., `https://warehouse-po-hub.vercel.app`).

### Step 4: Share the Two Links
- **Management Dashboard:** `https://your-app.vercel.app/`
  - Upload PO PDFs, manage partner tabs, release POs from the 24-hour buffer, track the calendar, log lump-sum payments, and edit settings.
- **Factory Floor Screen (for Packaging Staff):** `https://your-app.vercel.app/factory`
  - Open this link on the factory phone/tablet and add it to the home screen.
  - Staff only see the big daily packing cards and one-tap **DONE** buttons protected by the **4-digit PIN (`4321`)**. Prices, payments, and admin controls are hidden.

## Default PINs (Change Anytime in Settings)
- **Factory Approval PIN:** `4321`
- **Admin Delete / Settings PIN:** `9999`

## Built-In Free Tier Protection
- `vercel.json` includes a tiny daily ping (`/api/keepalive`) so your Supabase free database never pauses due to 7 days of inactivity.
- PDF reading runs 100% inside your browser (no paid AI APIs, no rate limits, and your POs stay private).
