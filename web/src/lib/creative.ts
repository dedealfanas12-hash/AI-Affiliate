// Saran gaya video menurut kategori (dari brief). AI tetap bebas memilih; ini hanya petunjuk.
const STYLES: [RegExp, string][] = [
  [/elektronik|gadget|\bhp\b|laptop|audio|kamera/i, 'demonstrasi dan review'],
  [/fashion|pakaian|baju|\btas\b|sepatu|hijab/i, 'showcase dan model virtual'],
  [/kecantikan|skincare|makeup|kosmetik|perawatan/i, 'tutorial dan demonstrasi'],
  [/rumah|dapur|furnitur|kebersihan|peralatan/i, 'problem-solution'],
  [/makanan|minuman|snack|kuliner/i, 'cinematic'],
  [/olahraga|fitness|sepeda|\bgym\b/i, 'demonstrasi penggunaan'],
]
export function styleHint(category: string | null): string {
  return STYLES.find(([re]) => re.test(category ?? ''))?.[1] ?? 'bebas, pilih yang paling cocok dengan data produk'
}

// Penanda frasa yang sering berisiko melanggar kebijakan platform. Hanya peringatan, bukan penyaring otomatis.
const RISKY: [RegExp, string][] = [
  [/\bterbaik\b|nomor\s*1|\bno\.?\s*1\b/i, 'klaim superlatif ("terbaik", "nomor 1")'],
  [/dijamin|garansi\s+uang\s+kembali|pasti\s+(berhasil|sembuh|putih|langsing)/i, 'janji hasil'],
  [/100\s*%/, 'klaim 100%'],
  [/sembuh|menyembuhkan|\bobat\b|terapi/i, 'klaim kesehatan/medis'],
  [/instan|dalam\s+\d+\s+(hari|jam|menit)/i, 'klaim hasil cepat'],
  [/permanen/i, 'klaim permanen'],
  [/diskon|promo|gratis\s+ongkir|stok\s+terbatas/i, 'klaim harga/promo (pastikan benar)'],
]
export const claimWarnings = (text: string): string[] => RISKY.filter(([re]) => re.test(text)).map(([, m]) => m)
