-- Tin tuyển dụng giáo viên các môn và trợ giảng (đăng ngày 05/12/2026 theo yêu cầu của nhà trường).
-- Chưa có số lượng, mức lương cụ thể và hạn nộp: nhà trường bổ sung trong thẻ Tuyển dụng của web nội bộ.
-- Chạy lại an toàn: tin đã có (trùng slug) thì bỏ qua.
insert into public.job_postings (slug, title, category, employment_type, salary, work_location, description, requirements, benefits, how_to_apply, status)
values
  ('giao-vien-tieu-hoc', 'Giáo viên Tiểu học (chủ nhiệm, dạy văn hóa)', 'Giáo viên', 'Toàn thời gian', 'Thỏa thuận', 'Trường Tiểu học và THCS Việt-Anh, 751 Nguyễn Văn Linh, Hải Phòng',
   '- Chủ nhiệm và dạy các môn văn hóa cho học sinh Tiểu học (lớp 1 đến lớp 5)
- Theo dõi, đánh giá và đồng hành cùng học sinh trong học tập và sinh hoạt
- Phối hợp với phụ huynh và các bộ phận trong trường',
   '- Tốt nghiệp đại học sư phạm Giáo dục Tiểu học, hoặc đại học chuyên ngành phù hợp kèm chứng chỉ bồi dưỡng nghiệp vụ sư phạm
- Yêu trẻ, kiên nhẫn, có tinh thần trách nhiệm
- Ưu tiên người có kinh nghiệm chủ nhiệm lớp',
   '- Mức lương và chế độ cụ thể trao đổi trực tiếp khi phỏng vấn
- Môi trường làm việc thân thiện, được bồi dưỡng chuyên môn thường xuyên', '- Điền form ứng tuyển ngay trên trang này, nhà trường sẽ liên hệ lại
- Hoặc gửi CV về email hethonggiaoducvas@gmail.com
- Hotline: 0904 399 929', 'open'),
  ('giao-vien-toan-thcs', 'Giáo viên Toán THCS', 'Giáo viên', 'Toàn thời gian', 'Thỏa thuận', 'Trường Tiểu học và THCS Việt-Anh, 751 Nguyễn Văn Linh, Hải Phòng',
   '- Giảng dạy môn Toán cho học sinh THCS (lớp 6 đến lớp 9)
- Tham gia bồi dưỡng học sinh giỏi, phụ đạo học sinh khi được phân công
- Có thể kiêm nhiệm công tác chủ nhiệm lớp',
   '- Tốt nghiệp đại học sư phạm Toán, hoặc đại học chuyên ngành phù hợp kèm chứng chỉ bồi dưỡng nghiệp vụ sư phạm
- Nắm vững chương trình Giáo dục phổ thông 2018
- Ưu tiên người có kinh nghiệm bồi dưỡng học sinh giỏi',
   '- Mức lương và chế độ cụ thể trao đổi trực tiếp khi phỏng vấn
- Môi trường làm việc thân thiện, được bồi dưỡng chuyên môn thường xuyên', '- Điền form ứng tuyển ngay trên trang này, nhà trường sẽ liên hệ lại
- Hoặc gửi CV về email hethonggiaoducvas@gmail.com
- Hotline: 0904 399 929', 'open'),
  ('giao-vien-ngu-van-thcs', 'Giáo viên Ngữ văn THCS', 'Giáo viên', 'Toàn thời gian', 'Thỏa thuận', 'Trường Tiểu học và THCS Việt-Anh, 751 Nguyễn Văn Linh, Hải Phòng',
   '- Giảng dạy môn Ngữ văn cho học sinh THCS (lớp 6 đến lớp 9)
- Tham gia bồi dưỡng học sinh giỏi, ôn thi vào lớp 10 khi được phân công
- Có thể kiêm nhiệm công tác chủ nhiệm lớp',
   '- Tốt nghiệp đại học sư phạm Ngữ văn, hoặc đại học chuyên ngành phù hợp kèm chứng chỉ bồi dưỡng nghiệp vụ sư phạm
- Nắm vững chương trình Giáo dục phổ thông 2018',
   '- Mức lương và chế độ cụ thể trao đổi trực tiếp khi phỏng vấn
- Môi trường làm việc thân thiện, được bồi dưỡng chuyên môn thường xuyên', '- Điền form ứng tuyển ngay trên trang này, nhà trường sẽ liên hệ lại
- Hoặc gửi CV về email hethonggiaoducvas@gmail.com
- Hotline: 0904 399 929', 'open'),
  ('giao-vien-tieng-anh', 'Giáo viên Tiếng Anh (Tiểu học và THCS)', 'Giáo viên', 'Toàn thời gian', 'Thỏa thuận', 'Trường Tiểu học và THCS Việt-Anh, 751 Nguyễn Văn Linh, Hải Phòng',
   '- Giảng dạy Tiếng Anh cho học sinh Tiểu học và/hoặc THCS
- Tham gia các hoạt động, câu lạc bộ và kỳ thi tiếng Anh của nhà trường',
   '- Tốt nghiệp đại học sư phạm Tiếng Anh, ngôn ngữ Anh hoặc chuyên ngành phù hợp kèm chứng chỉ bồi dưỡng nghiệp vụ sư phạm
- Phát âm chuẩn, giao tiếp tốt
- Ưu tiên người có chứng chỉ IELTS, TOEIC hoặc tương đương',
   '- Mức lương và chế độ cụ thể trao đổi trực tiếp khi phỏng vấn
- Môi trường làm việc thân thiện, được bồi dưỡng chuyên môn thường xuyên', '- Điền form ứng tuyển ngay trên trang này, nhà trường sẽ liên hệ lại
- Hoặc gửi CV về email hethonggiaoducvas@gmail.com
- Hotline: 0904 399 929', 'open'),
  ('giao-vien-khoa-hoc-tu-nhien-thcs', 'Giáo viên Khoa học tự nhiên THCS (Vật lý, Hóa học, Sinh học)', 'Giáo viên', 'Toàn thời gian', 'Thỏa thuận', 'Trường Tiểu học và THCS Việt-Anh, 751 Nguyễn Văn Linh, Hải Phòng',
   '- Giảng dạy môn Khoa học tự nhiên cho học sinh THCS theo chương trình Giáo dục phổ thông 2018
- Hướng dẫn thí nghiệm, thực hành',
   '- Tốt nghiệp đại học sư phạm Vật lý, Hóa học, Sinh học hoặc Khoa học tự nhiên, hoặc chuyên ngành phù hợp kèm chứng chỉ bồi dưỡng nghiệp vụ sư phạm',
   '- Mức lương và chế độ cụ thể trao đổi trực tiếp khi phỏng vấn
- Môi trường làm việc thân thiện, được bồi dưỡng chuyên môn thường xuyên', '- Điền form ứng tuyển ngay trên trang này, nhà trường sẽ liên hệ lại
- Hoặc gửi CV về email hethonggiaoducvas@gmail.com
- Hotline: 0904 399 929', 'open'),
  ('giao-vien-lich-su-dia-ly-gdcd-thcs', 'Giáo viên Lịch sử và Địa lý, Giáo dục công dân THCS', 'Giáo viên', 'Toàn thời gian', 'Thỏa thuận', 'Trường Tiểu học và THCS Việt-Anh, 751 Nguyễn Văn Linh, Hải Phòng',
   '- Giảng dạy môn Lịch sử và Địa lý hoặc Giáo dục công dân cho học sinh THCS
- Tham gia các hoạt động trải nghiệm, ngoại khóa của nhà trường',
   '- Tốt nghiệp đại học sư phạm Lịch sử, Địa lý, Giáo dục công dân hoặc chuyên ngành phù hợp kèm chứng chỉ bồi dưỡng nghiệp vụ sư phạm',
   '- Mức lương và chế độ cụ thể trao đổi trực tiếp khi phỏng vấn
- Môi trường làm việc thân thiện, được bồi dưỡng chuyên môn thường xuyên', '- Điền form ứng tuyển ngay trên trang này, nhà trường sẽ liên hệ lại
- Hoặc gửi CV về email hethonggiaoducvas@gmail.com
- Hotline: 0904 399 929', 'open'),
  ('giao-vien-tin-hoc-cong-nghe', 'Giáo viên Tin học, Công nghệ', 'Giáo viên', 'Toàn thời gian', 'Thỏa thuận', 'Trường Tiểu học và THCS Việt-Anh, 751 Nguyễn Văn Linh, Hải Phòng',
   '- Giảng dạy Tin học và/hoặc Công nghệ cho học sinh Tiểu học và THCS
- Hỗ trợ các hoạt động ứng dụng công nghệ trong nhà trường',
   '- Tốt nghiệp đại học sư phạm Tin học, Công nghệ, Công nghệ thông tin hoặc chuyên ngành phù hợp kèm chứng chỉ bồi dưỡng nghiệp vụ sư phạm',
   '- Mức lương và chế độ cụ thể trao đổi trực tiếp khi phỏng vấn
- Môi trường làm việc thân thiện, được bồi dưỡng chuyên môn thường xuyên', '- Điền form ứng tuyển ngay trên trang này, nhà trường sẽ liên hệ lại
- Hoặc gửi CV về email hethonggiaoducvas@gmail.com
- Hotline: 0904 399 929', 'open'),
  ('giao-vien-am-nhac-my-thuat', 'Giáo viên Âm nhạc, Mỹ thuật', 'Giáo viên', 'Toàn thời gian', 'Thỏa thuận', 'Trường Tiểu học và THCS Việt-Anh, 751 Nguyễn Văn Linh, Hải Phòng',
   '- Giảng dạy Âm nhạc hoặc Mỹ thuật cho học sinh Tiểu học và THCS
- Phụ trách câu lạc bộ, văn nghệ, trang trí trong các sự kiện của nhà trường',
   '- Tốt nghiệp đại học sư phạm Âm nhạc, Mỹ thuật hoặc chuyên ngành phù hợp kèm chứng chỉ bồi dưỡng nghiệp vụ sư phạm
- Năng động, yêu thích hoạt động phong trào',
   '- Mức lương và chế độ cụ thể trao đổi trực tiếp khi phỏng vấn
- Môi trường làm việc thân thiện, được bồi dưỡng chuyên môn thường xuyên', '- Điền form ứng tuyển ngay trên trang này, nhà trường sẽ liên hệ lại
- Hoặc gửi CV về email hethonggiaoducvas@gmail.com
- Hotline: 0904 399 929', 'open'),
  ('giao-vien-giao-duc-the-chat', 'Giáo viên Giáo dục thể chất', 'Giáo viên', 'Toàn thời gian', 'Thỏa thuận', 'Trường Tiểu học và THCS Việt-Anh, 751 Nguyễn Văn Linh, Hải Phòng',
   '- Giảng dạy Giáo dục thể chất cho học sinh Tiểu học và THCS
- Phụ trách các câu lạc bộ thể thao, hội khỏe và giải đấu của nhà trường',
   '- Tốt nghiệp đại học sư phạm Giáo dục thể chất hoặc chuyên ngành phù hợp kèm chứng chỉ bồi dưỡng nghiệp vụ sư phạm
- Sức khỏe tốt, năng động',
   '- Mức lương và chế độ cụ thể trao đổi trực tiếp khi phỏng vấn
- Môi trường làm việc thân thiện, được bồi dưỡng chuyên môn thường xuyên', '- Điền form ứng tuyển ngay trên trang này, nhà trường sẽ liên hệ lại
- Hoặc gửi CV về email hethonggiaoducvas@gmail.com
- Hotline: 0904 399 929', 'open'),
  ('tro-giang', 'Trợ giảng (Tiểu học, Tiếng Anh)', 'Giáo viên', 'Toàn thời gian hoặc bán thời gian', 'Thỏa thuận', 'Trường Tiểu học và THCS Việt-Anh, 751 Nguyễn Văn Linh, Hải Phòng',
   '- Hỗ trợ giáo viên trong giờ học: chuẩn bị đồ dùng, kèm học sinh, theo dõi nề nếp lớp
- Hỗ trợ giáo viên Tiếng Anh trong các giờ học và hoạt động tiếng Anh
- Hỗ trợ chăm sóc học sinh trong giờ bán trú khi được phân công',
   '- Sinh viên năm cuối hoặc đã tốt nghiệp cao đẳng, đại học (ưu tiên khối sư phạm, ngôn ngữ Anh)
- Yêu trẻ, nhanh nhẹn, có trách nhiệm
- Không yêu cầu kinh nghiệm, nhà trường hướng dẫn trong quá trình làm việc',
   '- Mức lương và chế độ cụ thể trao đổi trực tiếp khi phỏng vấn
- Môi trường làm việc thân thiện, được bồi dưỡng chuyên môn thường xuyên', '- Điền form ứng tuyển ngay trên trang này, nhà trường sẽ liên hệ lại
- Hoặc gửi CV về email hethonggiaoducvas@gmail.com
- Hotline: 0904 399 929', 'open')
on conflict (slug) do nothing;
