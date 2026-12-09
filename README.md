# 🏋️‍♂️ GYMLOG

A minimal, offline-first, and highly customizable gym tracker built for serious lifters. 

Designed with a "Toji-style" aesthetic and programmed to handle real-world gym scenarios (mixed units, machine levels, and hip-safe exercises). 

🌐 **Live Demo:** [(https://gymlog-tracker.vercel.app)](https://gymlog-tracker.vercel.app/)

---

## ✨ Features

*   🧠 **Muscle Heatmap Dashboard:** Interactive grid that lights up neon green when you train specific muscle groups during the week.
*   🏋️ **1,324+ Exercise Library:** Dynamic search and pagination to find exercises with animated GIFs (fetched directly from open-source datasets).
*   ⏱️ **Dual Rest Timers:** Separate timers for intra-set rest (e.g., 90s) and inter-exercise rest (e.g., 180s). Includes continuous vibration and audio alarms that route to your headphones.
*   📊 **Advanced Progress Charts:** Filter your total lifting volume by Session, Weekly, Monthly, Yearly, or All Time.
*   ⚖️ **Smart Weight Input (Snapshot):** Support for KG, LBS, and raw machine levels (e.g., "Lvl 12"). Data is snapshotted, so changing your global unit settings won't corrupt past history.
*   📴 **100% Offline-Ready (PWA):** Installable directly to your Android/iOS home screen. Your workout logs are saved locally in IndexedDB/LocalStorage.
*   📝 **Body Journal:** Track pain levels, injuries, and notes to ensure safe recovery.
*   💾 **Backup & Restore:** Export your entire workout history as a JSON file for safe keeping.

---

## 🛠️ Tech Stack

*   **Framework:** React.js + Vite
*   **Language:** TypeScript (TSX)
*   **Styling:** Tailwind CSS & Lucide React (Icons)
*   **State/Storage:** LocalStorage & IndexedDB (Zero backend required)
*   **PWA:** Vite PWA / Workbox
*   **Data Parsing:** Papaparse
*   **Deployment:** Vercel

---
