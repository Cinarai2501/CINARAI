import { isValidUsername, normalizeUsername } from '@/lib/auth/username';

export type TeacherAccountView = 'menu' | 'profile' | 'settings' | 'help';

export const ACCOUNT_MENU_VIEWS = {
  profile: 'profile',
  settings: 'settings',
  help: 'help',
} as const satisfies Record<'profile' | 'settings' | 'help', TeacherAccountView>;

export type HelpCategory =
  | 'Memulai penggunaan CINARAI'
  | 'Mengelola data siswa'
  | 'Modul pembelajaran dan komik'
  | 'Memantau progres belajar'
  | 'Analitik AI'
  | 'Laporan pembelajaran'
  | 'Login dan akun';

export interface HelpQuestion {
  category: HelpCategory;
  question: string;
  answer: string;
  steps?: string[];
}

export const TEACHER_HELP_QUESTIONS: HelpQuestion[] = [
  {
    category: 'Memulai penggunaan CINARAI',
    question: 'Bagaimana mulai menggunakan dashboard guru?',
    answer: 'Masuk menggunakan akun guru yang sudah dibuat oleh administrator. Gunakan navigasi bawah untuk membuka Beranda, Siswa, Modul, Analitik AI, dan Akun.',
    steps: ['Masuk ke CINARAI dengan akun guru.', 'Pilih salah satu menu pada navigasi bawah.', 'Kembali ke Beranda melalui menu Beranda kapan saja.'],
  },
  {
    category: 'Mengelola data siswa',
    question: 'Bagaimana melihat detail seorang siswa?',
    answer: 'Buka menu Siswa, cari atau urutkan daftar, lalu pilih kartu siswa. Detail menampilkan profil, progres komik, evaluasi, refleksi, dan aktivitas yang tersedia.',
    steps: ['Pilih Siswa pada navigasi bawah.', 'Gunakan pencarian atau pengurutan jika diperlukan.', 'Pilih siswa untuk membuka detailnya.'],
  },
  {
    category: 'Mengelola data siswa',
    question: 'Apakah saya dapat mengubah data akun siswa dari dashboard?',
    answer: 'Dashboard guru menyediakan akses untuk melihat data siswa. Perubahan data akun siswa tidak tersedia dari halaman ini.',
  },
  {
    category: 'Modul pembelajaran dan komik',
    question: 'Di mana saya menemukan modul dan komik pembelajaran?',
    answer: 'Buka menu Modul pada navigasi bawah untuk melihat modul dan komik yang tersedia beserta ringkasan progres kelas.',
    steps: ['Pilih Modul pada navigasi bawah.', 'Telusuri daftar modul dan komik yang tersedia.', 'Buka komik untuk melihat ringkasan progres kelasnya.'],
  },
  {
    category: 'Memantau progres belajar',
    question: 'Bagaimana membaca progres siswa?',
    answer: 'Pilih siswa dari menu Siswa. Bagian Progress merangkum persentase, status komik, dan tahap terakhir yang tercatat. Data mengikuti aktivitas yang tersimpan di CINARAI.',
    steps: ['Buka Siswa dan pilih nama siswa.', 'Lihat bagian Semua Komik pada detail siswa.', 'Periksa persentase, status, dan tahap terakhir yang tercatat.'],
  },
  {
    category: 'Analitik AI',
    question: 'Bagaimana menjalankan Analisis Kelas?',
    answer: 'Buka Analitik AI, pilih tab Analisis Kelas, lalu tekan tombol analisis. Rekomendasi hanya muncul jika layanan AI berhasil mengembalikan hasil.',
    steps: ['Pilih Analitik AI pada navigasi bawah.', 'Pastikan tab Analisis Kelas aktif.', 'Tekan Analisis Kelas dan tunggu hasilnya.'],
  },
  {
    category: 'Analitik AI',
    question: 'Bagaimana menjalankan Analisis Siswa?',
    answer: 'Buka detail siswa dari menu Siswa, lalu tekan Analisis pada bagian Analisis Siswa. Hasil didasarkan pada progres, refleksi, dan aktivitas yang tersedia.',
    steps: ['Buka Siswa dan pilih seorang siswa.', 'Gulir ke bagian Analisis Siswa.', 'Tekan Analisis untuk meminta rekomendasi berdasarkan data yang tersedia.'],
  },
  {
    category: 'Laporan pembelajaran',
    question: 'Bagaimana melihat atau mengunduh laporan?',
    answer: 'Buka Akun Guru lalu pilih Laporan Pembelajaran. Di detail siswa, tombol Unduh PDF membuat laporan untuk siswa yang sedang dibuka.',
    steps: ['Buka Akun Guru lalu pilih Laporan Pembelajaran untuk laporan kelas.', 'Atau buka detail seorang siswa.', 'Tekan Unduh PDF untuk membuat laporan siswa tersebut.'],
  },
  {
    category: 'Login dan akun',
    question: 'Apa yang harus dilakukan jika lupa password?',
    answer: 'Keluar dari akun dan gunakan fitur Lupa Password pada halaman masuk untuk menerima tautan pemulihan melalui email.',
    steps: ['Kembali ke halaman masuk dan pilih Lupa Password.', 'Masukkan email akun.', 'Buka email pemulihan dan ikuti petunjuk Firebase.'],
  },
  {
    category: 'Login dan akun',
    question: 'Mengapa perubahan email belum langsung terlihat?',
    answer: 'Firebase mengirim tautan verifikasi ke alamat email baru. Perubahan baru berlaku setelah tautan tersebut dikonfirmasi dan sesi akun dimuat ulang.',
  },
];

export function filterTeacherHelpQuestions(
  questions: HelpQuestion[],
  search: string,
): HelpQuestion[] {
  const query = search.trim().toLocaleLowerCase('id-ID');
  if (!query) return questions;
  return questions.filter((item) =>
    `${item.category} ${item.question} ${item.answer} ${item.steps?.join(' ') ?? ''}`
      .toLocaleLowerCase('id-ID')
      .includes(query),
  );
}

export function validateTeacherUsername(value: string): string {
  const normalized = normalizeUsername(value);
  if (normalized.length < 3 || normalized.length > 24 || !isValidUsername(normalized)) {
    throw new Error('Username harus 3–24 karakter: huruf kecil, angka, titik, garis bawah, atau tanda hubung.');
  }
  return normalized;
}

export function toggleTeacherHelpQuestion(
  currentQuestion: string | null,
  selectedQuestion: string,
): string | null {
  return currentQuestion === selectedQuestion ? null : selectedQuestion;
}

export function normalizeTeacherPhoneNumber(value: string): string {
  const compact = value.trim().replace(/[\s()-]/g, '');
  if (!compact) return '';
  const international = compact.startsWith('0')
    ? `+62${compact.slice(1)}`
    : compact.startsWith('62')
      ? `+${compact}`
      : compact;
  if (!/^\+[1-9]\d{7,14}$/.test(international)) {
    throw new Error('Masukkan nomor telepon internasional yang valid, misalnya +6281234567890.');
  }
  return international;
}

export function validatePasswordChange(password: string, confirmation: string): void {
  if (password.length < 8) throw new Error('Password baru minimal 8 karakter.');
  if (password !== confirmation) throw new Error('Konfirmasi password baru tidak sama.');
}

export function validateEmailAddress(email: string): string {
  const normalized = email.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
    throw new Error('Masukkan alamat email yang valid.');
  }
  return normalized;
}
