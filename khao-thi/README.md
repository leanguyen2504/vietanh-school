# Web Khảo thí – Trường TH & THCS Việt Anh

Web con của Cổng quản trị, dùng chung Supabase và tài khoản. Chỉ người có dòng trong bảng `exam_access` vào được; máy chủ và RLS đều kiểm tra. Học sinh không cần tài khoản: vào `/thi` bằng mã trên phiếu dự thi.

## Quy trình một năm học
1. **Chương trình và KPI**: tạo bộ cho năm (từ bộ môn chuẩn hoặc chép năm trước), ghi văn bản của Bộ, sửa yêu cầu cần đạt, đặt KPI rồi duyệt. Sửa KPI sau khi duyệt sẽ đưa về bản nháp.
2. **Kho đề**: soạn đề theo môn và khối, dán từ Word, gắn từng câu với yêu cầu cần đạt, chuyển sang "Sẵn sàng".
3. **Kỳ thi**: chọn đề, phát phiếu cho lớp, mở kỳ thi. Thi trên máy hoặc nhập điểm bài giấy theo từng câu.
4. **Kết quả học sinh**, **Chất lượng giảng dạy**: xem so với KPI.

Năm đã lưu trữ hoặc khóa thì chỉ đọc.

## Cách tính
- **Mức nắm kiến thức của học sinh (%)**: trung bình phần trăm từng yêu cầu cần đạt, theo trọng số chương trình. Vì vậy có thể khác phần trăm điểm của bài thi. Chỉ lấy bài chính thức mới nhất.
- **Lớp đạt KPI** khi cả tỉ lệ học sinh đáp ứng và trung bình lớp đều đạt. Cần ít nhất 80% sĩ số có kết quả mới kết luận.
- **Giáo viên**: gộp các lớp, môn được phân công, trọng số theo số học sinh có kết quả. Dưới 10 kết quả thì ghi rõ chỉ để tham khảo. Ở tiểu học, môn chưa phân công thì tính cho giáo viên chủ nhiệm.

Công thức nằm ở `src/lib/quality.ts` và các view `exam_v_*` trong `supabase/migrations/0027_exam_quality.sql`.

## Phòng thi
Khóa `exam_room_open` mặc định là đóng: chỉ quản trị khảo thí chạy thử được. Mở ở trang "Phân quyền và phòng thi".

## Chạy thử trên máy
```bash
npm ci
```
```bash
npm run dev
```
Chép `.env.example` thành `.env.local` trước. Web chạy ở cổng 3002. Triển khai: xem `security/DEPLOYMENT_AND_ROLLBACK.md`.
