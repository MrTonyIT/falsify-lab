# Chạy Falsify Lab trên máy cá nhân

Bạn có thể dùng Falsify Lab để tìm một đầu vào khiến lời giải cho kết quả sai. Bản cài có ba ví dụ về hai bài toán, gồm tính tổng các số có dấu và tìm phần tử lớn nhất. Phần luyện tập dùng được ngoại tuyến sau khi cài.

## Mở ứng dụng

Cách nhanh nhất là tải gói `falsify-lab-*.tar.gz` trong [GitHub Releases](https://github.com/MrTonyIT/falsify-lab/releases/latest). Với Node.js 22 LTS từ 22.13 hoặc 24 LTS đã cài, giải nén gói, mở terminal trong thư mục vừa giải nén rồi chạy `node server/index.js`. Gói đã có sẵn giao diện, phông chữ và các bài luyện. Có thể kiểm tra chữ ký nguồn gốc và mã SHA-256 theo [hướng dẫn xác minh](RELEASE.md).

Cài Node.js dòng 22 LTS từ 22.13 trở lên hoặc dòng 24 LTS. Mở terminal trong thư mục chứa `package.json` và chạy lần lượt các lệnh sau.

```sh
npm ci
npm run build
npm start
```

Mở [Falsify Lab trên máy của bạn](http://localhost:4173), chọn **Tiếng Việt** ở góc trên bên phải. Những lần sau chỉ cần `npm start`. Nhấn `Ctrl+C` ở terminal để dừng ứng dụng.

## Thử tìm một phản ví dụ

1. Trong mục **Thử nghiệm**, chọn chế độ minh họa rồi bấm **Tải ví dụ** và chọn **Giá trị lớn nhất ở cuối dãy**. Đọc đoạn Python rồi dự đoán chương trình in gì khi giá trị lớn nhất đứng cuối mảng.
2. Mở **Thử đầu vào của bạn**. Dòng đầu là số phần tử. Dòng sau chứa các số nguyên cách nhau bằng dấu cách. Thử dữ liệu bên dưới.

   ```text
   3
   2 2 9
   ```

3. Bấm nút kiểm tra. Đáp án là `9`, còn thuật toán mẫu cho `2` vì vòng lặp dừng trước phần tử cuối. Đổi mảng thành `9 2 2` rồi kiểm tra lại. Lần này hai kết quả trùng nhau, dù mã nguồn vẫn mắc cùng một lỗi.
4. Bấm **TÌM LỖI CODE** để xem hệ thống chạy lần lượt ba ca dựng sẵn. Mở từng lần thử để xem đầu vào, hai đầu ra và lời giải thích. Bạn có thể mở lại lượt chạy trong lịch sử.

Phần thử đầu vào tính kết quả bằng mô hình cục bộ của thuật toán mẫu. Chế độ minh họa phát lại các ca đã soạn. Cả hai dùng được khi chưa có Docker và khóa API.

## Kiểm tra mã của bạn

Trong mục **LeetCode**, chọn bài, dán lời giải rồi bấm **Chạy kiểm thử**.
Ứng dụng có 29 ca cố định cho năm bài. Two Sum chấp nhận hai thứ tự của cặp chỉ số.
Reverse Linked List, LRU Cache và First Bad Version được cấp sẵn danh sách liên kết,
chuỗi thao tác hoặc hàm kiểm tra phiên bản. Với Combine Two Tables, hãy nhập
một truy vấn tương thích SQLite. Kết quả hiện dưới từng ca cùng đầu vào và đáp án mong đợi.

Nếu mới dùng, chọn **Two Sum → Thử sửa một lời giải có lỗi** để chạy ví dụ.
Mở **Xem gợi ý** ở ca sai, sửa mã và kiểm tra lại. **Tìm phản ví dụ nhỏ** xét tối đa
265 đầu vào hợp lệ. Dùng **Thử đầu vào Two Sum của bạn** để kiểm tra mảng lớn hơn;
ứng dụng tự xác minh rằng chỉ có một cặp chỉ số thỏa mãn và tính đáp án.
[Cách thử với nhóm người học](COMMUNITY_PILOT.md)

Để thử bài dạng hàm khác, chọn **Hàm JavaScript tự chọn**, nhập tên hàm, mảng tham số JSON
và kết quả mong đợi. Ví dụ, hàm `function add(a,b) { return a+b; }` nhận `[2,3]`
và trả về `5`. Bộ chạy này dùng trình duyệt, không cần Docker hoặc khóa API.
Điểm hiển thị chỉ phản ánh các ca cục bộ. LeetCode chấm riêng khi bạn nộp bài trên nền tảng của họ.

Trong **Live playground**, trình chạy thật cần Linux Docker, ảnh môi trường của ngôn ngữ tương ứng và nhà cung cấp mô hình đã cấu hình. Với bài có sẵn, bạn có thể dùng lại bộ đối chiếu đi kèm. Với bài tự nhập, hãy cung cấp bộ xác thực đầu vào Python, ba lời giải tham chiếu khác nhau và chọn so theo token hoặc theo dòng. Hai cách so này dành cho bài có một đáp án xác định. Chất lượng kết luận phụ thuộc vào các lời giải tham chiếu bạn cung cấp.

Mục **Hệ thống** hiển thị tình trạng môi trường và ngân sách. Các lượt gọi mô hình trong ứng dụng web chỉ bắt đầu khi bạn bật tùy chọn trả phí. Hướng dẫn cấu hình, đối soát chi phí và dựng môi trường có trong [tài liệu tích hợp web](WEB_INTEGRATION.md) và [tài liệu môi trường thực thi](LANGUAGES.md).
