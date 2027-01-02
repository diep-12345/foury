"""Sinh dữ liệu cho: blogs, blog_comments (kèm reply parent_id), blog_likes, chat_sessions, chat_messages."""
import os
import sys
import random
from datetime import datetime, timedelta, timezone

CURRENT_DIR = os.path.dirname(os.path.abspath(__file__))
DATABASE_DIR = os.path.abspath(os.path.join(CURRENT_DIR, "..", ".."))
if DATABASE_DIR not in sys.path:
    sys.path.insert(0, DATABASE_DIR)

from db_connect import get_connection
from utils import batch_insert, batch_insert_returning, random_datetime, random_after

BLOG_TEMPLATES = [
    {
        "title": "5 công thức phối đồ công sở thanh lịch nhưng vẫn trẻ trung cả tuần",
        "thumbnail_url": "https://images.unsplash.com/photo-1483985988635-7672837288e1?auto=format&fit=crop&w=1200&h=675&q=80",
        "content": (
            "Thời trang công sở hiện đại không còn gói gọn trong những bộ vest cứng nhắc hay gam màu đơn điệu. "
            "Chỉ cần một vài biến tấu thông minh về phom dáng và chất liệu, bạn hoàn toàn có thể giữ được vẻ ngoài chuyên nghiệp "
            "mà vẫn trẻ trung, thoải mái suốt cả tuần làm việc.\n\n"
            "1. Áo sơ mi lụa và quần âu ống suông cạp cao\n"
            "Đây là bản phối kinh điển giúp tôn dáng và tạo hiệu ứng kéo dài đôi chân. Chất liệu lụa mềm rủ nhẹ giúp cân bằng "
            "độ đứng form của quần âu, mang lại cảm giác thanh thoát khi di chuyển. Bạn nên ưu tiên các tông màu trắng ngà, "
            "xanh pastel hoặc be sáng để tổng thể trông tươi tắn hơn.\n\n"
            "2. Blazer dáng lửng kết hợp chân váy chữ A midi\n"
            "Nếu muốn đổi gió vào giữa tuần, hãy thử khoác ngoài một chiếc blazer vừa vai cùng chân váy chữ A dài qua gối. "
            "Sự kết hợp này vừa đủ chỉn chu cho các buổi họp quan trọng, vừa giữ nét nữ tính, mềm mại.\n\n"
            "3. Áo kiểu cổ nơ phối quần culottes tối màu\n"
            "Chi tiết cổ nơ nhẹ nhàng là điểm nhấn tinh tế cho những ngày bạn không muốn đeo quá nhiều phụ kiện. "
            "Đi cùng quần culottes và giày slingback mũi nhọn, bạn sẽ có ngay diện mạo gọn gàng, hiện đại.\n\n"
            "4. Cardigan mỏng và đầm liền sát nách\n"
            "Vào những ngày thời tiết se lạnh hoặc làm việc trong phòng điều hòa, khoác nhẹ một chiếc cardigan len tăm "
            "bên ngoài đầm liền tối giản giúp bạn giữ ấm mà vẫn thanh lịch.\n\n"
            "5. Áo thun cotton dày dặn dưới lớp sơ mi mở cúc\n"
            "Dành riêng cho ngày thứ Sáu năng động, công thức layering này mang lại sự thoải mái tối đa nhưng vẫn rất lịch sự "
            "khi phối cùng quần tây hoặc giày loafers da mềm."
        ),
    },
    {
        "title": "Bí quyết chọn size quần áo online chuẩn xác 99% không cần thử",
        "thumbnail_url": "https://images.unsplash.com/photo-1445205170230-053b83016050?auto=format&fit=crop&w=1200&h=675&q=80",
        "content": (
            "Mua sắm thời trang trực tuyến giúp tiết kiệm đáng kể thời gian, nhưng nỗi băn khoăn lớn nhất của nhiều người "
            "vẫn là chọn nhầm kích cỡ. Thực tế, hai người có cùng cân nặng nhưng chiều cao và tỉ lệ cơ thể khác nhau vẫn có thể "
            "mặc vừa hai size hoàn toàn khác nhau.\n\n"
            "1. Đo chính xác 3 thông số vàng trước khi đặt hàng\n"
            "Thay vì chỉ dựa vào cân nặng, hãy chuẩn bị một chiếc thước dây mềm và đo vòng ngực (ở phần đầy đặn nhất), "
            "vòng eo (trên rốn khoảng 2cm, nơi nhỏ nhất của thân trên) và vòng hông (phần nở nhất). Với áo sơ mi hoặc áo khoác, "
            "bạn nên đo thêm độ rộng vai để tránh tình trạng chật nách hoặc xệ vai.\n\n"
            "2. Đọc kỹ chất liệu vải và độ co giãn\n"
            "Cùng một bảng size nhưng cảm giác mặc sẽ khác nhau tùy thuộc vào chất liệu. Với các thiết kế làm từ vải thun cotton "
            "pha spandex có độ co giãn nhẹ, bạn có thể chọn đúng size theo số đo. Ngược lại, với chất liệu đứng form và không co giãn "
            "như linen, đũi, kaki hoặc denim dày, hãy ưu tiên nhỉnh hơn 1 size nếu số đo của bạn nằm ở ranh giới giữa hai mức.\n\n"
            "3. Chú ý phom dáng thiết kế của sản phẩm\n"
            "Áo hoặc đầm dáng ôm (slim-fit) đòi hỏi độ chính xác cao ở vòng ngực và eo, trong khi dáng suông (relaxed-fit) "
            "hoặc oversize cho phép độ chênh lệch linh hoạt hơn từ 2 đến 4cm. Đừng quên kiểm tra chiều dài sản phẩm so với chiều cao "
            "của bản thân để đảm bảo độ dài váy hoặc ống quần cân đối.\n\n"
            "4. Tham khảo đánh giá thực tế từ người mua trước\n"
            "Phần bình luận kèm chiều cao, cân nặng của khách hàng đã mua là nguồn tham khảo cực kỳ giá trị giúp bạn tự tin "
            "chốt đơn ngay từ lần đầu tiên."
        ),
    },
    {
        "title": "Cách bảo quản vải Linen và Cotton để giữ form và bền màu như mới",
        "thumbnail_url": "https://images.unsplash.com/photo-1558769132-cb1aea458c5e?auto=format&fit=crop&w=1200&h=675&q=80",
        "content": (
            "Linen (vải lanh) và Cotton 100% luôn nằm trong danh sách những chất liệu được yêu thích nhất nhờ khả năng "
            "thấm hút mồ hôi tốt, thoáng khí và thân thiện với làn da. Tuy nhiên, vì có nguồn gốc từ sợi tự nhiên nên hai loại vải này "
            "cũng dễ bị nhăn, co rút hoặc bạc màu nếu không được chăm sóc đúng cách.\n\n"
            "1. Phân loại màu sắc và lộn trái trước khi giặt\n"
            "Hãy tách riêng đồ trắng, đồ màu sáng và đồ tối màu để tránh phai chéo. Việc lộn trái trang phục trước khi cho vào "
            "máy giặt giúp hạn chế ma sát trực tiếp lên bề mặt vải, giảm tình trạng xù lông và giữ màu sắc tươi mới lâu hơn.\n\n"
            "2. Ưu tiên nước lạnh và chế độ giặt nhẹ\n"
            "Nước nóng là nguyên nhân hàng đầu khiến sợi cotton và linen bị co rút sau vài lần giặt. Bạn nên sử dụng nước lạnh "
            "hoặc nước dưới 30 độ C, kết hợp với nước giặt dịu nhẹ và tránh dùng chất tẩy mạnh chứa clo. Nếu giặt máy, hãy chọn "
            "chế độ giặt nhẹ (Delicate) và đặt vào túi giặt lưới để bảo vệ đường may.\n\n"
            "3. Phơi đúng cách, tránh ánh nắng trực tiếp quá gắt\n"
            "Sau khi giặt xong, hãy giũ nhẹ cho phẳng các nếp gấp rồi phơi bằng móc gỗ hoặc móc bản to để không làm hằn vai áo. "
            "Nên phơi ở nơi thoáng gió, có bóng râm thay vì phơi trực tiếp dưới nắng trưa gắt để sợi vải không bị giòn và phai màu.\n\n"
            "4. Mẹo ủi phẳng nhanh chóng\n"
            "Vải linen rất dễ phẳng khi được ủi lúc còn hơi ẩm nhẹ hoặc sử dụng bàn là hơi nước ở nhiệt độ trung bình, giúp trang phục "
            "giữ được độ mềm mại tự nhiên."
        ),
    },
    {
        "title": "Gợi ý phối đồ dạo phố cuối tuần với chân váy chữ A và áo thun basic",
        "thumbnail_url": "https://images.unsplash.com/photo-1469334031218-e382a71b716b?auto=format&fit=crop&w=1200&h=675&q=80",
        "content": (
            "Cuối tuần là khoảng thời gian lý tưởng để tạm gác lại những bộ trang phục nghiêm túc và ưu tiên sự thoải mái, "
            "năng động. Trong số vô vàn công thức phối đồ dạo phố, sự kết hợp giữa áo thun basic và chân váy chữ A vẫn luôn "
            "giữ vững vị trí kinh điển nhờ tính ứng dụng cao và phù hợp với hầu hết mọi vóc dáng.\n\n"
            "1. Sơ vin gọn gàng để tạo tỉ lệ cơ thể cân đối\n"
            "Một chiếc áo thun cotton dáng ôm vừa vặn khi sơ vin cùng chân váy chữ A cạp cao sẽ giúp định hình vòng eo rõ rệt "
            "và tạo cảm giác đôi chân thon dài hơn. Nếu bạn yêu thích phong cách phóng khoáng, có thể chọn kiểu sơ vin vạt trước "
            "để tạo điểm nhấn tự nhiên.\n\n"
            "2. Phối phụ kiện tối giản nhưng đắt giá\n"
            "Để set đồ basic không bị đơn điệu, chỉ cần thêm một chiếc thắt lưng da bản nhỏ, túi đeo vai tối giản và kính râm "
            "gọng thanh mảnh. Về giày dép, sneaker trắng mang lại vẻ trẻ trung, năng động cho buổi dạo phố sáng, trong khi "
            "sandal quai mảnh hoặc giày búp bê sẽ giúp tổng thể thêm phần nữ tính cho buổi hẹn tối.\n\n"
            "3. Biến tấu theo chất liệu chân váy\n"
            "Chân váy chữ A chất liệu kaki hoặc denim mang đến nét cá tính, khỏe khoắn; còn chân váy lụa hoặc voan xếp ly nhẹ "
            "lại tạo cảm giác bay bổng, dịu dàng. Chỉ cần thay đổi chất liệu váy và màu sắc áo thun như trắng, đen, nâu mocha "
            "hoặc xanh navy, bạn đã có thể biến hóa linh hoạt cho nhiều dịp khác nhau mà không cần suy nghĩ quá lâu. "
            "Đừng quên ưu tiên những chất liệu thoáng mát, ít nhăn để luôn giữ được vẻ ngoài chỉn chu suốt cả ngày dài."
        ),
    },
    {
        "title": "Xu hướng bảng màu trung tính lên ngôi trong tủ đồ hiện đại",
        "thumbnail_url": "https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=1200&h=675&q=80",
        "content": (
            "Phong cách tối giản với bảng màu trung tính không chỉ là một trào lưu nhất thời mà đã trở thành "
            "lựa chọn bền vững của những người yêu thời trang hiện đại. Thay vì chạy theo các xu hướng thay đổi chóng mặt, "
            "tủ đồ tối giản tập trung vào phom dáng chuẩn xác, chất liệu tốt và khả năng phối hợp linh hoạt.\n\n"
            "1. Sức hút vượt thời gian của các gam màu trung tính\n"
            "Những sắc thái như trắng kem, be sữa, nâu camel, xám tro và đen tuyền luôn mang lại cảm giác sang trọng, tinh tế "
            "và rất dễ hài hòa với nhiều tông da. Điểm mạnh lớn nhất của bảng màu này là bạn có thể kết hợp ngẫu nhiên hầu hết "
            "các món đồ với nhau mà hiếm khi gặp tình trạng lệch tông.\n\n"
            "2. Xây dựng tủ đồ con nhộng với 6 đến 8 món cơ bản\n"
            "Chỉ cần sở hữu một chiếc áo sơ mi trắng, hai áo thun trơn, một quần âu suông, một chân váy midi, một chiếc blazer "
            "và một mẫu đầm liền tối giản, bạn đã có thể xoay vòng thành hơn 15 bản phối khác nhau cho cả đi làm lẫn đi chơi. "
            "Điều này giúp giảm đáng kể thời gian chọn đồ mỗi sáng và hạn chế mua sắm lãng phí.\n\n"
            "3. Tạo chiều sâu bằng sự kết hợp chất liệu\n"
            "Khi mặc cả cây màu trung tính, bí quyết để trang phục không bị nhàm chán là phối nhiều chất liệu khác nhau "
            "trên cùng một set đồ - ví dụ như áo len tăm mỏng kết hợp chân váy lụa satin, hoặc áo cotton đi cùng quần linen thô mộc. "
            "Ngoài ra, một đôi giày da hoặc túi xách có phom dáng sắc nét sẽ là điểm nhấn hoàn hảo giúp tổng thể thêm phần tinh tế và cuốn hút."
        ),
    },
    {
        "title": "Chọn đầm liền tôn dáng cho từng vóc dáng cơ thể",
        "thumbnail_url": "https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=1200&h=675&q=80",
        "content": (
            "Một chiếc đầm liền phù hợp có thể ngay lập tức giúp bạn tự tin hơn nhờ khả năng tôn lên ưu điểm và khéo léo che đi "
            "những khuyết điểm nhỏ trên cơ thể. Thay vì chọn váy chỉ vì thấy đẹp trên ảnh mẫu, việc hiểu rõ dáng người của bản thân "
            "là chìa khóa để mặc đẹp trong mọi hoàn cảnh.\n\n"
            "1. Dáng quả lê (hông và đùi đầy đặn, vai nhỏ)\n"
            "Mục tiêu của dáng quả lê là tạo sự cân đối giữa phần thân trên và thân dưới. Bạn nên ưu tiên những mẫu đầm chiết eo nhẹ "
            "kết hợp phần tùng xòe chữ A mềm mại, giúp che khéo vùng hông và đùi. Các thiết kế có điểm nhấn ở phần cổ áo, tay bồng nhẹ "
            "hoặc cổ vuông sẽ thu hút ánh nhìn lên phần thân trên thanh thoát.\n\n"
            "2. Dáng quả táo (phần thân trên đầy, vòng eo kém rõ)\n"
            "Đầm dáng suông chữ A hoặc đầm nhấn eo cao (empire waist) ngay dưới chân ngực là lựa chọn tuyệt vời để tạo cảm giác "
            "thân hình thon gọn hơn. Cổ chữ V giúp kéo dài phần cổ và làm phần vai trông nhẹ nhàng hơn hẳn.\n\n"
            "3. Dáng đồng hồ cát và dáng thước kẻ\n"
            "Nếu bạn sở hữu vòng eo thon gọn tự nhiên của dáng đồng hồ cát, những mẫu đầm quấn hoặc đầm ôm nhẹ "
            "sẽ phát huy tối đa đường cong cơ thể. Trong khi đó, dáng thước kẻ nên chọn đầm có chi tiết xếp ly ở eo, thắt lưng bản nhỏ "
            "hoặc bèo nhún tinh tế để tạo thêm điểm nhấn mềm mại và nữ tính. Cuối cùng, hãy chú ý chọn chất liệu đứng form vừa phải "
            "để chiếc đầm luôn giữ được đường nét thanh lịch khi di chuyển."
        ),
    },
]

ROOT_COMMENTS = [
    "Bài viết hữu ích quá, mình áp dụng cách chọn size này đặt đơn vừa rồi mặc vừa in luôn!",
    "Mình rất thích phong cách phối đồ tối giản màu trung tính như gợi ý của shop.",
    "Shop lên thêm nhiều bài hướng dẫn phối đồ với chân váy dáng dài đi ạ.",
    "Chuẩn luôn, vải linen giặt nước lạnh với phơi râm giữ form bền hơn hẳn.",
    "Cảm ơn chia sẻ của shop, đọc xong biết ngay mình nên chọn size M hay L.",
    "Công thức áo sơ mi + quần ống suông đúng chân ái đi làm mỗi sáng của mình.",
]

REPLY_COMMENTS = [
    "Cảm ơn bạn đã ủng hộ! Tuần tới tụi mình sẽ lên thêm series phối đồ đi chơi cuối tuần nhé.",
    "Mình cũng hay áp dụng mẹo này, từ hồi đo theo số đo vòng eo ít khi phải đổi size hẳn.",
    "Bạn thử tham khảo thêm mẫu quần ống suông mới về bên mục Quần của shop nha, phối hợp lắm đó!",
    "Đồng ý với bạn luôn, mặc vừa thoải mái mà lên ảnh lại rất tôn dáng.",
]

CHAT_SCENARIOS = [
    [
        ("user", "Shop ơi tư vấn giúp mình chọn size áo sơ mi với ạ, mình cao 1m60 nặng 49kg."),
        ("bot", "Chào bạn! Với chiều cao 1m60 và cân nặng 49kg, bạn mặc size S sẽ vừa vặn tôn dáng, hoặc chọn size M nếu thích form rộng thoải mái nhé."),
        ("user", "Mình thích mặc hơi suông nhẹ để sơ vin thì lấy size M ổn không shop?"),
        ("bot", "Dạ hoàn toàn phù hợp ạ! Size M có độ dài và độ rộng thân áo rất đẹp để sơ vin cùng quần âu hoặc chân váy. Bạn có thể thêm vào giỏ và đặt đơn ngay trên web nhé."),
    ],
    [
        ("user", "Đơn hàng của mình đặt hôm qua thì khoảng bao lâu nhận được vậy ạ?"),
        ("bot", "Chào bạn! Đơn hàng nội thành Hà Nội/TP.HCM thường giao trong 1-2 ngày, các tỉnh thành khác từ 2-4 ngày làm việc kể từ khi xác nhận đơn ạ."),
        ("user", "Shop có hỗ trợ đổi size nếu mặc không vừa không?"),
        ("bot", "Dạ có ạ! Shop hỗ trợ đổi size hoặc hoàn hàng trong vòng 7 ngày kể từ khi nhận hàng với sản phẩm còn nguyên tem mác và chưa qua sử dụng."),
    ],
    [
        ("user", "Shop có miễn phí vận chuyển không ạ?"),
        ("bot", "Chào bạn! Hiện tại hệ thống tự động miễn phí vận chuyển toàn quốc cho tất cả đơn hàng có giá trị từ 300.000đ trở lên ạ."),
        ("user", "Ok cảm ơn shop nhiều nha!"),
        ("bot", "Rất vui được hỗ trợ bạn! Nếu cần tư vấn thêm về mẫu mã hay chất liệu, bạn cứ nhắn cho mình bất cứ lúc nào nhé."),
    ],
    [
        ("user", "Mẫu đầm midi bên mình có lớp lót bên trong không shop?"),
        ("bot", "Chào bạn! Các mẫu đầm dáng dài bên shop đều được may kèm lớp lót lụa mềm mịn bên trong để đảm bảo kín đáo và thấm hút tốt khi mặc ạ."),
    ],
]


def gen_blogs_chat(
    cur,
    user_ids: list[int] | None = None,
    admin_ids: list[int] | None = None,
    num_blogs: int = 8,
    num_chat_sessions: int = 15,
    seed: int = 42,
    ref_time: datetime | None = None,
) -> dict:
    random.seed(seed)

    cur.execute("SELECT user_id, role, is_active, created_at FROM users")
    all_users = cur.fetchall()
    user_created_map = {uid: created_at for uid, _, _, created_at in all_users}

    if user_ids is None:
        user_ids = [uid for uid, role, active, _ in all_users if role == "user" and active]
    if admin_ids is None:
        admin_ids = [uid for uid, role, active, _ in all_users if role == "admin" and active]
        
    all_account_ids = (admin_ids or []) + (user_ids or [])
    if not all_account_ids:
        raise ValueError("Không có user nào trong bảng users. Hãy chạy seed_users trước.")

    author_pool = admin_ids if admin_ids else all_account_ids
    now_utc = ref_time if ref_time is not None else datetime.now(timezone.utc)
    if now_utc.tzinfo is None:
        now_utc = now_utc.replace(tzinfo=timezone.utc)

    # Lấy  ảnh từ product_images cho các bài blog mở rộng khi cần sinh nhiều data hơn số lượng mẫu BLOG_TEMPLATES
    img_pool: list[str] = []
    if num_blogs > len(BLOG_TEMPLATES):
        cur.execute("SELECT image_url FROM product_images ORDER BY is_primary DESC, image_id ASC")
        img_pool = [r[0] for r in cur.fetchall() if r[0]]
        if img_pool:
            random.shuffle(img_pool)

# Bài viết blog (blogs)
    blogs_rows = []
    blog_created_times = []
    for i in range(num_blogs):
        tpl = BLOG_TEMPLATES[i % len(BLOG_TEMPLATES)]
        base_title = tpl["title"]
        base_content = tpl["content"]
        title = base_title if i < len(BLOG_TEMPLATES) else f"{base_title} (Phần {i // len(BLOG_TEMPLATES) + 1})"

        if i < len(BLOG_TEMPLATES):
            thumbnail_url = tpl["thumbnail_url"]
        elif img_pool:
            thumbnail_url = img_pool[(i - len(BLOG_TEMPLATES)) % len(img_pool)]
        else:
            thumbnail_url = tpl["thumbnail_url"]

        author_id = random.choice(author_pool)
        status = "hidden" if (i > 0 and random.random() < 0.08) else "published"
        created_at = random_datetime(days_back=150, ref_time=ref_time)
        
        a_created = user_created_map.get(author_id)
        if a_created and created_at <= a_created:
            created_at = random_after(a_created, min_hours=1, max_hours=72, ref_time=ref_time)

        blogs_rows.append((
            author_id,
            title,
            base_content,
            thumbnail_url,
            status,
            created_at,
        ))
        blog_created_times.append(created_at)

    inserted_blog_ids = []
    if blogs_rows:
        sql_blogs = """
            INSERT INTO blogs (user_id, title, content, thumbnail_url, status, created_at)
            VALUES %s
            RETURNING blog_id
        """
        inserted_blog_ids = [r[0] for r in batch_insert_returning(cur, sql_blogs, blogs_rows, batch_size=1000)]

# Bình luận blog (blog_comments) và trả lời (parent_id)
    root_comment_rows = []
    root_comment_meta = []  # (blog_id, created_at)

    for blog_id, b_created in zip(inserted_blog_ids, blog_created_times):
        n_comments = random.randint(2, 6)
        for _ in range(n_comments):
            commenter_id = random.choice(all_account_ids)
            base_c_time = max(b_created, user_created_map[commenter_id])
            c_time = random_after(base_c_time, min_hours=1, max_hours=240, ref_time=ref_time)
            c_status = "hidden" if random.random() < 0.08 else "visible"
            root_comment_rows.append((
                blog_id,
                commenter_id,
                None,
                random.choice(ROOT_COMMENTS),
                c_status,
                c_time,
            ))
            root_comment_meta.append((blog_id, c_time))

    inserted_root_ids = []
    if root_comment_rows:
        sql_comments = """
            INSERT INTO blog_comments (blog_id, user_id, parent_id, content, status, created_at)
            VALUES %s
            RETURNING comment_id
        """
        inserted_root_ids = [r[0] for r in batch_insert_returning(cur, sql_comments, root_comment_rows)]

    # Tạo bình luận trả lời (parent_id trỏ về comment_id gốc)
    reply_rows = []
    for root_id, (blog_id, root_time) in zip(inserted_root_ids, root_comment_meta):
        if random.random() < 0.45:
            replier_id = random.choice(author_pool) if random.random() < 0.7 else random.choice(all_account_ids)
            base_r_time = max(root_time, user_created_map[replier_id])
            r_time = random_after(base_r_time, min_hours=1, max_hours=48, ref_time=ref_time)
            reply_rows.append((
                blog_id,
                replier_id,
                root_id,
                random.choice(REPLY_COMMENTS),
                "visible",
                r_time,
            ))

    if reply_rows:
        batch_insert(
            cur,
            "INSERT INTO blog_comments (blog_id, user_id, parent_id, content, status, created_at) VALUES %s",
            reply_rows,
            batch_size=2000,
        )

# Bình luận yêu thích (blog_likes)
    likes_rows = []
    max_likers = len(all_account_ids)
    for blog_id in inserted_blog_ids:
        n_likes = random.randint(0, min(25, max_likers))
        if n_likes > 0:
            likers = random.sample(all_account_ids, n_likes)
            for uid in likers:
                likes_rows.append((blog_id, uid))

    if likes_rows:
        batch_insert(
            cur,
            "INSERT INTO blog_likes (blog_id, user_id) VALUES %s",
            likes_rows,
            batch_size=2000,
        )

# Chat sessions (chat_sessions) và tin nhắn (chat_messages)
    sessions_rows = []
    selected_scripts = []
    for _ in range(num_chat_sessions):
        # 85% user đã đăng nhập, 15% khách vãng lai (user_id IS NULL)
        uid = random.choice(user_ids) if (user_ids and random.random() < 0.85) else None
        started_at = random_datetime(days_back=60, ref_time=ref_time)
        if uid is not None:
            u_created = user_created_map.get(uid)
            if u_created and started_at <= u_created:
                started_at = random_after(u_created, min_hours=1, max_hours=24, ref_time=ref_time)
        script = random.choice(CHAT_SCENARIOS)
        first_user_msg = script[0][1]
        title = first_user_msg[:77] + "..." if len(first_user_msg) > 80 else first_user_msg

        sessions_rows.append((uid, title, started_at))
        selected_scripts.append((script, started_at))

    inserted_session_ids = []
    if sessions_rows:
        sql_sessions = """
            INSERT INTO chat_sessions (user_id, title, started_at)
            VALUES %s
            RETURNING session_id
        """
        inserted_session_ids = [r[0] for r in batch_insert_returning(cur, sql_sessions, sessions_rows)]

    messages_rows = []
    for sess_id, (script, s_start) in zip(inserted_session_ids, selected_scripts):
        curr_time = s_start
        for role, text in script:
            curr_time = min(
                curr_time + timedelta(seconds=random.randint(3, 40)),
                now_utc - timedelta(seconds=5),
            )
            messages_rows.append((sess_id, role, text, curr_time))
            
    if messages_rows:
        batch_insert(
            cur,
            "INSERT INTO chat_messages (session_id, role, content, created_at) VALUES %s",
            messages_rows,
            batch_size=2000,
        )

    total_comments = len(inserted_root_ids) + len(reply_rows)
    print(
        f"Đã tạo {len(inserted_blog_ids)} blogs, "
        f"{total_comments} blog_comments, {len(likes_rows)} blog_likes, "
        f"{len(inserted_session_ids)} chat_sessions, {len(messages_rows)} chat_messages."
    )

    return {
        "blog_ids": inserted_blog_ids,
        "session_ids": inserted_session_ids,
    }


if __name__ == "__main__":
    conn = get_connection()
    try:
        with conn.cursor() as cur:
            gen_blogs_chat(cur)
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()