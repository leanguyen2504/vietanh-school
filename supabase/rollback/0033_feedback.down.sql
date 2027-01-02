-- Hoàn tác 0033: đóng form gửi, GIỮ bảng feedback_reports để không mất phản hồi đã nhận.
drop function if exists public.submit_feedback(text, text, text, text, text, text);
