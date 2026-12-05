import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';

interface CopyBlockProps {
  title: string;
  code: string;
}

const CopyBlock: React.FC<CopyBlockProps> = ({ title, code }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="mt-3 overflow-hidden rounded-lg border border-slate-800 bg-[#0B0F19]">
      <div className="flex items-center justify-between border-b border-slate-800 px-3 py-2">
        <span className="text-xs font-medium text-slate-400">{title}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex min-h-[32px] items-center gap-1.5 rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-slate-800"
        >
          {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? 'Tersalin' : 'Salin'}
        </button>
      </div>
      <pre className="overflow-x-auto p-3 text-xs leading-relaxed text-slate-300 font-mono-num">
        <code>{code}</code>
      </pre>
    </div>
  );
};

export const GitHubGuideView: React.FC = () => {
  const [method, setMethod] = useState<'apk-actions' | 'pwa-pages'>('apk-actions');

  const workflowCode = `name: Build Android APK (GogoScout)

on:
  push:
    branches: [ main ]
  workflow_dispatch:

jobs:
  build-apk:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '22'
      - uses: actions/setup-java@v4
        with:
          distribution: temurin
          java-version: '21'
      - run: npm install --legacy-peer-deps && npm run build
      - run: |
          npm install --legacy-peer-deps @capacitor/core @capacitor/cli @capacitor/android
          npx cap add android
          npx cap sync android
      - working-directory: android
        run: chmod +x gradlew && ./gradlew assembleDebug
      - uses: actions/upload-artifact@v4
        with:
          name: GogoScout-MagicChess-APK
          path: android/app/build/outputs/apk/debug/app-debug.apk`;

  const gitCommands = `git init
git add .
git commit -m "Rilis awal aplikasi prediksi Magic Chess Go Go"
git branch -M main
git remote add origin https://github.com/USERNAME_ANDA/gogoscout-mcgg.git
git push -u origin main`;

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-800 pb-6 md:flex-row md:items-end">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-100 md:text-3xl text-balance">
            Panduan Lengkap Membuat & Build APK di GitHub untuk Pemula
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-400">
            Proyek GogoScout sudah dilengkapi konfigurasi PWA dan GitHub Actions
            (<code className="text-amber-300">.github/workflows/build-apk.yml</code>). Anda bisa
            langsung menghasilkan file <code className="text-amber-300">.apk</code> Android secara
            otomatis di cloud GitHub tanpa perlu menginstall Android Studio di laptop.
          </p>
        </div>

        <div className="flex items-center gap-1 self-start rounded-lg border border-slate-800 bg-[#111827] p-1">
          <button
            type="button"
            onClick={() => setMethod('apk-actions')}
            className={`min-h-[40px] rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              method === 'apk-actions'
                ? 'bg-amber-500 text-slate-950 font-semibold'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            Cara Build File .APK (GitHub Actions)
          </button>
          <button
            type="button"
            onClick={() => setMethod('pwa-pages')}
            className={`min-h-[40px] rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              method === 'pwa-pages'
                ? 'bg-amber-500 text-slate-950 font-semibold'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            Cara Install Instan (GitHub Pages)
          </button>
        </div>
      </div>

      {method === 'apk-actions' ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-xl border border-slate-800 bg-[#111827] p-5">
            <h2 className="font-display text-base font-semibold text-slate-100">
              01. Buat Akun & Repository Baru di GitHub
            </h2>
            <ol className="mt-3 space-y-2.5 text-sm leading-relaxed text-slate-300">
              <li>1. Buka <strong className="text-slate-100">github.com</strong> lalu daftar akun gratis (Sign Up) atau login.</li>
              <li>2. Klik tombol <strong className="text-slate-100">+</strong> di pojok kanan atas, lalu pilih <strong className="text-slate-100">New repository</strong>.</li>
              <li>3. Isi <strong className="text-slate-100">Repository name</strong> misalnya <code className="text-amber-300">gogoscout-mcgg</code>.</li>
              <li>4. Pilih <strong className="text-slate-100">Public</strong> (agar kuota GitHub Actions gratis tidak terbatas), lalu klik <strong className="text-slate-100">Create repository</strong>.</li>
            </ol>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#111827] p-5">
            <h2 className="font-display text-base font-semibold text-slate-100">
              02. Upload Kode Proyek ke GitHub
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">
              <strong className="text-slate-100">Tanpa Terminal (Pemula):</strong> Download/export kode proyek ini sebagai ZIP, ekstrak di folder komputer/HP, lalu di halaman repo GitHub klik <strong className="text-slate-100">uploading an existing file</strong> dan seret semua isi folder (termasuk folder <code className="text-amber-300">.github</code>) lalu klik <strong className="text-slate-100">Commit changes</strong>.
            </p>
            <p className="mt-3 text-xs text-slate-400">
              Atau jika menggunakan Git di terminal komputer:
            </p>
            <CopyBlock title="Perintah Git CLI" code={gitCommands} />
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#111827] p-5">
            <h2 className="font-display text-base font-semibold text-slate-100">
              03. Pastikan File Workflow APK Ada di Repo
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">
              File <code className="text-amber-300">.github/workflows/build-apk.yml</code> sudah dibuat otomatis di proyek ini. Jika Anda mengupload manual dan folder tersembunyi <code className="text-amber-300">.github</code> tidak ikut terupload, buat file baru bernama <code className="text-amber-300">.github/workflows/build-apk.yml</code> langsung di GitHub (klik Add file → Create new file) lalu tempel kode berikut:
            </p>
            <CopyBlock title=".github/workflows/build-apk.yml" code={workflowCode} />
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#111827] p-5">
            <h2 className="font-display text-base font-semibold text-slate-100">
              04. Jalankan Build & Download File .APK
            </h2>
            <ol className="mt-3 space-y-2.5 text-sm leading-relaxed text-slate-300">
              <li>1. Di halaman repository GitHub Anda, klik tab <strong className="text-slate-100">Actions</strong> di bagian atas.</li>
              <li>2. Klik workflow <strong className="text-slate-100">Build Android APK (GogoScout)</strong> di sebelah kiri.</li>
              <li>3. Jika belum berjalan otomatis, klik <strong className="text-slate-100">Run workflow</strong> lalu tunggu 3–5 menit hingga muncul centang hijau.</li>
              <li>4. Klik hasil build yang sudah hijau, gulir ke bawah ke bagian <strong className="text-slate-100">Artifacts</strong>, lalu klik <strong className="text-amber-300">GogoScout-MagicChess-APK</strong> untuk mengunduh file <code className="text-amber-300">app-debug.apk</code>.</li>
              <li>5. Kirim file <code className="text-amber-300">.apk</code> ke HP Android Anda dan install (izinkan sumber tidak dikenal jika diminta).</li>
            </ol>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-xl border border-slate-800 bg-[#111827] p-5">
            <h2 className="font-display text-base font-semibold text-slate-100">
              01. Aktifkan GitHub Pages (Hosting Gratis)
            </h2>
            <ol className="mt-3 space-y-2.5 text-sm leading-relaxed text-slate-300">
              <li>1. Setelah kode diupload ke GitHub, buka menu <strong className="text-slate-100">Settings</strong> di repository Anda.</li>
              <li>2. Di menu kiri, pilih <strong className="text-slate-100">Pages</strong>.</li>
              <li>3. Pada bagian <strong className="text-slate-100">Build and deployment → Source</strong>, pilih <strong className="text-slate-100">GitHub Actions</strong> (atau gunakan workflow Vite deploy).</li>
              <li>4. Anda akan mendapat link resmi berawalan <code className="text-amber-300">https://username.github.io/gogoscout-mcgg/</code>.</li>
            </ol>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#111827] p-5">
            <h2 className="font-display text-base font-semibold text-slate-100">
              02. Pasang Langsung di HP Android Tanpa Build APK
            </h2>
            <ol className="mt-3 space-y-2.5 text-sm leading-relaxed text-slate-300">
              <li>1. Buka link GitHub Pages (atau link aplikasi ini) menggunakan <strong className="text-slate-100">Google Chrome</strong> di HP Android.</li>
              <li>2. Ketuk tombol <strong className="text-amber-300">Install ke HP</strong> yang muncul di layar, atau buka menu titik tiga Chrome → <strong className="text-slate-100">Tambahkan ke layar utama / Install app</strong>.</li>
              <li>3. Ikon GogoScout akan muncul di menu aplikasi HP Anda dan berjalan layar penuh tanpa bilah browser, bahkan saat offline!</li>
            </ol>
          </div>
        </div>
      )}
    </div>
  );
};
