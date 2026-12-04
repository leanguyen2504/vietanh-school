-- Bài tuyển sinh và chương trình đăng ký (đăng ngày 05/12/2026 theo yêu cầu của nhà trường).
-- Chưa có lịch học, học phí, độ tuổi cụ thể: nhà trường bổ sung trong thẻ Truyền thông / Tuyển sinh của web nội bộ.
-- Chạy lại an toàn: bài trùng slug, chương trình trùng tên thì bỏ qua.

-- 1) Chương trình hiện trong ô "Chương trình quan tâm" của form Đăng ký tư vấn
insert into public.admission_programs (name, description, sort_order, is_active)
select v.name, v.descr, v.ord, true
from (values
  ('Nhập học năm học 2027–2028 (Tiểu học, THCS)', 'Tuyển sinh học sinh vào học chính khóa tại trường: lớp 1, lớp 6 và nhận học sinh chuyển trường các khối lớp khác.', 1),
  ('Khóa hè 2027: Toán bằng tiếng Anh', 'Học Toán bằng tiếng Anh, vừa củng cố tư duy toán vừa làm quen thuật ngữ toán học tiếng Anh.', 10),
  ('Khóa hè 2027: Khoa học tự nhiên', 'Khám phá khoa học qua thí nghiệm, thực hành và dự án nhỏ.', 11),
  ('Khóa hè 2027: Bơi lội', 'Học bơi an toàn, rèn luyện sức khỏe trong mùa hè.', 12),
  ('Khóa hè 2027: Giao tiếp tiếng Anh', 'Luyện nghe nói, tự tin giao tiếp tiếng Anh qua tình huống thực tế.', 13),
  ('Khóa hè 2027: Mỹ thuật, Âm nhạc', 'Vẽ, thủ công, hát, nhạc cụ: nuôi dưỡng năng khiếu nghệ thuật.', 14),
  ('Khóa hè 2027: MC bằng tiếng Anh', 'Luyện phát âm, giọng nói, phong thái sân khấu và dẫn chương trình bằng tiếng Anh.', 15),
  ('Luyện thi IELTS', 'Lớp luyện thi IELTS cho học sinh THCS và học sinh có nhu cầu.', 20)
) as v(name, descr, ord)
where not exists (select 1 from public.admission_programs p where p.name = v.name);

-- 2) Bài viết chuyên mục Tuyển sinh, để ở trạng thái Chờ duyệt.
--    Database chỉ cho BGH, Văn phòng hoặc Quản trị bấm Đăng trong thẻ Truyền thông.
insert into public.web_posts (slug, title, category, summary, cover_url, content, status, published_at, pinned)
values
('tuyen-sinh-khoa-he-2027',
 'Tuyển sinh Khóa hè 2027: Toán bằng tiếng Anh, Khoa học, Bơi lội, Giao tiếp, Mỹ thuật – Âm nhạc, MC tiếng Anh',
 'Tuyển sinh',
 'Mùa hè 2027, Trường Việt Anh mở các lớp hè cho học sinh: Toán bằng tiếng Anh, Khoa học tự nhiên, Bơi lội, Giao tiếp tiếng Anh, Mỹ thuật – Âm nhạc và MC bằng tiếng Anh. Phụ huynh đăng ký tư vấn ngay để giữ chỗ.',
 'https://truong-vietanh.vercel.app/images/truong/phong-studio-1.jpg',
 $c$Mùa hè là quãng thời gian quý để các con vừa nghỉ ngơi, vừa học thêm kỹ năng mới. Hè 2027, Trường Tiểu học và THCS Việt Anh mở các lớp hè dành cho học sinh, chú trọng tiếng Anh, khoa học, thể chất và năng khiếu.

## Các lớp hè 2027
- Toán bằng tiếng Anh: củng cố tư duy toán học và làm quen thuật ngữ toán tiếng Anh
- Khoa học tự nhiên: khám phá khoa học qua thí nghiệm, thực hành, dự án nhỏ
- Bơi lội: học bơi an toàn, rèn luyện sức khỏe
- Giao tiếp tiếng Anh: luyện nghe nói, tự tin giao tiếp qua tình huống thực tế
- Mỹ thuật, Âm nhạc: nuôi dưỡng năng khiếu nghệ thuật
- MC bằng tiếng Anh: luyện phát âm, giọng nói, phong thái sân khấu và kỹ năng dẫn chương trình

Phụ huynh có thể đăng ký một hoặc nhiều lớp cho con. Học sinh ngoài trường cũng được đăng ký.

/images/truong/phong-tieng-anh-1.jpg
/images/truong/phong-art-1.jpg
/images/truong/phong-am-nhac-1.jpg
/images/truong/the-chat-1.jpg

## Lịch học và học phí
Lịch khai giảng, thời lượng và học phí từng lớp sẽ được nhà trường thông báo cụ thể. Phụ huynh đăng ký tư vấn để được gửi thông tin sớm nhất và giữ chỗ cho con.

## Đăng ký
- Bấm nút "Đăng ký tư vấn" trên website, chọn lớp hè con quan tâm ở ô "Chương trình quan tâm"
- Hoặc gọi hotline 0904 399 929
- Địa chỉ: 751 Nguyễn Văn Linh, Hải Phòng$c$,
 'review', null, true),

('tuyen-sinh-lop-luyen-thi-ielts',
 'Tuyển sinh lớp Luyện thi IELTS tại Trường Việt Anh',
 'Tuyển sinh',
 'Trường Việt Anh tuyển sinh lớp Luyện thi IELTS, giúp học sinh xây dựng nền tảng vững chắc cả bốn kỹ năng Nghe, Nói, Đọc, Viết và tự tin bước vào kỳ thi.',
 'https://truong-vietanh.vercel.app/images/truong/phong-tieng-anh-2.jpg',
 $c$Học sinh Trường Việt Anh đã đạt thành tích tại các kỳ thi tiếng Anh như IELTS, PET, KET, Flyers, Movers. Tiếp nối truyền thống đó, nhà trường tuyển sinh lớp Luyện thi IELTS.

## Lớp học dành cho
- Học sinh THCS muốn có chứng chỉ IELTS sớm
- Học sinh có nhu cầu nâng cao trình độ tiếng Anh học thuật

## Nội dung học
- Rèn luyện đủ bốn kỹ năng Nghe, Nói, Đọc, Viết
- Làm quen dạng đề và chiến lược làm bài IELTS

## Lịch học và học phí
Lịch khai giảng, trình độ đầu vào và học phí sẽ được nhà trường tư vấn trực tiếp. Học viên được kiểm tra đầu vào để xếp lớp phù hợp.

## Đăng ký
- Bấm nút "Đăng ký tư vấn" trên website, chọn "Luyện thi IELTS" ở ô "Chương trình quan tâm"
- Hoặc gọi hotline 0904 399 929$c$,
 'review', null, false),

('hoc-sinh-viet-anh-thi-thu-tieng-anh-on-thi-toan-tieng-viet',
 'Học sinh Việt Anh được thi thử tiếng Anh và ôn thi Toán, Tiếng Việt trực tuyến',
 'Tuyển sinh',
 'Nhà trường xây dựng hệ thống thi thử tiếng Anh các cấp độ Tiểu học, THCS, IELTS và ôn thi Toán, Tiếng Việt trực tuyến, dành riêng cho học sinh đang theo học tại trường.',
 'https://truong-vietanh.vercel.app/images/truong/phong-ict-1.jpg',
 $c$Trường Tiểu học và THCS Việt Anh đang xây dựng hệ thống học tập trực tuyến dành riêng cho học sinh của trường. Mỗi học sinh có tài khoản riêng để luyện tập ở trường và ở nhà.

## Học sinh sẽ được
- Thi thử tiếng Anh theo cấp độ Tiểu học và THCS
- Thi thử IELTS
- Ôn thi Toán và Tiếng Việt
- Xem lại kết quả để biết mình cần cố gắng ở đâu, phụ huynh cùng theo dõi tiến bộ của con

## Dành riêng cho học sinh Việt Anh
Hệ thống chỉ mở cho học sinh đang theo học tại trường. Nhà trường sẽ thông báo thời điểm ra mắt và cách đăng nhập tới phụ huynh.

Quý phụ huynh muốn con được học trong môi trường này, vui lòng đăng ký tư vấn tuyển sinh năm học 2027–2028 trên website hoặc gọi hotline 0904 399 929.$c$,
 'review', null, false),

('tuyen-sinh-nam-hoc-2027-2028',
 'Tuyển sinh năm học 2027–2028: Tiểu học và Trung học cơ sở',
 'Tuyển sinh',
 'Trường Tiểu học và THCS Việt Anh nhận đăng ký tư vấn tuyển sinh năm học 2027–2028 cho lớp 1, lớp 6 và học sinh chuyển trường các khối lớp khác.',
 'https://truong-vietanh.vercel.app/images/truong/gioi-thieu-1.jpg',
 $c$Trường Tiểu học và THCS Việt Anh nhận đăng ký tư vấn tuyển sinh năm học 2027–2028.

## Đối tượng tuyển sinh
- Học sinh vào lớp 1
- Học sinh vào lớp 6
- Học sinh chuyển trường các khối lớp khác (theo số chỗ còn nhận)

## Vì sao chọn Việt Anh
- Mỗi lớp Tiểu học có giáo viên chủ nhiệm toàn thời gian
- Chú trọng tiếng Anh: học sinh đạt thành tích tại các kỳ thi IELTS, PET, KET, Flyers, Movers
- Phòng học chuyên môn: tiếng Anh, khoa học, ICT, mỹ thuật, âm nhạc, thư viện
- Học sinh được dùng hệ thống thi thử tiếng Anh và ôn thi Toán, Tiếng Việt trực tuyến của trường

/images/truong/phong-hoc-1.jpg
/images/truong/thu-vien-1.jpg
/images/truong/phong-lab-1.jpg

## Chỉ tiêu, hồ sơ và học phí
Nhà trường sẽ thông báo chỉ tiêu, hồ sơ và học phí năm học 2027–2028. Phụ huynh đăng ký tư vấn để được gửi thông tin sớm nhất.

## Đăng ký
- Bấm nút "Đăng ký tư vấn" trên website
- Hoặc gọi hotline 0904 399 929
- Địa chỉ: 751 Nguyễn Văn Linh, Hải Phòng$c$,
 'review', null, false)
on conflict (slug) do nothing;

-- 3) Dòng thông báo tuyển sinh trên trang chủ
insert into public.site_content (key, value) values
  ('admissions_banner', 'Tuyển sinh Khóa hè 2027, lớp Luyện thi IELTS và năm học 2027–2028')
on conflict (key) do update set value = excluded.value;
