import { PERMS, can, type AppRole, type ModuleKey } from "./roles";

/**
 * Nội dung trang Hướng dẫn sử dụng (/huong-dan). Đổi tính năng hay tên nút ở trang nào thì sửa mục tương ứng ở đây.
 * `id` trùng đường dẫn của trang thì nút kính lúp trên trang đó mở đúng mục. Trong steps và tips, **chữ** thành chữ đậm.
 * `need`: chỉ hiện với người thấy thẻ đó; `roles`: chỉ hiện với người có quyền thao tác; `keys`: từ khóa tìm thêm.
 */
export type GuideTopic = {
  id: string; group: string; title: string; intro: string; href?: string;
  steps: string[]; tips?: string[]; keys?: string; need?: ModuleKey; roles?: AppRole[];
};

export const GUIDE_GROUPS: [key: string, title: string][] = [
  ["bat-dau", "Bắt đầu"],
  ["hang-ngay", "Việc hằng ngày"],
  ["hoc-sinh", "Học sinh, lớp học, nhân sự"],
  ["van-phong", "Tuyển sinh, truyền thông, thực đơn"],
  ["quan-ly", "Tài chính, báo cáo, cấu hình"],
];

export const GUIDE: GuideTopic[] = [
  {
    id: "lam-quen", group: "bat-dau", title: "Làm quen với Cổng quản trị", intro: "Menu, năm học, ô tìm kiếm và tài khoản.",
    steps: [
      "**Menu bên trái** là các mục bạn được dùng. Trên điện thoại, bấm nút ba gạch ở góc trên để mở menu.",
      "**Năm học** chọn ở đầu trang. Mọi số liệu trên màn hình đi theo năm học đang chọn.",
      "**Ô tìm kiếm** ở đầu trang tìm được học sinh, nhân sự, lớp, thông báo. Gõ ít nhất 2 ký tự.",
      "Các biểu tượng ở góc phải là trợ lý tra cứu, tin nhắn, thông báo và tài khoản của bạn.",
      "Bấm **hình kính lúp có dấu hỏi** để mở đúng phần hướng dẫn của trang đang xem.",
    ],
    tips: ["Thấy chữ **Năm học chỉ đọc** nghĩa là đang xem năm cũ, không sửa được. Chọn lại năm học hiện tại.", "Mỗi người thấy menu khác nhau theo công việc. Thiếu mục cần dùng thì liên hệ quản trị hệ thống."],
    keys: "menu bat dau nguoi moi search tim nam hoc",
  },
  {
    id: "account", group: "bat-dau", title: "Đăng nhập, đổi hoặc quên mật khẩu", intro: "Mỗi người dùng một tài khoản riêng do nhà trường cấp.", href: "/account",
    steps: [
      "Lần đầu đăng nhập bằng mật khẩu tạm, web yêu cầu đặt mật khẩu mới, tối thiểu 8 ký tự.",
      "Quên mật khẩu: ở trang đăng nhập bấm **Quên mật khẩu?**, nhập email rồi bấm **Gửi liên kết**. Mở thư và đặt mật khẩu mới.",
      "Đổi mật khẩu: mở trang **Tài khoản của tôi**, nhập mật khẩu mới hai lần rồi bấm **Đổi mật khẩu**.",
    ],
    tips: ["Không thấy thư thì xem mục Thư rác.", "Màn hình báo tài khoản chưa được kích hoạt: liên hệ quản trị hệ thống của nhà trường."],
    keys: "login mk tai khoan khong vao duoc",
  },
  {
    id: "assistant", group: "bat-dau", title: "Hỏi nhanh Trợ lý tra cứu", intro: "Gõ câu hỏi ngắn để xem việc, lịch, học sinh, cán bộ.", href: "/assistant", need: "assistant",
    steps: ["Bấm biểu tượng **Trợ lý tra cứu** ở đầu trang.", "Bấm một câu gợi ý hoặc tự gõ, ví dụ “Hôm nay tôi có việc gì?”, “Lịch tuần sau”.", "Tìm người: gõ “Tìm” kèm tên hoặc mã học sinh."],
    tips: ["Trợ lý chỉ tra cứu dữ liệu bạn được xem và không thay đổi gì trên web."],
    keys: "hoi dap tim nguoi tro giup",
  },

  {
    id: "attendance", group: "hang-ngay", title: "Điểm danh lớp", intro: "Làm được ngay trên điện thoại.", href: "/attendance", need: "attendance",
    steps: [
      "Mở **Điểm danh**, bấm **Điểm danh** ở dòng lớp của bạn.",
      "Kiểm tra ngày và buổi. Bấm **Đánh dấu tất cả có mặt**.",
      "Đổi riêng những em **Đi muộn**, **Nghỉ có phép** hoặc **Nghỉ không phép**, ghi lý do nếu có.",
      "Bấm **Xác nhận hoàn tất**. Chưa xong thì bấm **Lưu nháp** để làm tiếp sau.",
    ],
    tips: ["Sửa sau khi đã xác nhận: mở lại lớp, sửa, ghi lý do rồi bấm **Lưu chỉnh sửa**.", "Chỉ thấy các lớp được phân công. Thiếu lớp thì báo Ban Giám hiệu."],
    keys: "chuyen can vang muon nghi hoc si so",
  },
  {
    id: "events", group: "hang-ngay", title: "Xem và đăng ký lịch công tác", intro: "Lịch chung, lời mời họp, tìm giờ trống.", href: "/events", need: "events",
    steps: [
      "Xem lịch theo **Ngày**, **Tuần**, **Tháng** hoặc **Danh sách**. Chọn **Toàn trường** hoặc **Lịch của tôi**.",
      "Bấm **Đăng ký lịch**, điền nội dung, giờ, địa điểm và chọn người cần mời.",
      "Bấm **Kiểm tra trùng lịch**, rồi bấm **Đăng ký lịch** để lưu.",
      "Được người khác mời: mở thẻ **Lời mời**, chọn **Tham gia** hoặc **Từ chối**.",
      "Chưa biết họp giờ nào: mở thẻ **Tìm giờ trống**, chọn người rồi chọn khung giờ mọi người cùng rảnh.",
    ],
    tips: ["Lịch để **Riêng tư** thì người khác chỉ thấy bạn “Bận”.", "Xóa lịch thì những người được mời sẽ nhận thông báo."],
    keys: "hop moi trung lich phong gio trong calendar",
  },
  {
    id: "tasks", group: "hang-ngay", title: "Nhận việc và báo tiến độ", intro: "Việc được giao, hạn và nhật ký cập nhật.", href: "/tasks", need: "tasks",
    steps: [
      "Mở **Công việc**, ở ô phạm vi chọn **Việc giao cho tôi** rồi bấm **Lọc**.",
      "Bấm vào tên việc, chọn trạng thái mới, viết ghi chú rồi bấm **Cập nhật**.",
    ],
    tips: ["Người được quyền giao việc bấm **+ Giao việc mới**, điền tiêu đề, người phụ trách, hạn rồi bấm **Giao việc**."],
    keys: "giao viec han tien do nhiem vu",
  },
  {
    id: "approvals", group: "hang-ngay", title: "Trình văn bản lên cấp trên duyệt", intro: "Văn bản tự chuyển qua từng cấp đến cấp bạn chọn.", href: "/approvals", need: "approvals",
    steps: [
      "Mở **Trình duyệt văn bản**, bấm **Trình văn bản**.",
      "Điền tiêu đề, loại, mức độ và chọn cấp cuối cùng cần duyệt.",
      "Dán link Google Drive / Google Docs (nhớ bật quyền xem cho người duyệt), hoặc đính kèm tệp nhỏ.",
      "Bấm **Gửi trình duyệt**. Theo dõi ở thẻ **Tôi đã gửi**.",
      "Bị trả lại: mở văn bản, sửa theo góp ý rồi bấm **Gửi lại từ cấp đầu**.",
    ],
    keys: "to trinh ky duyet ke hoach cong van",
  },
  {
    id: "duyet-van-ban", group: "hang-ngay", title: "Duyệt văn bản cấp dưới gửi lên", intro: "Dành cho tổ trưởng, Hiệu trưởng, Giám đốc, Chủ đầu tư.", href: "/approvals", need: "approvals", roles: ["head", "principal"],
    steps: ["Mở **Trình duyệt văn bản**, thẻ **Chờ tôi duyệt**. Số màu đỏ trên menu là số văn bản đang chờ.", "Mở văn bản, bấm **Mở văn bản (đường link)** để đọc.", "Bấm **Duyệt và chuyển lên cấp trên**, hoặc **Duyệt (cấp cuối)** nếu bạn là cấp cuối.", "Cần sửa thì ghi lý do rồi bấm **Trả lại để sửa**. Không đồng ý thì bấm **Không duyệt**."],
    keys: "phe duyet tra lai ky",
  },
  {
    id: "announcements", group: "hang-ngay", title: "Đọc thông báo của nhà trường", intro: "Thông báo cho riêng bạn và bảng tin chung.", href: "/announcements", need: "announcements",
    steps: ["Bấm **hình cái chuông** ở đầu trang để xem **Thông báo của tôi**. Bấm **Đánh dấu đã đọc tất cả** khi đã xem xong.", "Bấm **Bảng tin nhà trường** để đọc thông báo chung và tải tệp đính kèm."],
    keys: "chuong tin bang tin notifications",
  },
  {
    id: "soan-thong-bao", group: "hang-ngay", title: "Soạn và gửi thông báo", intro: "Gửi tới một nhóm hoặc toàn trường.", href: "/announcements/new", need: "announcements", roles: PERMS.composeAnnouncement,
    steps: ["Ở **Bảng tin nhà trường**, bấm **Soạn thông báo**.", "Điền tiêu đề, nội dung, chọn **Gửi tới** ai và mức độ ưu tiên. Bấm **Xem trước** để kiểm tra.", "Bấm **Gửi duyệt**. Nếu bạn có quyền phát hành thì nút là **Phát hành**.", "Hẹn giờ gửi bằng ô **Thời gian phát hành**; để trống thì gửi ngay khi được duyệt."],
    tips: ["Không đưa thông tin nhạy cảm của học sinh vào thông báo.", "Thông báo chỉ hiện trong web, chưa gửi qua email hay Zalo."],
    keys: "phat hanh duyet bang tin gui",
  },
  {
    id: "chat", group: "hang-ngay", title: "Nhắn tin với đồng nghiệp", intro: "Nhắn riêng hoặc tạo nhóm.", href: "/chat", need: "chat",
    steps: ["Bấm biểu tượng **Tin nhắn** ở đầu trang, chọn **Cuộc trò chuyện mới**.", "Nhắn riêng: chọn đồng nghiệp rồi bấm **Nhắn tin**. Tạo nhóm: đặt tên, chọn thành viên rồi bấm **Tạo nhóm**.", "Gõ tin rồi bấm **Gửi** hoặc phím Enter. Tin quan trọng thì mở nút **ba chấm** cạnh tin rồi chọn **Ghim tin**.", "Nút **ba chấm** cạnh mỗi tin: thả cảm xúc, trả lời, sao chép, chuyển tiếp, sửa (trong 15 phút), xóa ở phía tôi, thu hồi với mọi người.", "Nút **ba chấm** ở góc trên: tìm tin và tệp, đổi tên nhóm, thêm hoặc mời người ra, tắt thông báo, ghim lên đầu, xóa cuộc trò chuyện, rời nhóm."],
    tips: ["Bấm **hình chiếc ghim giấy** để gửi ảnh, PDF, Word, Excel, PowerPoint, txt, csv, zip, mp3, tối đa 10 MB mỗi tệp. Không gửi được video.", "Tin trong nhóm được giữ lại. Tin nhắn riêng cũ hơn 6 tháng tự động bị xóa, trừ tin đã ghim và tin có tệp.", "Chỉ người trong cuộc trò chuyện mới xem được tin và tệp.", "**Xóa ở phía tôi** chỉ ẩn với bạn. **Thu hồi** xóa nội dung với mọi người, không lấy lại được. Chỉ người tạo nhóm mới xóa được cả nhóm.", "**Chấm xanh** là đồng nghiệp đang mở web. Bấm vào tên trong mục đang online để nhắn riêng. Mọi cán bộ đều thấy trạng thái này của nhau."],
    keys: "chat nhom ghim gui anh tep file thu hoi xoa sua tra loi chuyen tiep",
  },
  {
    id: "documents", group: "hang-ngay", title: "Tìm và tải tài liệu", intro: "Văn bản, biểu mẫu dùng chung.", href: "/documents", need: "documents",
    steps: ["Mở **Tài liệu**, tìm theo tiêu đề hoặc lọc theo loại, bộ phận, năm học.", "Bấm vào tên tài liệu để tải về."],
    tips: ["Link tải chỉ có hiệu lực trong 60 giây. Hết hạn thì bấm lại vào tài liệu.", "Người có quyền đăng bấm **+ Tải tài liệu lên**, chọn đúng mức truy cập trước khi đăng."],
    keys: "bieu mau file van ban download",
  },

  {
    id: "students", group: "hoc-sinh", title: "Tra cứu hồ sơ học sinh", intro: "Thông tin, người giám hộ, lịch sử lớp.", href: "/students", need: "students",
    steps: ["Mở **Học sinh**, tìm theo họ tên hoặc mã, hoặc lọc theo khối, lớp.", "Bấm vào học sinh để xem thông tin và số điện thoại người giám hộ."],
    tips: ["Giáo viên chỉ thấy học sinh các lớp được phân công.", "Thông tin học sinh là dữ liệu cá nhân, không gửi ra ngoài trường."],
    keys: "hs phu huynh dien thoai ho so",
  },
  {
    id: "them-hoc-sinh", group: "hoc-sinh", title: "Thêm học sinh, chuyển lớp, đổi trạng thái", intro: "Dành cho Văn phòng và Ban Giám hiệu.", href: "/students/new", need: "students", roles: PERMS.manageStudents,
    steps: [
      "Thêm một em: bấm **Thêm học sinh**, điền thông tin và người liên hệ chính rồi bấm **Lưu học sinh**.",
      "Thêm nhiều em: bấm **Nhập CSV**, bấm **Tải tệp mẫu**, điền theo mẫu rồi chọn tệp. Dòng lỗi được chỉ rõ và bỏ qua.",
      "Chuyển lớp: mở hồ sơ học sinh, chọn **Lớp mới** rồi bấm **Xác nhận chuyển lớp**.",
      "Thôi học, chuyển trường: chọn trạng thái, ngày hiệu lực, lý do rồi bấm **Cập nhật trạng thái**.",
    ],
    tips: ["Hồ sơ không bị xóa khi học sinh thôi học; lịch sử vẫn được giữ."],
    keys: "nhap excel csv xep lop thoi hoc chuyen truong",
  },
  {
    id: "classes", group: "hoc-sinh", title: "Xem lớp và thời khóa biểu", intro: "Danh sách lớp, giáo viên chủ nhiệm, phân công.", href: "/classes", need: "classes",
    steps: ["Mở **Lớp học**, bấm vào lớp để xem học sinh và giáo viên được phân công.", "Bấm **Thời khóa biểu** để xem lịch học toàn trường và số tiết của từng giáo viên."],
    tips: ["Ban Giám hiệu tạo lớp bằng **+ Tạo lớp mới**, và phân công giáo viên trong trang của từng lớp."],
    keys: "tkb gvcn chu nhiem phan cong tiet day",
  },
  {
    id: "cong-hoc-sinh", group: "hoc-sinh", title: "Trả lời học sinh trên Cổng học sinh", intro: "Tin nhắn và đăng ký học do học sinh gửi.", href: "/cong-hoc-sinh", need: "portal",
    steps: ["Mở **Cổng học sinh**, thẻ **Tin nhắn**. Chọn cuộc trò chuyện, viết trả lời rồi bấm **Gửi**.", "Thẻ **Lớp mở đăng ký** cho biết học sinh nào đã đăng ký lớp của bạn."],
    tips: ["Chỉ nhắn được cho học sinh mình đang dạy. Ban Giám hiệu xem được các cuộc trò chuyện này."],
    keys: "nhan tin hoc sinh dang ky hoc",
  },
  {
    id: "cap-tai-khoan-hoc-sinh", group: "hoc-sinh", title: "Mở lớp đăng ký, cấp tài khoản học sinh", intro: "Dành cho Văn phòng và Ban Giám hiệu.", href: "/cong-hoc-sinh", need: "portal", roles: PERMS.manageStudents,
    steps: [
      "Thêm lớp: bấm **Thêm lớp cho học sinh đăng ký**, điền thông tin rồi bấm **Lưu bản nháp**. Bấm **Mở đăng ký** để học sinh nhìn thấy.",
      "Duyệt đăng ký: bấm **Nhận** hoặc **Từ chối** cạnh tên học sinh.",
      "Cấp tài khoản: thẻ **Tài khoản học sinh**, bấm **Cấp tài khoản**, ghi lại tên đăng nhập và mật khẩu tạm để đưa cho gia đình.",
      "Học sinh quên mật khẩu: bấm **Cấp lại mật khẩu** ở cùng thẻ đó.",
    ],
    tips: ["Mật khẩu tạm chỉ hiện một lần. Lần đầu đăng nhập học sinh phải đổi mật khẩu."],
    keys: "mat khau hoc sinh clb cau lac bo lop hoc them",
  },
  {
    id: "staff", group: "hoc-sinh", title: "Tra cứu nhân sự", intro: "Tổ, chức vụ và liên hệ công vụ của cán bộ.", href: "/staff", need: "staff",
    steps: ["Mở **Nhân sự**, tìm theo tên, mã hoặc lọc theo tổ.", "Bấm vào tên để xem liên hệ công vụ và phân công."],
    tips: ["Văn phòng và Ban Giám hiệu thêm người bằng **+ Thêm nhân sự**."],
    keys: "giao vien can bo dien thoai email to",
  },

  {
    id: "admissions", group: "van-phong", title: "Chăm sóc hồ sơ tuyển sinh", intro: "Từ lúc phụ huynh hỏi đến khi nhập học.", href: "/admissions", need: "admissions",
    steps: [
      "Phụ huynh điền form trên website thì hồ sơ tự vào đây. Phụ huynh gọi hoặc đến trường thì bấm **+ Thêm hồ sơ**.",
      "Mỗi ngày xem khung **Cần chăm sóc** để biết ai đến hẹn gọi lại.",
      "Sau mỗi lần trao đổi: mở hồ sơ, viết nội dung, chọn **Hẹn lần sau** rồi bấm **Ghi nhật ký**.",
      "Có tiến triển thì chọn **Bước tiếp theo** rồi bấm **Cập nhật bước**.",
      "Phụ huynh đồng ý học: điền mã học sinh, xếp lớp rồi bấm **Nhập học**. Web tự tạo hồ sơ học sinh.",
    ],
    tips: ["**Link giới thiệu của bạn** giúp ghi đúng tên người giới thiệu. Cán bộ ngoài đội tuyển sinh lấy link ở trang **Tài khoản của tôi**."],
    keys: "phu huynh tu van goi lai nhap hoc gioi thieu chi tieu",
  },
  {
    id: "website", group: "van-phong", title: "Viết bài lên website trường", intro: "Tin tức, thông báo và nội dung các trang.", href: "/website", need: "website",
    steps: [
      "Mở **Truyền thông**, bấm **+ Soạn bài**, điền tiêu đề, chuyên mục và nội dung.",
      "Thêm ảnh bằng **Chọn ảnh đại diện** và **Chèn ảnh vào bài**. Mỗi ảnh tối đa 5MB.",
      "Giáo viên, tổ trưởng chọn trạng thái **Chờ duyệt**. Ban Giám hiệu hoặc Văn phòng kiểm tra rồi chuyển **Đã đăng**.",
      "Bấm **Lưu bài**. Bài đã đăng hiện trên website sau khoảng 1 phút.",
    ],
    tips: ["Dòng bắt đầu bằng “## ” là tiêu đề nhỏ, bắt đầu bằng “- ” là gạch đầu dòng.", "Cần ẩn bài thì bấm **Gỡ khỏi website**, bài vẫn được giữ lại."],
    keys: "tin tuc dang bai anh facebook",
  },
  {
    id: "recruitment", group: "van-phong", title: "Đăng tin tuyển dụng", intro: "Tin hiện trên website và nhận hồ sơ ứng viên.", href: "/recruitment", need: "recruitment",
    steps: ["Mở **Tuyển dụng**, bấm **+ Soạn tin tuyển dụng**, điền vị trí, yêu cầu, hạn nộp rồi bấm **Lưu tin**.", "Khi được duyệt, đổi trạng thái sang **Đang tuyển** để tin hiện trên website.", "Hồ sơ ứng viên gửi qua website nằm ngay trong mục này."],
    tips: ["Quá hạn nộp hồ sơ thì tin tự ẩn khỏi danh sách trên website."],
    keys: "ung vien cv viec lam",
  },
  {
    id: "menus", group: "van-phong", title: "Lập thực đơn tuần", intro: "Món ăn, thực đơn theo bữa, phiếu in.", href: "/menus", need: "menus",
    steps: [
      "Thẻ **Món ăn (menu)**: thêm món kèm ảnh và định lượng cho một suất.",
      "Thẻ **Lập thực đơn tuần**: chọn món cho từng ngày, từng bữa. Có thể bấm **Sao chép tuần trước** rồi sửa.",
      "Bấm **Lưu**. Ban Giám hiệu bấm **Lưu & phát hành** thì thực đơn mới hiện cho phụ huynh trên website.",
      "Bấm **Xuất phiếu tuần** để in hoặc lưu PDF.",
      "Đổi nơi mua: thẻ **Nguyên liệu & giá**, bấm **Thêm nhà cung cấp** hoặc **Dùng** ở nơi muốn chọn. Định lượng món giữ nguyên.",
    ],
    tips: ["Giá nguyên liệu và chi phí chỉ người có quyền mới thấy. Phiếu in và website không hiện giá."],
    keys: "ban tru bep mon an suat an nguyen lieu",
  },

  {
    id: "finance", group: "quan-ly", title: "Ghi và duyệt thu chi", intro: "Sổ thu/chi, biểu đồ theo tháng.", href: "/finance", need: "finance",
    steps: [
      "Mở **Tài chính**, chọn khoảng thời gian cần xem.",
      "Ghi khoản mới: điền ngày, hạng mục, số tiền, nội dung rồi bấm **Ghi sổ**. Khoản do Kế toán ghi sẽ chờ duyệt.",
      "Duyệt: lọc **Chờ duyệt (mọi thời điểm)**, kiểm tra rồi bấm **Duyệt**, hoặc **Từ chối** kèm lý do.",
      "Bấm **Xuất CSV** để tải số liệu về máy.",
    ],
    keys: "ke toan so thu so chi hang muc duyet",
  },
  {
    id: "so-do", group: "quan-ly", title: "Xem sơ đồ các lớp và gửi link", intro: "Ai được vào đâu, gửi link nào cho ai.", href: "/so-do", need: "owner",
    steps: ["Mở **Sơ đồ các lớp**. Lớp trên cùng là Ban giám đốc, rồi đến Cổng nội bộ, Cổng học sinh và Trang công khai.", "Tìm đúng nhóm người cần gửi, bấm **Chép lời nhắn và link** rồi dán vào Zalo."],
    tips: ["Cho một người vào lớp Ban giám đốc: mở **Cấu hình**, thẻ **Tài khoản & vai trò**, chọn vai trò **Chủ đầu tư (Hội đồng quản trị)**."],
    keys: "cay layer lop link chia se ban giam doc",
  },
  {
    id: "owner", group: "quan-ly", title: "Xem Tổng quan điều hành", intro: "Số liệu chính và việc cần chú ý của toàn trường.", href: "/owner", need: "owner",
    steps: ["Mở **Tổng quan điều hành** để xem sĩ số, nhân sự, chuyên cần và tài chính tháng này.", "Xem khung **Cần chú ý** trước: khoản chờ duyệt, thông báo chờ duyệt, lớp chưa chốt điểm danh, việc quá hạn. Bấm vào để tới đúng trang."],
    keys: "chu dau tu dashboard",
  },
  {
    id: "reports", group: "quan-ly", title: "Xem báo cáo", intro: "Sĩ số, chuyên cần, công việc theo người.", href: "/reports", need: "reports",
    steps: ["Mở **Báo cáo**, chọn ngày rồi bấm **Xem**.", "Bấm **Chi tiết theo lớp** để xem từng lớp.", "Bấm **CSV** để tải bảng về, mở bằng Excel."],
    keys: "thong ke excel si so",
  },
  {
    id: "settings", group: "quan-ly", title: "Cấp tài khoản và cấu hình", intro: "Dành cho Quản trị hệ thống.", href: "/settings", need: "settings",
    steps: [
      "Mời người mới: thẻ **Tài khoản & vai trò**, nhập email, họ tên rồi bấm **Gửi lời mời**.",
      "Chọn vai trò, liên kết hồ sơ nhân sự, đánh dấu **Kích hoạt** rồi bấm **Lưu**. Chưa kích hoạt thì người đó chưa vào được.",
      "Bật thêm mục cho một người: thẻ **Thẻ menu theo bộ phận**.",
      "Năm học mới: thẻ **Năm học & cấp học**, tạo bản nháp, sao chép lớp, kiểm tra rồi mới bấm **Kích hoạt**.",
    ],
    tips: ["Kích hoạt năm học mới thì năm cũ chuyển sang chỉ đọc.", "**Nhật ký hệ thống** cho biết ai đã sửa gì.", "**Báo lỗi / Đề xuất** gom phản hồi gửi từ trang đăng nhập."],
    keys: "phan quyen vai tro moi nguoi nam hoc khoa",
  },
];

/** Các mục một người được thấy: `see` là hàm kiểm tra thẻ menu (ctxCanSee). */
export const guideFor = (role: AppRole, see: (m: ModuleKey) => boolean) =>
  GUIDE.filter((t) => (!t.need || see(t.need)) && (!t.roles || can(role, t.roles)));

/** Bỏ dấu tiếng Việt để tìm không cần gõ dấu. */
export const fold = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase();

/** Mọi từ người dùng gõ đều phải có trong mục (không phân biệt dấu, hoa thường). */
export function searchGuide<T extends GuideTopic>(topics: T[], q: string): T[] {
  const words = fold(q).split(/\s+/).filter(Boolean);
  if (!words.length) return topics;
  return topics.filter((t) => {
    const hay = fold([t.title, t.intro, t.keys ?? "", ...t.steps, ...(t.tips ?? [])].join(" ").replace(/\*\*/g, ""));
    return words.every((w) => hay.includes(w));
  });
}
