# ExamMaster Setup Guide

## ❌ Error: `ECONNREFUSED 127.0.0.1:27017`

This error means the backend cannot connect to MongoDB. You have two options:

---

## Option A — MongoDB Atlas (FREE Cloud, Recommended)

**No installation needed — works everywhere.**

### Step 1: Create a free Atlas account
1. Go to https://www.mongodb.com/atlas/database
2. Sign up free → Create a FREE cluster (M0 Sandbox)

### Step 2: Create a database user
1. Left sidebar → **Database Access**
2. **Add New Database User**
3. Choose **Password** auth → set a username and password → **Add User**

### Step 3: Allow network access
1. Left sidebar → **Network Access**
2. **Add IP Address** → **Allow Access from Anywhere** (`0.0.0.0/0`) → **Confirm**

### Step 4: Get your connection string
1. Go to **Clusters** → **Connect**
2. Choose **Drivers** → Driver: Node.js
3. Copy the connection string (looks like):
   ```
   mongodb+srv://myuser:mypassword@cluster0.xxxxx.mongodb.net/
   ```

### Step 5: Update `backend/.env`
Open `backend/.env` and replace the `MONGODB_URI` line:

```env
MONGODB_URI=mongodb+srv://myuser:mypassword@cluster0.xxxxx.mongodb.net/
DB_NAME=exammaster4
```

Replace `myuser`, `mypassword`, and `cluster0.xxxxx` with your actual values.

### Step 6: Restart the backend
```bash
cd backend
npm run dev
```

You should see: `✅ MongoDB Connected: cluster0.xxxxx.mongodb.net`

---

## Option B — Local MongoDB

**Requires MongoDB Community Server installed on your machine.**

### Install MongoDB Community Server
Download from: https://www.mongodb.com/try/download/community

- **Windows**: Run the installer → Install as a Windows Service (auto-starts)
- **Mac**: `brew install mongodb-community && brew services start mongodb-community`
- **Linux**: Follow https://www.mongodb.com/docs/manual/administration/install-on-linux/

### Verify MongoDB is running
```bash
mongosh
# Should connect and show a prompt
```

### Keep `backend/.env` as-is
```env
MONGODB_URI=mongodb://localhost:27017/
DB_NAME=exammaster4
```

### Start the backend
```bash
cd backend
npm run dev
```

---

## Running the Full Project

### Terminal 1 — Backend
```bash
cd output-project/backend
npm install
npm run dev
# Should print: ✅ MongoDB Connected
# Should print: 🚀 Port: 5000
```

### Terminal 2 — Frontend
```bash
cd output-project
npm install
npm run dev
# Opens at http://localhost:8080
```

---

## Common Errors

| Error | Fix |
|-------|-----|
| `ECONNREFUSED 127.0.0.1:27017` | MongoDB not running locally → use Atlas or start MongoDB service |
| `Authentication failed` | Wrong username/password in Atlas URI |
| `IP not whitelisted` | Atlas → Network Access → Add your IP or 0.0.0.0/0 |
| `querySrv ENOTFOUND` | Wrong cluster hostname in the URI |
| `CORS error in browser` | Make sure backend is running on port 5000 |
