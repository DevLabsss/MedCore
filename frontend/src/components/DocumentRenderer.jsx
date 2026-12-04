import { formatDate, formatDateTime, formatRupiah, calculateAge } from '../utils/format';

function Letterhead({ rs, meta }) {
  return (
    <div className="border-b-2 border-black pb-3 mb-4 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
      <div>
        <h2 className="text-[18px] font-semibold text-black tracking-tight">
          {rs?.nama_rs || 'RS Umum MedCore Utama'}
        </h2>
        <p className="text-[12px] text-black mt-0.5">
          {rs?.alamat_rs || 'Jl. Kesehatan Raya No. 88, Kota Bogor'}
        </p>
        <p className="text-[12px] text-black">
          Telp: {rs?.telepon_rs || '(0251) 8324-900'} · Email: {rs?.email_rs || 'sekretariat@medcore-hospital.id'}
        </p>
        <p className="text-[12px] text-black tabular-nums mt-0.5">
          Kode faskes: {rs?.kode_faskes || '3271045'}
        </p>
      </div>
      <div className="sm:text-right shrink-0">
        <span className="inline-block px-2 py-0.5 border border-black text-[12px] font-semibold text-black">
          Dokumen resmi rumah sakit
        </span>
        <p className="text-[12px] font-semibold text-black tabular-nums mt-1">{meta?.no_dokumen}</p>
        <p className="text-[12px] text-black">Terbit: {formatDate(meta?.created_at)}</p>
      </div>
    </div>
  );
}

function PatientBlock({ pasien, kunjungan }) {
  if (!pasien) return null;
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1 text-[12px] border border-black p-3 mb-4 text-black">
      <div>
        <span>No. rekam medis: </span>
        <strong className="tabular-nums">{pasien.no_rm}</strong>
      </div>
      <div>
        <span>NIK: </span>
        <strong className="tabular-nums">{pasien.nik}</strong>
      </div>
      <div>
        <span>Nama pasien: </span>
        <strong>{pasien.nama_pasien}</strong>
      </div>
      <div>
        <span>Usia / jenis kelamin: </span>
        <strong>
          {calculateAge(pasien.tgl_lahir)} / {pasien.jenis_kelamin === 'L' ? 'Laki-laki' : 'Perempuan'}
        </strong>
      </div>
      <div className="sm:col-span-2">
        <span>Alamat: </span>
        <span>{pasien.alamat || '-'}</span>
      </div>
      {kunjungan && (
        <>
          <div>
            <span>No. registrasi: </span>
            <strong className="tabular-nums">{kunjungan.no_registrasi || `#${kunjungan.id_kunjungan}`}</strong>
          </div>
          <div>
            <span>Poliklinik: </span>
            <strong>{kunjungan.nama_poli}</strong>
          </div>
        </>
      )}
    </div>
  );
}

function SignatureBlock({ rs, meta, roleTitle = 'Dokter pemeriksa', signerName, signerReg }) {
  const kota = rs?.kota_rs || 'Bogor';
  return (
    <div className="mt-8 pt-4 flex flex-col sm:flex-row justify-between items-start sm:items-end gap-6 text-[12px] text-black">
      <div className="max-w-xs leading-relaxed">
        <p className="font-semibold">Verifikasi sistem MedCore</p>
        <p>{rs?.footer_dokumen || 'Dokumen resmi diterbitkan melalui basis data terverifikasi RS.'}</p>
        <p className="tabular-nums mt-1">Ref: {meta?.no_dokumen}</p>
      </div>
      <div className="text-center min-w-[210px]">
        <p>
          {kota}, {formatDate(meta?.created_at || new Date().toISOString())}
        </p>
        <p className="font-semibold mt-0.5">{roleTitle},</p>
        <div className="h-16 border-b border-black my-2 flex items-end justify-center pb-1">
          <span className="text-[12px]">(Tanda tangan &amp; stempel)</span>
        </div>
        <p className="font-semibold">{signerName || '____________________________'}</p>
        {signerReg && <p className="text-[12px] tabular-nums">{signerReg}</p>}
      </div>
    </div>
  );
}

export default function DocumentRenderer({ dokumen }) {
  if (!dokumen) return null;
  const { meta, rs, pasien, kunjungan, dokter, rekam_medis, resep, pembayaran, rawat_inap, billing, parameter = {} } = dokumen;
  const jenis = meta?.jenis_dokumen;

  if (jenis === 'KWITANSI') {
    const paidNominal = Number(pembayaran?.jumlah_dibayar || pembayaran?.total_biaya || billing?.sudah_dibayar || 0);
    return (
      <div
        id="medcore-print-root"
        className="print-sheet-receipt bg-white border border-black p-5 max-w-[360px] mx-auto text-black text-[12px] tabular-nums"
      >
        <div className="text-center border-b border-dashed border-black pb-3 mb-3">
          <h2 className="font-semibold text-[14px]">{rs?.nama_rs || 'RS Umum MedCore Utama'}</h2>
          <p>{rs?.alamat_rs}</p>
          <p>Telp: {rs?.telepon_rs}</p>
          <p className="mt-2 font-semibold border-y border-black py-1">Kwitansi pembayaran sah</p>
        </div>
        <div className="space-y-1 mb-3">
          <div className="flex justify-between gap-2"><span>No. kwitansi:</span><strong>{meta?.no_dokumen}</strong></div>
          <div className="flex justify-between gap-2"><span>No. invoice:</span><span>{pembayaran?.no_invoice || '-'}</span></div>
          <div className="flex justify-between gap-2"><span>Tanggal:</span><span>{formatDateTime(pembayaran?.tgl_bayar || meta?.created_at)}</span></div>
          <div className="flex justify-between gap-2"><span>No. RM:</span><strong>{pasien?.no_rm}</strong></div>
          <div className="flex justify-between gap-2"><span>Pasien:</span><strong>{pasien?.nama_pasien}</strong></div>
          <div className="flex justify-between gap-2"><span>Poli / dokter:</span><span>{kunjungan?.nama_poli || '-'}</span></div>
        </div>
        {billing?.rincian && (
          <div className="border-t border-dashed border-black pt-2 mb-2 space-y-1">
            <div className="flex justify-between gap-2"><span>Konsultasi &amp; adm</span><span>{formatRupiah(billing.rincian.biaya_konsultasi)}</span></div>
            <div className="flex justify-between gap-2"><span>Tindakan medis</span><span>{formatRupiah(billing.rincian.biaya_tindakan)}</span></div>
            <div className="flex justify-between gap-2"><span>Farmasi / obat</span><span>{formatRupiah(billing.rincian.biaya_obat)}</span></div>
            {billing.rincian.biaya_rawat_inap > 0 && (
              <div className="flex justify-between gap-2"><span>Rawat inap</span><span>{formatRupiah(billing.rincian.biaya_rawat_inap)}</span></div>
            )}
          </div>
        )}
        <div className="border-y border-dashed border-black py-2 space-y-1">
          <div className="flex justify-between gap-2 font-semibold">
            <span>Total tagihan</span>
            <span>{formatRupiah(pembayaran?.total_biaya || billing?.total_tagihan || 0)}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span>Dibayar ({pembayaran?.metode || 'Tunai'})</span>
            <strong>{formatRupiah(paidNominal)}</strong>
          </div>
          {Number(pembayaran?.kembalian || 0) > 0 && (
            <div className="flex justify-between gap-2">
              <span>Kembalian</span>
              <span>{formatRupiah(pembayaran.kembalian)}</span>
            </div>
          )}
          <div className="flex justify-between gap-2">
            <span>Status</span>
            <strong>{pembayaran?.status || 'Lunas'}</strong>
          </div>
        </div>
        <div className="text-center mt-3 space-y-1">
          <p>Kasir: {pembayaran?.nama_kasir || meta?.pembuat || '-'}</p>
          <p className="pt-1">Terima kasih. Semoga lekas sembuh.</p>
        </div>
      </div>
    );
  }

  if (jenis === 'KARTU_PASIEN') {
    return (
      <div
        id="medcore-print-root"
        className="print-sheet-a4 max-w-[440px] mx-auto bg-white border-2 border-black text-black"
      >
        <div className="border-b-2 border-black px-5 py-3 flex items-center justify-between gap-3">
          <div>
            <h3 className="font-semibold text-[14px]">{rs?.nama_rs || 'RS Umum MedCore Utama'}</h3>
            <p className="text-[12px]">Kartu identitas berobat pasien</p>
          </div>
          <span className="border border-black px-2 py-0.5 text-[12px] font-semibold tabular-nums">
            {pasien?.no_rm}
          </span>
        </div>
        <div className="p-5 grid grid-cols-2 gap-3 text-[12px]">
          <div className="col-span-2">
            <span className="block">Nama lengkap pasien</span>
            <p className="text-[16px] font-semibold">{pasien?.nama_pasien}</p>
          </div>
          <div>
            <span className="block">NIK</span>
            <p className="font-semibold tabular-nums">{pasien?.nik}</p>
          </div>
          <div>
            <span className="block">Tanggal lahir / gender</span>
            <p className="font-semibold">{formatDate(pasien?.tgl_lahir)} ({pasien?.jenis_kelamin})</p>
          </div>
          <div>
            <span className="block">Golongan darah</span>
            <p className="font-semibold">{pasien?.gol_darah || '-'}</p>
          </div>
          <div>
            <span className="block">No. telepon</span>
            <p className="tabular-nums">{pasien?.no_hp || '-'}</p>
          </div>
          <div className="col-span-2 pt-2 border-t border-black flex justify-between">
            <span className="tabular-nums">No. dok: {meta?.no_dokumen}</span>
            <span>Bawa kartu ini setiap berobat</span>
          </div>
        </div>
      </div>
    );
  }

  if (jenis === 'LABEL_PASIEN') {
    return (
      <div
        id="medcore-print-root"
        className="print-sheet-a4 grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-[680px] mx-auto bg-white p-4 text-black"
      >
        {[1, 2, 3, 4].map((slot) => (
          <div key={slot} className="border border-black p-3 text-[12px] space-y-0.5">
            <div className="flex justify-between font-semibold border-b border-black pb-1">
              <span className="text-[14px] tabular-nums">{pasien?.no_rm}</span>
              <span>{pasien?.jenis_kelamin} / Gol: {pasien?.gol_darah}</span>
            </div>
            <p className="font-semibold text-[14px] pt-1">{pasien?.nama_pasien}</p>
            <p className="tabular-nums">NIK: {pasien?.nik}</p>
            <p>Tgl lahir: {formatDate(pasien?.tgl_lahir)} ({calculateAge(pasien?.tgl_lahir)})</p>
            {pasien?.alergi && <p className="font-semibold">Alergi: {pasien.alergi}</p>}
          </div>
        ))}
      </div>
    );
  }

  return (
    <div
      id="medcore-print-root"
      className="print-sheet-a4 bg-white border border-black p-6 sm:p-8 max-w-[800px] mx-auto text-black text-[14px] leading-relaxed"
    >
      <Letterhead rs={rs} meta={meta} />

      <div className="text-center mb-6">
        <h3 className="text-[16px] font-semibold underline underline-offset-4">
          {meta?.label_dokumen}
        </h3>
        <p className="text-[12px] tabular-nums mt-1">Nomor: {meta?.no_dokumen}</p>
      </div>

      <PatientBlock pasien={pasien} kunjungan={kunjungan} />

      {jenis === 'SURAT_SAKIT' && (
        <div className="space-y-4">
          <p>
            Yang bertanda tangan di bawah ini, Dokter pemeriksa pada <strong>{rs?.nama_rs}</strong>, menerangkan bahwa pasien tersebut di atas berdasarkan hasil pemeriksaan klinis pada tanggal <strong>{formatDate(kunjungan?.tgl_kunjungan)}</strong> sedang dalam kondisi sakit dan memerlukan istirahat selama{' '}
            <strong>{parameter.jumlah_hari || 2} hari</strong>, terhitung mulai tanggal{' '}
            <strong>{formatDate(parameter.mulai_tanggal || kunjungan?.tgl_kunjungan)}</strong>.
          </p>
          {rekam_medis?.tindakan && (
            <p className="text-[13px]">
              <strong>Tindakan / anjuran medis:</strong> {rekam_medis.tindakan}. {parameter.keterangan_tambahan || ''}
            </p>
          )}
          <p>Demikian surat keterangan sakit ini dibuat dengan sebenarnya untuk dapat dipergunakan sebagaimana mestinya.</p>
          <SignatureBlock rs={rs} meta={meta} roleTitle="Dokter pemeriksa" signerName={dokter?.nama_dokter} signerReg={dokter?.no_str} />
        </div>
      )}

      {jenis === 'SURAT_SEHAT' && (
        <div className="space-y-4">
          <p>
            Berdasarkan hasil pemeriksaan fisik dan tanda vital yang dilakukan di <strong>{rs?.nama_rs}</strong> pada tanggal{' '}
            <strong>{formatDate(kunjungan?.tgl_kunjungan)}</strong>, dengan rincian:
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-[12px] border border-black p-3">
            <div>Tekanan darah: <strong>{rekam_medis?.tekanan_darah || parameter.tekanan_darah || 'Normal'}</strong></div>
            <div>Suhu tubuh: <strong>{rekam_medis?.suhu_tubuh ? `${rekam_medis.suhu_tubuh} °C` : 'Normal'}</strong></div>
            <div>Berat badan: <strong>{rekam_medis?.berat_badan ? `${rekam_medis.berat_badan} kg` : '-'}</strong></div>
          </div>
          <p>
            Pasien dinyatakan dalam keadaan <strong>sehat jasmani</strong> pada saat pemeriksaan dilakukan. Surat keterangan ini diterbitkan untuk keperluan:{' '}
            <strong>{parameter.keperluan || 'Administrasi / Umum'}</strong>.
          </p>
          <SignatureBlock rs={rs} meta={meta} roleTitle="Dokter pemeriksa" signerName={dokter?.nama_dokter} signerReg={dokter?.no_str} />
        </div>
      )}

      {jenis === 'SURAT_RUJUKAN' && (
        <div className="space-y-3">
          <div className="text-[13px] space-y-1 mb-3">
            <p>Kepada Yth. Dokter spesialis / IGD,</p>
            <p className="font-semibold">{parameter.rs_tujuan || 'RS rujukan lanjutan'}</p>
            <p>Poli / bagian tujuan: <strong>{parameter.poli_tujuan || 'Spesialis terkait'}</strong></p>
          </div>
          <p>Mohon pemeriksaan, konsultasi, dan penatalaksanaan lebih lanjut terhadap pasien di atas dengan ringkasan klinis:</p>
          <div className="border border-black p-3 text-[13px] space-y-1.5">
            <div><strong>Keluhan utama:</strong> {kunjungan?.keluhan || '-'}</div>
            <div><strong>Diagnosa sementara / kerja:</strong> {rekam_medis?.diagnosa || '-'}</div>
            <div><strong>Tindakan yang telah diberikan:</strong> {rekam_medis?.tindakan || '-'}</div>
            <div><strong>Alasan rujukan:</strong> {parameter.alasan_rujukan || 'Memerlukan fasilitas pemeriksaan/penanganan spesialistik lanjutan.'}</div>
          </div>
          <SignatureBlock rs={rs} meta={meta} roleTitle="Dokter pengirim rujukan" signerName={dokter?.nama_dokter} signerReg={dokter?.no_str} />
        </div>
      )}

      {jenis === 'RESEP_OBAT' && (
        <div className="space-y-4">
          <div className="flex justify-between text-[12px]">
            <span>Nomor resep: <strong className="tabular-nums">{resep?.no_resep || `RSP-#${resep?.id_resep}`}</strong></span>
            <span>Status farmasi: <strong>{resep?.status_resep}</strong></span>
          </div>
          <table className="w-full text-left text-[12px] border-collapse border border-black">
            <thead>
              <tr className="border-b border-black">
                <th className="py-2 px-3 border-r border-black">R/ Nama obat</th>
                <th className="py-2 px-3 border-r border-black">Jumlah</th>
                <th className="py-2 px-3 border-r border-black">Dosis</th>
                <th className="py-2 px-3">Aturan pakai</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black">
              {(resep?.items || []).map((it) => (
                <tr key={it.id_detail}>
                  <td className="py-2 px-3 border-r border-black font-semibold">{it.nama_obat}</td>
                  <td className="py-2 px-3 border-r border-black tabular-nums">{it.jumlah} {it.satuan}</td>
                  <td className="py-2 px-3 border-r border-black">{it.dosis || '-'}</td>
                  <td className="py-2 px-3">{it.aturan_pakai}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <SignatureBlock rs={rs} meta={meta} roleTitle="Dokter penulis resep" signerName={dokter?.nama_dokter} signerReg={dokter?.no_str} />
        </div>
      )}

      {jenis === 'INVOICE' && billing && (
        <div className="space-y-4">
          <table className="w-full text-left text-[12px] border-collapse border border-black">
            <thead>
              <tr className="border-b border-black">
                <th className="py-2 px-3 border-r border-black">Komponen tagihan layanan</th>
                <th className="py-2 px-3 border-r border-black">Keterangan</th>
                <th className="py-2 px-3 text-right">Subtotal (Rp)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black">
              <tr>
                <td className="py-2 px-3 border-r border-black font-semibold">Administrasi &amp; konsultasi</td>
                <td className="py-2 px-3 border-r border-black">{kunjungan?.nama_poli} — {dokter?.nama_dokter}</td>
                <td className="py-2 px-3 text-right tabular-nums">{formatRupiah(billing.rincian.biaya_konsultasi)}</td>
              </tr>
              <tr>
                <td className="py-2 px-3 border-r border-black font-semibold">Tindakan medis</td>
                <td className="py-2 px-3 border-r border-black">{billing.visit.tindakan || '-'}</td>
                <td className="py-2 px-3 text-right tabular-nums">{formatRupiah(billing.rincian.biaya_tindakan)}</td>
              </tr>
              <tr>
                <td className="py-2 px-3 border-r border-black font-semibold">Farmasi &amp; obat-obatan</td>
                <td className="py-2 px-3 border-r border-black">{billing.rincian.rincian_obat.length} item obat</td>
                <td className="py-2 px-3 text-right tabular-nums">{formatRupiah(billing.rincian.biaya_obat)}</td>
              </tr>
              {billing.rincian.biaya_rawat_inap > 0 && (
                <tr>
                  <td className="py-2 px-3 border-r border-black font-semibold">Kamar rawat inap</td>
                  <td className="py-2 px-3 border-r border-black">
                    {billing.rincian.rincian_rawat_inap.map((r) => `${r.nama_ruangan} (${r.durasi_hari} hr)`).join(', ')}
                  </td>
                  <td className="py-2 px-3 text-right tabular-nums">{formatRupiah(billing.rincian.biaya_rawat_inap)}</td>
                </tr>
              )}
            </tbody>
            <tfoot className="border-t-2 border-black tabular-nums">
              <tr>
                <td colSpan={2} className="py-2 px-3 font-semibold text-right">Total tagihan:</td>
                <td className="py-2 px-3 font-semibold text-right">{formatRupiah(billing.total_tagihan)}</td>
              </tr>
              <tr>
                <td colSpan={2} className="py-1.5 px-3 text-right">Telah dibayar:</td>
                <td className="py-1.5 px-3 text-right font-semibold">{formatRupiah(billing.sudah_dibayar)}</td>
              </tr>
              <tr>
                <td colSpan={2} className="py-2 px-3 text-right font-semibold">Sisa tagihan ({billing.status_tagihan}):</td>
                <td className="py-2 px-3 text-right font-semibold">{formatRupiah(billing.sisa_tagihan)}</td>
              </tr>
            </tfoot>
          </table>
          <SignatureBlock rs={rs} meta={meta} roleTitle="Bagian administrasi &amp; kasir" signerName={meta?.pembuat} />
        </div>
      )}

      {jenis === 'RINGKASAN_RM' && (
        <div className="space-y-4 text-[13px]">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 border border-black p-3">
            <div><strong>Tanggal pemeriksaan:</strong> {formatDateTime(kunjungan?.tgl_kunjungan)}</div>
            <div><strong>Jenis layanan:</strong> {kunjungan?.jenis_kunjungan}</div>
            <div><strong>Tekanan darah:</strong> {rekam_medis?.tekanan_darah || '-'}</div>
            <div><strong>Suhu / BB:</strong> {rekam_medis?.suhu_tubuh ? `${rekam_medis.suhu_tubuh}°C` : '-'} / {rekam_medis?.berat_badan ? `${rekam_medis.berat_badan} kg` : '-'}</div>
          </div>
          <div className="space-y-2 border border-black p-4">
            <div><strong className="text-[12px] block">Keluhan utama / anamnesis</strong><p>{kunjungan?.keluhan || '-'}</p></div>
            <div><strong className="text-[12px] block">Diagnosa akhir</strong><p className="font-semibold text-[14px]">{rekam_medis?.diagnosa || '-'}</p></div>
            <div><strong className="text-[12px] block">Tindakan &amp; prosedur medis</strong><p>{rekam_medis?.tindakan || '-'}</p></div>
            <div><strong className="text-[12px] block">Catatan &amp; instruksi klinis</strong><p>{rekam_medis?.catatan || '-'}</p></div>
          </div>
          {resep?.items?.length > 0 && (
            <div>
              <p className="font-semibold mb-1">Terapi obat yang diberikan:</p>
              <ul className="list-disc pl-5 space-y-0.5">
                {resep.items.map((it) => (
                  <li key={it.id_detail}>{it.nama_obat} — {it.jumlah} {it.satuan} ({it.aturan_pakai})</li>
                ))}
              </ul>
            </div>
          )}
          <SignatureBlock rs={rs} meta={meta} roleTitle="Dokter penanggung jawab pelayanan" signerName={dokter?.nama_dokter} signerReg={dokter?.no_str} />
        </div>
      )}

      {jenis === 'SURAT_KELUAR_RI' && (
        <div className="space-y-4">
          <p>
            Dengan ini menerangkan bahwa pasien tersebut di atas telah selesai menjalani perawatan rawat inap di <strong>{rs?.nama_rs}</strong> dengan rincian sebagai berikut:
          </p>
          <div className="border border-black p-4 text-[13px] grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>Ruangan / kelas: <strong>{rawat_inap?.nama_ruangan} (Kelas {rawat_inap?.kelas})</strong></div>
            <div>Status keluar: <strong>{rawat_inap?.status_rawat || 'Pulang'}</strong></div>
            <div>Tanggal masuk: <strong>{formatDate(rawat_inap?.tgl_masuk)}</strong></div>
            <div>Tanggal keluar: <strong>{formatDate(rawat_inap?.tgl_keluar)} ({rawat_inap?.durasi_hari} hari)</strong></div>
            <div className="sm:col-span-2">Diagnosa akhir: <strong>{rekam_medis?.diagnosa || '-'}</strong></div>
            <div className="sm:col-span-2">Catatan perawatan / kontrol: {rawat_inap?.catatan_perawatan || rekam_medis?.catatan || 'Kontrol poliklinik sesuai jadwal.'}</div>
          </div>
          <SignatureBlock rs={rs} meta={meta} roleTitle="Dokter penanggung jawab rawat inap" signerName={dokter?.nama_dokter} signerReg={dokter?.no_str} />
        </div>
      )}

      {(jenis === 'PENGANTAR_LAB' || jenis === 'PENGANTAR_RADIOLOGI') && (
        <div className="space-y-4">
          <p>
            Mohon dilakukan pemeriksaan penunjang{' '}
            <strong>{jenis === 'PENGANTAR_LAB' ? 'Laboratorium Klinik' : 'Radiologi Diagnostik'}</strong> terhadap pasien di atas dengan rincian permintaan:
          </p>
          <div className="border border-black p-4 text-[13px] space-y-2">
            <div><strong>Indikasi klinis / diagnosa kerja:</strong> {rekam_medis?.diagnosa || kunjungan?.keluhan || '-'}</div>
            <div>
              <strong>Jenis pemeriksaan diminta:</strong>{' '}
              {parameter.jenis_pemeriksaan || (jenis === 'PENGANTAR_LAB' ? 'Hematologi Rutin (Darah Lengkap), Kimia Klinik' : 'Foto Thorax PA')}
            </div>
            <div><strong>Prioritas:</strong> {parameter.prioritas || 'Rutin'}</div>
            {parameter.catatan_klinis && <div><strong>Catatan khusus:</strong> {parameter.catatan_klinis}</div>}
          </div>
          <SignatureBlock rs={rs} meta={meta} roleTitle="Dokter pengirim" signerName={dokter?.nama_dokter} signerReg={dokter?.no_str} />
        </div>
      )}
    </div>
  );
}
