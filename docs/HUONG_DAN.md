# Việc bạn cần làm (hạn: 03:00 ngày 30/12, giờ Việt Nam)

1. **Chạy bằng chứng:** bấm đúp `CHAY-BANG-CHUNG.bat`. Xong sẽ có `docs/EVIDENCE.md`. Nếu dừng giữa chừng, gửi lại toàn bộ chữ trong cửa sổ.
2. **Thử app:** bấm đúp `CHAY.bat`. Tạo link, mở link trong cửa sổ ẩn danh, bấm "Nhận ngay tại đây". Thử lì xì, thu hồi sau 2 phút.
3. **Đưa lên GitHub** (repo công khai). Trong thư mục dự án:
   ```
   git init -b main
   git add .
   git commit -m "LixiLink v2"
   git remote add origin https://github.com/<tên-bạn>/lixilink-stellar.git
   git push -u origin main
   ```
4. **Link demo:** trên GitHub vào Settings → Pages → Source: chọn *GitHub Actions*. Nếu lần chạy đầu đã lỗi, vào tab Actions bấm *Re-run all jobs*.
5. **Kiểm tra trên điện thoại:** mở link demo, tạo link, quét QR bằng điện thoại.
6. **Quay video** theo `VIDEO_SCRIPT.md`, rồi **nộp** bằng nội dung trong `SUBMISSION.md`.

Không đưa khóa bí mật mainnet vào app hay repo.
