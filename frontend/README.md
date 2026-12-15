# OrbitHR Frontend

React, TypeScript និង Vite ប្រើ Laravel ជា API។ រត់ពាក្យបញ្ជាខាងក្រោមក្នុងថត `frontend`។

## ចាប់ផ្ដើមនៅលើម៉ាស៊ីន

```powershell
npm ci
if (!(Test-Path .env)) { Copy-Item .env.example .env }
npm run dev
```

បើក Laravel ក្នុង Terminal មួយទៀត ដោយរត់ `php artisan serve` ក្នុងថត `backend`។ បើក URL ដែល Vite បង្ហាញ។ ជាធម្មតា URL គឺ `http://localhost:5173`។

## ការកំណត់ក្នុង .env

| ឈ្មោះ | តម្លៃដើម | មុខងារ |
| --- | --- | --- |
| `VITE_API_BASE_URL` | `/api` | ផ្លូវ API ដែលកម្មវិធីក្នុង browser ប្រើ |
| `VITE_DEFAULT_LANGUAGE` | `km` | ភាសាពេលចូលលើកដំបូង។ ជ្រើស `km` ឬ `en`។ ការជ្រើសភាសាដែលបានរក្សាទុកមានអាទិភាព |
| `API_PROXY_TARGET` | `http://127.0.0.1:8000` | អាសយដ្ឋាន Laravel សម្រាប់ Vite proxy។ កុំបន្ថែម `/api` នៅខាងចុង |
| `DEV_PORT` | `5173` | ច្រកសម្រាប់ Vite development server |

បើ Laravel ប្ដូរច្រកទៅ 8001 សូមប្ដូរ `API_PROXY_TARGET=http://127.0.0.1:8001` ហើយរក្សា `VITE_API_BASE_URL=/api`។ Vite បញ្ជូនសំណើ `/api/session` ទៅ Laravel ជាមួយ session cookie។

ក្រោយកែ `.env` ចាប់ផ្ដើម Vite ឡើងវិញ។ តម្លៃ `VITE_*` នឹងបញ្ចូលក្នុង JavaScript ពេល build។ រក្សាពាក្យសម្ងាត់ និងការកំណត់ PostgreSQL ក្នុង `backend/.env` ប៉ុណ្ណោះ។

## រចនាសម្ព័ន្ធ src

- `main.tsx` ចាប់ផ្ដើម React និងផ្ទុក CSS តាមលំដាប់ក្នុង `styles/index.css`។
- `App.tsx` ពិនិត្យ session និងបង្ហាញទំព័រចូលគណនី ផ្ទាំងគ្រប់គ្រង ឬផ្ទាំងបុគ្គលិក។
- `features/` រៀបចំទំព័រ និងបែបបទតាមមុខងារ។
- `layouts/` គ្រប់គ្រងម៉ឺនុយ ទំព័រការងារ និងប្រអប់បញ្ចូលទិន្នន័យ។
- `components/` និង `hooks/` ផ្ទុកកូដដែលប្រើរួមគ្នា។
- `api/client.ts` ផ្ញើសំណើទៅ Laravel និងភ្ជាប់ CSRF token។
- `config/`, `i18n/`, `types/`, `utils/` និង `styles/` ផ្ទុកការកំណត់ ការបកប្រែ ប្រភេទទិន្នន័យ មុខងារជំនួយ និង CSS។

ប្រើ `@/` ជំនួសផ្លូវពី `src/` ដូចជា `import { api } from '@/api/client'`។

## ពិនិត្យ និង build

```powershell
npm run lint
npm run build
```

Laravel អាចបង្ហាញកម្មវិធីដែល build រួចពី `frontend/dist`។ ពេលដាក់ប្រើជាក់ស្ដែង ត្រូវឱ្យម៉ាស៊ីនមេបញ្ជូនសំណើ `/api` ទៅ Laravel។
