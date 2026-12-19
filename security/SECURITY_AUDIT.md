# Báo cáo kiểm toán — Việt Anh School
Phạm vi đã thực hiện: repo `leanguyen2504/vietanh-school` (mã nguồn + migration 0001–0023). **Chưa** thực hiện: kiểm tra trực tiếp DB/Storage Supabase production, Vercel, và 4 repo còn lại (không nằm trong phạm vi GitHub của phiên này).
Phương pháp: đọc mã, đối chiếu từng phát hiện đã nêu, viết test tái hiện. Không truy xuất dữ liệu cá nhân thật; không thử nghiệm tải/brute force.
Chi tiết: `SECURITY_FINDINGS.md`. Điểm cần người quyết định: nâng Next 16 (VA-11); thu hồi phiên Auth khi khóa tài khoản (VA-07); thứ tự triển khai (xem `DEPLOYMENT_AND_ROLLBACK.md`).
