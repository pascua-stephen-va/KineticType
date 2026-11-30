# Manual Firebase Setup Guide for KineticType (Free Spark Tier)

KineticType works offline/locally out of the box. Follow these steps whenever you are ready to connect your own Firebase project for **Google and Email/Password Sign-In**, **Cloud Progress Sync**, and the **Per-Difficulty Global Leaderboard**.

---

## 1. Create a Web App in Firebase Console
1. Open [Firebase Console](https://console.firebase.google.com/) and open or create your project (Spark / Free plan is plenty).
2. Click the **Web (`</>`)** icon under *Project Overview* to register a web app (e.g., `KineticType`).
3. Copy the 6 values from `firebaseConfig`:
   - `apiKey`
   - `authDomain`
   - `projectId`
   - `storageBucket`
   - `messagingSenderId`
   - `appId`

## 2. Enable Authentication Providers
Go to **Build → Authentication → Get Started → Sign-in method**:
1. **Google**: Click **Google** → toggle **Enable** → set your support email → **Save**.
2. **Email/Password**: Click **Email/Password** → toggle **Enable** (leave Email link optional) → **Save**.

## 3. Authorize Your Domains (Required for GitHub Pages)
Go to **Authentication → Settings → Authorized domains** → **Add domain**:
- Add your GitHub Pages domain (e.g., `your-username.github.io`) or custom domain.
- `localhost` is already authorized by default for local testing.

## 4. Create Firestore Database & Security Rules
1. Go to **Build → Firestore Database → Create database** → choose a region → start in **Production mode**.
2. Open the **Rules** tab, paste the contents of `firestore.rules` from this repository, and click **Publish**.
3. Create the composite index for the Global Leaderboard (or click the auto-generated link Firebase logs on first query):
   - Collection ID: `leaderboard`
   - Fields: `difficulty` (**Ascending**), `wpm` (**Descending**), `accuracy` (**Descending**)

## 5. Add Your Config to Local `.env` & GitHub Pages Secrets
### Local Development
Create a `.env` file in the project root (never commit `.env` to git):
```env
VITE_FIREBASE_API_KEY="your-api-key"
VITE_FIREBASE_AUTH_DOMAIN="your-project.firebaseapp.com"
VITE_FIREBASE_PROJECT_ID="your-project-id"
VITE_FIREBASE_STORAGE_BUCKET="your-project.firebasestorage.app"
VITE_FIREBASE_MESSAGING_SENDER_ID="123456789"
VITE_FIREBASE_APP_ID="1:123456789:web:abcdef"
```

### GitHub Pages Deployment
In your GitHub repository go to **Settings → Secrets and variables → Actions → New repository secret** and add the exact same 6 secret names (`VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`).
`.github/workflows/deploy.yml` is already wired to inject them automatically on build!
